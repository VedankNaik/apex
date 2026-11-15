import { index, pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { routes } from './routes';
import { users } from './users';

/** Join table: the routes a Member bookmarked. Private to that Member. */
export const savedRoutes = pgTable(
  'saved_routes',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    routeId: uuid('route_id')
      .notNull()
      .references(() => routes.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.routeId] }),
    // Lists a Member's saves newest first.
    index('saved_routes_user_id_created_at_idx').on(table.userId, table.createdAt),
  ],
);

export type SavedRoute = typeof savedRoutes.$inferSelect;
export type NewSavedRoute = typeof savedRoutes.$inferInsert;
