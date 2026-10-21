import { sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

/** A map viewport in WGS 84 degrees. */
export type BoundingBox = {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
};

/**
 * `WHERE` fragment matching geometries that cross the box. `ST_Intersects`
 * applies the `&&` bounding-box check first, so the GIST index on the column
 * still narrows the candidates before the exact test drops lines that only
 * pass near the box.
 */
export function intersectsBbox(column: PgColumn, bbox: BoundingBox): SQL {
  return sql`ST_Intersects(${column}, ST_MakeEnvelope(${bbox.minLon}, ${bbox.minLat}, ${bbox.maxLon}, ${bbox.maxLat}, 4326))`;
}
