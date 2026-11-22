import { sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

/** A point as `[longitude, latitude]` in WGS 84 degrees. */
export type LonLatPoint = readonly [number, number];

/** Kilometres in a degree of longitude at the equator — the most a degree spans anywhere. */
const KM_PER_DEGREE = 111.32;

const pointSql = ([lon, lat]: LonLatPoint) => sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)`;

/**
 * `WHERE` fragment matching geometries any part of which lies within `km` of
 * the point, measured on the spheroid. A degree-based `ST_DWithin` comes first
 * so the GIST index on the column narrows the candidates; its distance is wide
 * enough that the exact test below is the one that decides.
 */
export function withinKmOf(column: PgColumn, point: LonLatPoint, km: number): SQL {
  // A degree of longitude shrinks towards the poles, so widen to cover it there.
  const cosLat = Math.max(Math.cos((point[1] * Math.PI) / 180), 0.01);
  const degrees = km / (KM_PER_DEGREE * cosLat);
  return sql`(ST_DWithin(${column}, ${pointSql(point)}, ${degrees}) AND ST_DWithin(${column}::geography, ${pointSql(point)}::geography, ${km * 1000}))`;
}

/** How close the geometry comes to the point, in km on the spheroid. */
export function kmFrom(column: PgColumn, point: LonLatPoint): SQL<number> {
  return sql<number>`ST_Distance(${column}::geography, ${pointSql(point)}::geography) / 1000`.mapWith(
    Number,
  );
}
