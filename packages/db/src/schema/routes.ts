import {
  doublePrecision,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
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
    /** Set instead of deleting the row — see ADR-0009. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    // Without GIST here every bounding-box query is a full table scan (ADR-0009).
    index('routes_geometry_idx').using('gist', table.geometry),
    index('routes_user_id_idx').on(table.userId),
    index('routes_deleted_at_idx').on(table.deletedAt),
  ],
);

export type Route = typeof routes.$inferSelect;
export type NewRoute = typeof routes.$inferInsert;
