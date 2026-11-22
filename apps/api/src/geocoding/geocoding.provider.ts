import type { LonLat } from '@api/routing/providers';

/** A city, town or village found from what a rider typed. */
export interface GeocodedPlace {
  /** The full name, such as "Lonavala, Mawal Subdistrict, Pune, Maharashtra, 410400, India". */
  name: string;
  position: LonLat;
}

/**
 * Turns a typed city into a point. An abstract class so it doubles as the Nest
 * injection token; tests swap in a fake with `overrideProvider` (ADR-0011,
 * ADR-0012).
 */
export abstract class GeocodingProvider {
  /**
   * The best-matching city, town or village, or `null` when there is none.
   * Throws `ProviderError` when the provider fails.
   */
  abstract find(city: string): Promise<GeocodedPlace | null>;
}
