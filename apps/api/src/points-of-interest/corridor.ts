import type { LonLat } from '@api/routing/providers';

/** Metres in a degree of latitude, and of longitude at the equator. */
const METRES_PER_DEGREE_LAT = 110_574;
const METRES_PER_DEGREE_LON = 111_320;

/**
 * How far `point` is from the nearest part of `line`, in metres. Measured on a
 * flat projection centred on the point, which is accurate to well under 1% at
 * the corridor's couple of kilometres.
 */
export function metresFromLine([lon0, lat0]: LonLat, line: LonLat[]): number {
  const lonScale = METRES_PER_DEGREE_LON * Math.cos((lat0 * Math.PI) / 180);
  const project = ([lon, lat]: LonLat): [number, number] => [
    (lon - lon0) * lonScale,
    (lat - lat0) * METRES_PER_DEGREE_LAT,
  ];

  let nearest = Infinity;
  for (let i = 0; i < line.length; i++) {
    const a = project(line[i]);
    const b = project(line[Math.min(i + 1, line.length - 1)]);
    nearest = Math.min(nearest, originToSegment(a, b));
  }
  return nearest;
}

/** Distance from (0, 0) to the segment `a`–`b`. */
function originToSegment(
  [ax, ay]: [number, number],
  [bx, by]: [number, number],
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared));
  return Math.hypot(ax + t * dx, ay + t * dy);
}
