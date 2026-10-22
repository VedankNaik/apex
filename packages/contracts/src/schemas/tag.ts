import { z } from 'zod';
import { SLUG_PATTERN, slugSchema, uuidSchema } from './common';

/** A selectable value within a category — "Ghat road", "Very twisty". */
export const tagValueSchema = z.object({
  id: uuidSchema,
  label: z.string(),
  slug: slugSchema,
});

/** A dimension of the taxonomy with the values a contributor can pick from. */
export const tagCategorySchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: slugSchema,
  values: z.array(tagValueSchema),
});

/**
 * A tag as it appears on a route. Carries its category slug so the client can
 * group tags by category without joining against `GET /tags`.
 */
export const routeTagSchema = tagValueSchema.extend({
  categorySlug: slugSchema,
});

/**
 * A tag picked by `category-slug/value-slug`, e.g. `traffic/moderate`. A bare
 * value slug is not enough to pick a tag: `moderate` names a value under Traffic,
 * Fuel stops and Difficulty alike.
 */
export const tagRefSchema = z
  .string()
  .regex(
    new RegExp(`^${SLUG_PATTERN}/${SLUG_PATTERN}$`),
    'Expected a "category-slug/value-slug" tag reference',
  );

export type TagValue = z.infer<typeof tagValueSchema>;
export type TagCategory = z.infer<typeof tagCategorySchema>;
export type RouteTag = z.infer<typeof routeTagSchema>;
