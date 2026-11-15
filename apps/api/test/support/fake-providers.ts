import {
  ElevationProvider,
  RoutingProvider,
  type LonLat,
} from '@api/routing/providers';

/**
 * Stands in for the routing provider so no suite touches the network
 * (ADR-0011). Echoes the waypoints back as the path unless a test sets one.
 */
export class FakeRoutingProvider extends RoutingProvider {
  path: LonLat[] | null = null;
  fail = false;
  readonly requests: LonLat[][] = [];

  route(waypoints: LonLat[]): Promise<LonLat[]> {
    this.requests.push(waypoints);
    if (this.fail) return Promise.reject(new Error('routing down'));
    return Promise.resolve(this.path ?? waypoints);
  }

  reset(): void {
    this.path = null;
    this.fail = false;
    this.requests.length = 0;
  }
}

/** Elevation is ten times the latitude, so a test can predict every value. */
export class FakeElevationProvider extends ElevationProvider {
  fail = false;
  readonly requests: LonLat[][] = [];

  lookup(points: LonLat[]): Promise<number[]> {
    this.requests.push(points);
    if (this.fail) return Promise.reject(new Error('elevation down'));
    return Promise.resolve(points.map(([, lat]) => Math.round(lat * 10)));
  }

  reset(): void {
    this.fail = false;
    this.requests.length = 0;
  }
}
