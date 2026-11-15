import {
  check,
  index,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { routes } from './routes';
import { users } from './users';

/** A Member's rating of a route, with optional text. One per Member per route. */
export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    routeId: uuid('route_id')
      .notNull()
      .references(() => routes.id, { onDelete: 'cascade' }),
    /** Stars, 1 to 5 — the bounds live in `@apex/contracts` and are repeated in the check below. */
    rating: smallint('rating').notNull(),
    text: text('text'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('reviews_user_id_route_id_unique').on(table.userId, table.routeId),
    check('reviews_rating_range', sql`${table.rating} BETWEEN 1 AND 5`),
    // Lists a route's reviews newest first, and totals them.
    index('reviews_route_id_created_at_idx').on(table.routeId, table.createdAt),
  ],
);

export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
