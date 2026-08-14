import { and, isNull, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

/** Any table that records removal by stamping `deleted_at` instead of dropping the row. */
export type SoftDeletable = { deletedAt: PgColumn };

/**
 * The `WHERE` clause every query against a soft-deleting table must use (ADR-0009).
 * Extra conditions are ANDed on, so callers never have to remember the filter:
 *
 * ```ts
 * db.select().from(routes).where(withoutDeleted(routes, eq(routes.userId, id)))
 * ```
 */
export function withoutDeleted<TTable extends SoftDeletable>(
  table: TTable,
  ...conditions: (SQL | undefined)[]
): SQL {
  // `and` only returns undefined when every argument is — isNull never is.
  return and(isNull(table.deletedAt), ...conditions) as SQL;
}
