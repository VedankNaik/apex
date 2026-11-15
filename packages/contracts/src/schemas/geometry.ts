import { z } from 'zod';
import { latitudeSchema, longitudeSchema } from './common';

/**
 * A `[longitude, latitude]` pair. Strictly two ordinates — route geometry is
 * stored as a 2D `geometry(LineString, 4326)`, so an elevation ordinate would be
 * silently dropped on write and is rejected here instead.
 */
export const positionSchema = z.tuple([longitudeSchema, latitudeSchema]);

export type Position = z.infer<typeof positionSchema>;

/** GeoJSON LineString — the wire form of a route's path. */
export const lineStringSchema = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(positionSchema).min(2, 'A route needs at least two points'),
});

export type LineString = z.infer<typeof lineStringSchema>;

/** Mean Earth radius — the sphere route distance is measured on. */
const EARTH_RADIUS_KM = 6371;

/**
 * Great-circle distance between two `[lon, lat]` positions. Shared so the API's
 * stored distance and the web app's elevation profile measure the same way; any
 * ordinate past latitude (elevation) is ignored.
 */
export function haversineKm(
  [lon1, lat1]: readonly number[],
  [lon2, lat2]: readonly number[],
): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}
