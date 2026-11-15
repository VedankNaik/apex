/** `[lon, lat]`. */
export type LonLat = [number, number];

/**
 * Plans road-following paths. An abstract class so it doubles as the Nest
 * injection token; tests swap in a fake with `overrideProvider` (ADR-0011).
 */
export abstract class RoutingProvider {
  /** The motorcycle-rideable path through `waypoints`, in order, as a line. */
  abstract route(waypoints: LonLat[]): Promise<LonLat[]>;
}

/** Looks up ground elevation. Swappable like `RoutingProvider` (ADR-0011). */
export abstract class ElevationProvider {
  /**
   * Metres above sea level at each point, in order. Throws if any point has no
   * answer — a gap is never filled with a made-up number.
   */
  abstract lookup(points: LonLat[]): Promise<number[]>;
}

/** Why a provider call failed. Mapped to a "try again" 502 by the adapter. */
export class ProviderError extends Error {}

/** Longest a provider call may take before it counts as failed. */
export const PROVIDER_TIMEOUT_MS = 15_000;
