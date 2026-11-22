import { z } from 'zod';
import { positionSchema } from './geometry';

/** The kinds of Point of interest a rider can toggle on a Route's map (GLOSSARY.md). */
export const POINT_OF_INTEREST_KINDS = ['fuel', 'food', 'stay', 'viewpoint', 'mechanic'] as const;

export const pointOfInterestKindSchema = z.enum(POINT_OF_INTEREST_KINDS);
export type PointOfInterestKind = z.infer<typeof pointOfInterestKindSchema>;

/** How far from a Route a Point of interest may be and still be shown. */
export const POINT_OF_INTEREST_CORRIDOR_M = 2000;

/** A Point of interest near a Route, as `GET /routes/:id/points-of-interest` lists it. */
export const pointOfInterestSchema = z.object({
  kind: pointOfInterestKindSchema,
  /** Null when the map has no name for the place, as with many fuel pumps. */
  name: z.string().nullable(),
  position: positionSchema,
});

export type PointOfInterest = z.infer<typeof pointOfInterestSchema>;

/** A Route's Points of interest, as listed and as the API caches them. */
export const pointOfInterestListSchema = z.array(pointOfInterestSchema);
