import { check, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { rides } from './rides';

/**
 * What a Member says a route was like on one of their Rides. At most one per
 * Ride, and gone with it. Its route, author and date are the Ride's. Never
 * averaged into a route's rating. The length limit lives in `@apex/contracts`
 * and is repeated in the check below.
 */
export const rideReports = pgTable(
  'ride_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    rideId: uuid('ride_id')
      .notNull()
      .references(() => rides.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    /** When the Member wrote the current text. An older write never replaces a newer one. */
    writtenAt: timestamp('written_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('ride_reports_ride_id_unique').on(table.rideId),
    check('ride_reports_text_length', sql`char_length(${table.text}) BETWEEN 1 AND 500`),
  ],
);

export type RideReport = typeof rideReports.$inferSelect;
export type NewRideReport = typeof rideReports.$inferInsert;
