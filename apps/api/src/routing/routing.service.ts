import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { haversineKm } from '@apex/contracts';
import { climbM, type RouteGeometry } from '@api/routes/gpx';
import { buildGpx } from './gpx-writer';
import { ElevationProvider, RoutingProvider, type LonLat } from './providers';

/**
 * Most points sent to the elevation provider for one line. A long route can
 * hold thousands of points, and the public API serves 100 a second (ADR-0011);
 * the points in between are interpolated along the line.
 */
const MAX_ELEVATION_SAMPLES = 200;

const TRY_AGAIN = 'Routing is unavailable right now. Please try again.';

/** The shared routing and elevation adapter. Providers sit behind it (ADR-0011). */
@Injectable()
export class RoutingService {
  private readonly logger = new Logger(RoutingService.name);

  constructor(
    private readonly routing: RoutingProvider,
    private readonly elevation: ElevationProvider,
  ) {}

  /** A road-following route through `waypoints`, with its generated GPX. */
  async plan(waypoints: LonLat[]): Promise<{
    route: RouteGeometry & { elevationsM: number[] };
    gpx: Buffer;
  }> {
    const path = await this.guarded(() => this.routing.route(waypoints));
    const elevationsM = await this.elevationsFor(path);
    return {
      route: {
        geometry: { type: 'LineString', coordinates: path },
        distanceKm: distanceKm(path),
        elevationGainM: climbM(elevationsM),
        elevationsM,
      },
      gpx: buildGpx('Planned route', path, elevationsM),
    };
  }

  /** `route` with elevation and climb taken from the lookup. */
  async withElevation(route: RouteGeometry): Promise<RouteGeometry> {
    const elevationsM = await this.elevationsFor(route.geometry.coordinates);
    return { ...route, elevationsM, elevationGainM: climbM(elevationsM) };
  }

  /** Elevation at every point of `path`, looked up at a sample of them. */
  private async elevationsFor(path: LonLat[]): Promise<number[]> {
    const last = path.length - 1;
    const sampleCount = Math.min(path.length, MAX_ELEVATION_SAMPLES);
    const sampleIndexes = [
      ...new Set(
        Array.from({ length: sampleCount }, (_, i) =>
          Math.round((i * last) / Math.max(sampleCount - 1, 1)),
        ),
      ),
    ];

    const sampled = await this.guarded(() =>
      this.elevation.lookup(sampleIndexes.map((i) => path[i])),
    );
    if (sampled.length !== sampleIndexes.length) {
      throw this.failure(new Error('Elevation count mismatch'));
    }
    if (sampleIndexes.length === path.length) return sampled.map(tenthOfMetre);

    // Distance along the line, so a gap between samples is filled in
    // proportion to how far each point sits from its neighbours.
    const along = [0];
    for (let i = 1; i < path.length; i++) {
      along.push(along[i - 1] + haversineKm(path[i - 1], path[i]));
    }

    const elevations: number[] = [];
    for (let s = 0; s < sampleIndexes.length - 1; s++) {
      const from = sampleIndexes[s];
      const to = sampleIndexes[s + 1];
      const span = along[to] - along[from];
      for (let i = from; i < to; i++) {
        const t = span === 0 ? 0 : (along[i] - along[from]) / span;
        elevations.push(sampled[s] + (sampled[s + 1] - sampled[s]) * t);
      }
    }
    elevations.push(sampled[sampled.length - 1]);
    return elevations.map(tenthOfMetre);
  }

  /** Runs a provider call; any failure becomes one "try again" error. */
  private async guarded<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      throw this.failure(error);
    }
  }

  private failure(error: unknown): BadGatewayException {
    this.logger.warn(`Provider failed: ${String(error)}`);
    return new BadGatewayException(TRY_AGAIN);
  }
}

/** Length of the line, measured the way uploads are (2 decimal places). */
function distanceKm(path: LonLat[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += haversineKm(path[i - 1], path[i]);
  }
  return Math.round(total * 100) / 100;
}

function tenthOfMetre(metres: number): number {
  return Math.round(metres * 10) / 10;
}
