// Builds the GPX files `pnpm seed` loads (src/seed/gpx). Each seed route is a
// list of waypoints along a known riding road; OSRM snaps them to the
// OpenStreetMap road network and OpenTopoData samples elevation from SRTM,
// so the committed tracks follow real roads with real climbs.
//
// Run by hand when a route is added or its waypoints change:
//   node scripts/build-seed-gpx.mjs [slug...]
// It calls public APIs (router.project-osrm.org, api.opentopodata.org), so it is
// never part of the seed itself.
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '../src/seed/gpx');

/** `[lon, lat]` waypoints, start to finish. Vias pin OSRM to the road riders take. */
const waypointsBySlug = {
  'tamhini-ghat': [
    [73.7856, 18.5089], // Chandni Chowk, Pune
    [73.6797, 18.5122], // Pirangut
    [73.5156, 18.5147], // Mulshi
    [73.429, 18.46], // Tamhini
    [73.273, 18.234], // Mangaon
  ],
  'malshej-ghat': [
    [73.3917, 19.2533], // Murbad
    [73.713, 19.338], // Malshej Ghat
    [73.993, 19.267], // Otur
  ],
  'amboli-ghat': [
    [73.8217, 15.9056], // Sawantwadi
    [73.9983, 15.9619], // Amboli
    [74.21, 16.1167], // Ajara
  ],
  'agumbe-ghat': [
    [74.9853, 13.463], // Hebri
    [75.095, 13.503], // Agumbe
    [75.2353, 13.6889], // Thirthahalli
  ],
  'valparai-40-hairpins': [
    [76.97, 10.48], // Aliyar
    [76.955, 10.327], // Valparai
  ],
  'nandi-hills': [
    [77.71, 13.247], // Devanahalli
    [77.683, 13.37], // Nandi Hills summit
  ],
  'chennai-pondicherry-ecr': [
    [80.26, 12.983], // Thiruvanmiyur, Chennai
    [80.195, 12.62], // Mahabalipuram
    [79.83, 11.934], // Puducherry
  ],
  'alibag-murud-coastal': [
    [72.871, 18.6414], // Alibag
    [72.93, 18.55], // Revdanda
    [72.964, 18.327], // Murud
  ],
  'goa-gokarna-nh66': [
    [73.958, 15.283], // Margao
    [74.05, 15.01], // Canacona
    [74.124, 14.813], // Karwar
    [74.318, 14.547], // Gokarna
  ],
  'bhuj-white-rann': [
    [69.6669, 23.242], // Bhuj
    [69.66, 23.83], // Dhordo
  ],
  'jaisalmer-sam-dunes': [
    [70.9083, 26.9157], // Jaisalmer
    [70.51, 26.829], // Sam sand dunes
  ],
  'hampi-anegundi': [
    [76.387, 15.269], // Hosapete
    [76.46, 15.335], // Hampi
    [76.49, 15.35], // Anegundi
  ],
};

/** Perpendicular-distance simplification, in degrees — ~20 m keeps every hairpin. */
const SIMPLIFY_TOLERANCE = 0.0002;
const ELEVATION_BATCH = 100;
/**
 * Points either side averaged into each elevation. The 90 m DEM jumps between
 * cells across a hairpin, and every jump would count as climb.
 */
const SMOOTHING_RADIUS = 2;

async function getJson(url) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url).catch((error) => ({ ok: false, status: error.message }));
    if (response.ok) return response.json();
    if (attempt >= 4) throw new Error(`${response.status} from ${url}`);
    await new Promise((resolve) => setTimeout(resolve, 5000 * (attempt + 1)));
  }
}

async function roadGeometry(waypoints) {
  const path = waypoints.map(([lon, lat]) => `${lon},${lat}`).join(';');
  const body = await getJson(
    `https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`,
  );
  if (body.code !== 'Ok') throw new Error(`OSRM: ${body.code}`);
  return body.routes[0].geometry.coordinates;
}

async function elevations(points) {
  const result = [];
  for (let i = 0; i < points.length; i += ELEVATION_BATCH) {
    const batch = points.slice(i, i + ELEVATION_BATCH);
    const body = await getJson(
      `https://api.opentopodata.org/v1/srtm90m?locations=${batch.map(([lon, lat]) => `${lat},${lon}`).join('|')}`,
    );
    result.push(...body.results.map((point) => point.elevation));
    // The public instance allows one request a second.
    await new Promise((resolve) => setTimeout(resolve, 1100));
  }
  return smooth(result, SMOOTHING_RADIUS);
}

function smooth(values, radius) {
  return values.map((_, i) => {
    const window = values.slice(Math.max(0, i - radius), i + radius + 1);
    return Math.round(window.reduce((total, value) => total + value, 0) / window.length);
  });
}

function simplify(points, tolerance) {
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

function perpendicularDistance([x, y], [x1, y1], [x2, y2]) {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const length = Math.hypot(dx, dy);
  if (length === 0) return Math.hypot(x - x1, y - y1);
  return Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / length;
}

function toGpx(slug, points, heights) {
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
    <desc>Road geometry routed by OSRM over OpenStreetMap data; elevation from SRTM via OpenTopoData.</desc>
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

const slugs = process.argv.slice(2).length > 0 ? process.argv.slice(2) : Object.keys(waypointsBySlug);
for (const slug of slugs) {
  const waypoints = waypointsBySlug[slug];
  if (!waypoints) throw new Error(`No waypoints for ${slug}`);
  const points = simplify(await roadGeometry(waypoints), SIMPLIFY_TOLERANCE);
  const heights = await elevations(points);
  await writeFile(join(outDir, `${slug}.gpx`), toGpx(slug, points, heights));
  console.log(`${slug}: ${points.length} points`);
}
