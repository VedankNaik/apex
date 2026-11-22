import { date, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { routes } from './routes';
import { users } from './users';

/**
 * A Member's record that they rode a route on a day. Many per Member per
 * route, and private to that Member; only each route's count is public. The
 * no-future-date rule lives in `@apex/contracts`.
 */
export const rides = pgTable(
  'rides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    routeId: uuid('route_id')
      .notNull()
      .references(() => routes.id, { onDelete: 'cascade' }),
    rideDate: date('ride_date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Lists a Member's ride log newest first.
    index('rides_user_id_ride_date_idx').on(table.userId, table.rideDate),
    // Counts each route's Rides.
    index('rides_route_id_idx').on(table.routeId),
  ],
);

export type Ride = typeof rides.$inferSelect;
export type NewRide = typeof rides.$inferInsert;
