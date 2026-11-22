import { z } from 'zod';

/** The kinds of Point of interest a rider can toggle on a Route's map (GLOSSARY.md). */
export const POINT_OF_INTEREST_KINDS = ['fuel', 'food', 'stay', 'viewpoint', 'mechanic'] as const;

export const pointOfInterestKindSchema = z.enum(POINT_OF_INTEREST_KINDS);
export type PointOfInterestKind = z.infer<typeof pointOfInterestKindSchema>;

/** How far from a Route a Point of interest may be and still be shown. */
export const POINT_OF_INTEREST_CORRIDOR_M = 2000;
