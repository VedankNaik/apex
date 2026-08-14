import { timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Columns every table carries. Spread into each `pgTable` definition so ids and
 * timestamps stay identical across the schema (ADR-0009).
 */
export const baseColumns = {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  /** Maintained by the `set_updated_at` trigger, so raw SQL writes bump it too. */
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};
