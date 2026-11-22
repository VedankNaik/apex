// Builds the GPX files `pnpm seed` loads (src/seed/gpx). Each seed route lists
// waypoints along a known riding road; the routing adapter's Valhalla
// motorcycle costing snaps them to the OpenStreetMap road network and the
// elevation adapter samples SRTM, so the tracks follow real roads with real
// climbs (ADR-0011).
//
// Run by hand when a route is added or its waypoints change:
//   pnpm --filter @apex/api seed:gpx <slug...>   (or --all)
// It calls the public providers (ROUTING_URL, ELEVATION_URL), so it is never
// part of the seed itself. Rebuilding a loaded route changes it on the next
// seed, so routes are named, not rebuilt by default.
import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { haversineKm } from '@apex/contracts';
import { NestFactory } from '@nestjs/core';
import {
  ElevationProvider,
  RoutingProvider,
  type LonLat,
} from '@api/routing/providers';
import { RoutingModule } from '@api/routing/routing.module';
import { launchRegionRoutes } from '@api/seed/launch-region-routes';
import { seedRoutes } from '@api/seed/seed-routes';

const outDir = join(__dirname, '../src/seed/gpx');

/** Perpendicular-distance simplification, in degrees — ~20 m keeps every hairpin. */
const SIMPLIFY_TOLERANCE = 0.0002;
/**
 * Points either side averaged into each elevation. The DEM jumps between cells
 * across a hairpin, and every jump would count as climb.
 */
const SMOOTHING_RADIUS = 2;
/** The public providers allow one request a second (ADR-0011). */
const PROVIDER_GAP_MS = 1100;
/**
 * A waypoint further than this from the track means the router snapped it to
 * a different road than the one meant.
 */
const MAX_WAYPOINT_OFFSET_KM = 1;
/** Track length over the straight-line legs. Above this the router detoured. */
const MAX_DETOUR_RATIO = 2.5;

async function main(): Promise<void> {
  const routes = [...seedRoutes, ...launchRegionRoutes];
  const args = process.argv.slice(2);
  if (args.length === 0) {
    throw new Error('Name the routes to build, or pass --all');
  }
  const chosen = args.includes('--all')
    ? routes
    : args.map((slug) => {
        const route = routes.find((candidate) => candidate.slug === slug);
        if (!route) throw new Error(`No seed route ${slug}`);
        return route;
      });

  // The providers the API uses, so swapping one stays a one-file change (ADR-0011).
  const app = await NestFactory.createApplicationContext(RoutingModule, {
    logger: false,
  });
  const routing = app.get(RoutingProvider);
  const elevation = app.get(ElevationProvider);

  const doubtful: string[] = [];
  for (const { slug, waypoints } of chosen) {
    const road = await withRetry(() => routing.route(waypoints));
    await sleep(PROVIDER_GAP_MS);
    const points = simplify(road, SIMPLIFY_TOLERANCE);
    const heights = smooth(
      await withRetry(() => elevation.lookup(points)),
      SMOOTHING_RADIUS,
    );
    await sleep(PROVIDER_GAP_MS);
    await writeFile(join(outDir, `${slug}.gpx`), toGpx(slug, points, heights));

    const check = checkFollowsRoad(waypoints, road);
    if (!check.ok) doubtful.push(slug);
    console.log(
      `${check.ok ? 'ok   ' : 'CHECK'} ${slug}: ${lengthKm(road).toFixed(1)} km, ` +
        `${points.length} points, waypoints within ${check.maxOffsetKm.toFixed(2)} km, ` +
        `detour ×${check.detourRatio.toFixed(2)}`,
    );
  }
  if (doubtful.length > 0) {
    console.log(`\nLook at these on a map: ${doubtful.join(', ')}`);
    process.exitCode = 1;
  }
  await app.close();
}

/**
 * Valhalla only returns road geometry, so the track is on roads by
 * construction. What can go wrong is the road: a waypoint snapped to a road
 * far from it, or a long detour around a road the router won't take.
 */
function checkFollowsRoad(waypoints: LonLat[], road: LonLat[]) {
  const maxOffsetKm = Math.max(
    ...waypoints.map((waypoint) =>
      Math.min(...road.map((point) => haversineKm(waypoint, point))),
    ),
  );
  const detourRatio = lengthKm(road) / lengthKm(waypoints);
  return {
    ok:
      maxOffsetKm <= MAX_WAYPOINT_OFFSET_KM && detourRatio <= MAX_DETOUR_RATIO,
    maxOffsetKm,
    detourRatio,
  };
}

function lengthKm(points: LonLat[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineKm(points[i - 1], points[i]);
  }
  return total;
}

/** The public servers drop the odd request; give each call a few tries. */
async function withRetry<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (attempt >= 4) throw error;
      await sleep(5000 * (attempt + 1));
    }
  }
}

function smooth(values: number[], radius: number): number[] {
  return values.map((_, i) => {
    const window = values.slice(Math.max(0, i - radius), i + radius + 1);
    return Math.round(
      window.reduce((total, value) => total + value, 0) / window.length,
    );
  });
}

function simplify(points: LonLat[], tolerance: number): LonLat[] {
  if (points.length < 3) return points;
  const [first, last] = [points[0], points[points.length - 1]];
  let maxDistance = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const distance = perpendicularDistance(points[i], first, last);
    if (distance > maxDistance) [maxDistance, index] = [distance, i];
  }
  if (maxDistance <= tolerance) return [first, last];
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ];
}

function perpendicularDistance(
  [x, y]: LonLat,
  [x1, y1]: LonLat,
  [x2, y2]: LonLat,
): number {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const length = Math.hypot(dx, dy);
  if (length === 0) return Math.hypot(x - x1, y - y1);
  return Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / length;
}

function toGpx(slug: string, points: LonLat[], heights: number[]): string {
  const trkpts = points
    .map(
      ([lon, lat], i) =>
        `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${heights[i]}</ele></trkpt>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apex seed" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${slug}</name>
    <copyright author="OpenStreetMap contributors">
      <license>https://opendatacommons.org/licenses/odbl/</license>
    </copyright>
    <desc>Road geometry routed by Valhalla (motorcycle costing) over OpenStreetMap data; elevation from SRTM via OpenTopoData.</desc>
  </metadata>
  <trk>
    <name>${slug}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>
`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
