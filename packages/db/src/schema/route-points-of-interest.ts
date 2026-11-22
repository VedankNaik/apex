import { jsonb, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { routes } from './routes';

/** One place as cached: what the Points of interest endpoint returns, kind as a string. */
export type CachedPointOfInterest = {
  kind: string;
  name: string | null;
  position: [number, number];
};

/**
 * Each Route's Points of interest as last fetched from the provider. A cache,
 * not a record: the provider is slow and rate-limited (ADR-0012), so a Route's
 * list is fetched once and reused until it is old. One row per Route, gone
 * with it.
 */
export const routePointsOfInterest = pgTable('route_points_of_interest', {
  routeId: uuid('route_id')
    .primaryKey()
    .references(() => routes.id, { onDelete: 'cascade' }),
  points: jsonb('points').$type<CachedPointOfInterest[]>().notNull(),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
});

export type RoutePointsOfInterest = typeof routePointsOfInterest.$inferSelect;
