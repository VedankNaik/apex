import { check, date, index, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { baseColumns } from './base';
import { routes } from './routes';
import { users } from './users';

/**
 * A Member's plan for a multi-day ride: Routes split into days. Private to
 * that Member. Its days are its entries, grouped by `day`.
 */
export const trips = pgTable(
  'trips',
  {
    ...baseColumns,
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The length bound lives in `@apex/contracts`. */
    name: text('name').notNull(),
    /** The date of day 1, or null while the Member hasn't picked one. */
    startDate: date('start_date', { mode: 'string' }),
    /**
     * The secret in the Trip's read-only share link, or null while it has
     * none. Revoking clears it, so the old link stops working.
     */
    shareToken: text('share_token').unique('trips_share_token_unique'),
  },
  (table) => [
    // Lists a Member's Trips, most recently changed first.
    index('trips_user_id_updated_at_idx').on(table.userId, table.updatedAt),
  ],
);

export type Trip = typeof trips.$inferSelect;
export type NewTrip = typeof trips.$inferInsert;

/**
 * One Route on one day of a Trip. A Route deleted by its contributor keeps
 * its entry (routes are soft-deleted), shown as "route removed" in its day.
 */
export const tripEntries = pgTable(
  'trip_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    routeId: uuid('route_id')
      .notNull()
      .references(() => routes.id, { onDelete: 'cascade' }),
    /** 1 for the Trip's first day. */
    day: integer('day').notNull(),
    /** 0 for the day's first Route. */
    position: integer('position').notNull(),
  },
  (table) => [
    unique('trip_entries_trip_id_day_position_unique').on(table.tripId, table.day, table.position),
    check('trip_entries_day_positive', sql`${table.day} >= 1`),
    check('trip_entries_position_non_negative', sql`${table.position} >= 0`),
    // Finds the Trips a Route is in.
    index('trip_entries_route_id_idx').on(table.routeId),
  ],
);

export type TripEntry = typeof tripEntries.$inferSelect;
export type NewTripEntry = typeof tripEntries.$inferInsert;
