import { pgTable, text } from 'drizzle-orm/pg-core';
import { baseColumns } from './base';

/** A contributor — a rider who signed in with Google and can upload routes. */
export const users = pgTable('users', {
  ...baseColumns,
  /** The OAuth subject — one account per Google identity. */
  googleId: text('google_id').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  avatarUrl: text('avatar_url'),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
