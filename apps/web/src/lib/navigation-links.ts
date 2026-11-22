import { haversineKm, type LineString, type Position } from '@apex/contracts';

/**
 * Most stops a Google Maps directions link passes through between its start and
 * end. Its URL scheme allows nine; points past that are dropped.
 */
export const GOOGLE_MAPS_MAX_WAYPOINTS = 9;

export interface GoogleMapsDirections {
  url: string;
  /**
   * True when the route had more points than the link can carry, so Google
   * Maps works out its own road between the sampled ones and may not follow
   * every bend.
   */
  approximate: boolean;
}

/**
 * Turn-by-turn directions for a route in Google Maps: from its first point to
 * its last, through up to nine points between them, spaced evenly along it.
 */
export function googleMapsDirections(geometry: LineString): GoogleMapsDirections {
  const points = geometry.coordinates;
  const start = points[0];
  const end = points[points.length - 1];
  const between = points.slice(1, -1);
  const approximate = between.length > GOOGLE_MAPS_MAX_WAYPOINTS;
  const waypoints = approximate ? sampleByDistance(points, GOOGLE_MAPS_MAX_WAYPOINTS) : between;

  const params = new URLSearchParams({
    api: '1',
    origin: latLng(start),
    destination: latLng(end),
    travelmode: 'two-wheeler',
  });
  if (waypoints.length > 0) params.set('waypoints', waypoints.map(latLng).join('|'));

  return { url: `https://www.google.com/maps/dir/?${params}`, approximate };
}

/**
 * Up to `count` of the line's inner points: for each of `count` even steps
 * along its length, the inner point nearest it. By distance rather than by
 * index: a GPX logs points more densely through bends, which would otherwise
 * pull every sample into them. Where a long straight has no point near a step,
 * two steps can share a point; it is sent once, so the link may carry fewer.
 */
function sampleByDistance(points: Position[], count: number): Position[] {
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + haversineKm(points[i - 1], points[i]));
  }
  const length = along[along.length - 1];

  const sampled: Position[] = [];
  let i = 1;
  for (let step = 1; step <= count; step++) {
    const target = (length * step) / (count + 1);
    // Steps only move forward, so the search resumes where the last one stopped.
    while (
      i < points.length - 2 &&
      Math.abs(along[i + 1] - target) <= Math.abs(along[i] - target)
    ) {
      i++;
    }
    const point = points[i];
    const previous = sampled[sampled.length - 1];
    // A route out and back passes a place twice, so only a repeat in a row is dropped.
    if (!previous || latLng(previous) !== latLng(point)) sampled.push(point);
  }
  return sampled;
}

/** `[lon, lat]` → `lat,lon`, to the metre. */
function latLng([lon, lat]: Position): string {
  return `${Number(lat.toFixed(6))},${Number(lon.toFixed(6))}`;
}
