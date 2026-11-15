import {
  doublePrecision,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { baseColumns } from './base';
import { lineString } from './geometry';
import { users } from './users';

/** A recorded motorcycle path — the core entity of the platform. */
export const routes = pgTable(
  'routes',
  {
    ...baseColumns,
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    description: text('description'),
    geometry: lineString('geometry', { srid: 4326 }).notNull(),
    distanceKm: doublePrecision('distance_km').notNull(),
    elevationGainM: integer('elevation_gain_m').notNull(),
    /** Elevation at each geometry point, index for index; null if the GPX lacked any. */
    elevationsM: real('elevations_m').array(),
    gpxUrl: text('gpx_url').notNull(),
    /** The uploader's key for this upload, so a retried upload finds its route instead of adding a second. */
    clientId: uuid('client_id'),
    /** Set instead of deleting the row — see ADR-0009. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    // Without GIST here every bounding-box query is a full table scan (ADR-0009).
    index('routes_geometry_idx').using('gist', table.geometry),
    index('routes_user_id_idx').on(table.userId),
    index('routes_deleted_at_idx').on(table.deletedAt),
    // Live routes only: a deleted route doesn't block uploading the same ride again.
    uniqueIndex('routes_user_client_id_idx')
      .on(table.userId, table.clientId)
      .where(sql`${table.clientId} is not null and ${table.deletedAt} is null`),
  ],
);

export type Route = typeof routes.$inferSelect;
export type NewRoute = typeof routes.$inferInsert;
