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
 * `WHERE` fragment matching geometries that overlap the box. Uses the `&&`
 * bounding-box operator, which is what the GIST index on the column answers.
 */
export function intersectsBbox(column: PgColumn, bbox: BoundingBox): SQL {
  return sql`${column} && ST_MakeEnvelope(${bbox.minLon}, ${bbox.minLat}, ${bbox.maxLon}, ${bbox.maxLat}, 4326)`;
}
