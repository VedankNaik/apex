import {
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { baseColumns } from './base';
import { routes } from './routes';

/** A dimension of the tag taxonomy — "Road type", "Surface", "Twistiness". */
export const tagCategories = pgTable('tag_categories', {
  ...baseColumns,
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  /** Display position — categories are listed in this order, not by id or name. */
  sortOrder: integer('sort_order').notNull().default(0),
});

/** A selectable value within a category — "Ghat road", "Very twisty". */
export const tagValues = pgTable(
  'tag_values',
  {
    ...baseColumns,
    categoryId: uuid('category_id')
      .notNull()
      .references(() => tagCategories.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    slug: text('slug').notNull(),
    /** Display position within the category — keeps ordinal scales like Beginner → Expert in order. */
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [unique('tag_values_category_id_slug_unique').on(table.categoryId, table.slug)],
);

/** Join table: the tags a contributor applied to a route. */
export const routeTags = pgTable(
  'route_tags',
  {
    routeId: uuid('route_id')
      .notNull()
      .references(() => routes.id, { onDelete: 'cascade' }),
    tagValueId: uuid('tag_value_id')
      .notNull()
      .references(() => tagValues.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.routeId, table.tagValueId] }),
    index('route_tags_route_id_idx').on(table.routeId),
  ],
);

export type TagCategory = typeof tagCategories.$inferSelect;
export type NewTagCategory = typeof tagCategories.$inferInsert;
export type TagValue = typeof tagValues.$inferSelect;
export type NewTagValue = typeof tagValues.$inferInsert;
export type RouteTag = typeof routeTags.$inferSelect;
export type NewRouteTag = typeof routeTags.$inferInsert;
