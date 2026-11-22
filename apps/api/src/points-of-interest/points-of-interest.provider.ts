import type { PointOfInterestKind } from '@apex/contracts';
import type { LonLat } from '@api/routing/providers';

/** A place near a Route that matters to a rider (GLOSSARY.md). */
export interface PointOfInterest {
  kind: PointOfInterestKind;
  /** `null` when the map has no name for the place, as with many fuel pumps. */
  name: string | null;
  position: LonLat;
}

/**
 * Finds Points of interest along a line. An abstract class so it doubles as the
 * Nest injection token; tests swap in a fake with `overrideProvider`
 * (ADR-0011, ADR-0012). Throws `ProviderError` when the provider fails.
 */
export abstract class PointsOfInterestProvider {
  /** Every Point of interest within `withinM` metres of `line`. */
  abstract near(line: LonLat[], withinM: number): Promise<PointOfInterest[]>;
}
