import type { LineString } from '@apex/contracts';

/** Mean Earth radius — the same sphere the API measures route distance on. */
const EARTH_RADIUS_KM = 6371;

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

function haversineKm([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}
