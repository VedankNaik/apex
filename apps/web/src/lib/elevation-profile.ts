import { haversineKm, type LineString } from '@apex/contracts';

/** One point of the elevation profile. */
export interface ProfilePoint {
  /** Distance ridden from the start to this point. */
  distanceKm: number;
  elevationM: number;
}

/**
 * The elevation at each point of a route against the distance ridden to it —
 * what the profile chart plots. Null when the GPX recorded no elevation, or
 * when the elevations don't pair up with the points.
 */
export function elevationProfile(
  geometry: LineString,
  elevationsM: number[] | null,
): ProfilePoint[] | null {
  if (elevationsM?.length !== geometry.coordinates.length) return null;

  let distanceKm = 0;
  return geometry.coordinates.map((position, i) => {
    if (i > 0) distanceKm += haversineKm(geometry.coordinates[i - 1], position);
    return { distanceKm, elevationM: elevationsM[i] };
  });
}
