import { z } from 'zod';
import { slugSchema, uuidSchema } from './common';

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

export type TagValue = z.infer<typeof tagValueSchema>;
export type TagCategory = z.infer<typeof tagCategorySchema>;
export type RouteTag = z.infer<typeof routeTagSchema>;
