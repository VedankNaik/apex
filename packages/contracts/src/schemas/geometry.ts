import { z } from 'zod';
import { latitudeSchema, longitudeSchema } from './common';

/**
 * A `[longitude, latitude]` pair. Strictly two ordinates — route geometry is
 * stored as a 2D `geometry(LineString, 4326)`, so an elevation ordinate would be
 * silently dropped on write and is rejected here instead.
 */
export const positionSchema = z.tuple([longitudeSchema, latitudeSchema]);

/** GeoJSON LineString — the wire form of a route's path. */
export const lineStringSchema = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(positionSchema).min(2, 'A route needs at least two points'),
});

export type LineString = z.infer<typeof lineStringSchema>;
