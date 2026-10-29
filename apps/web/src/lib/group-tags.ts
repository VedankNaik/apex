import type { RouteTag, TagCategory } from '@apex/contracts';

/** A route's tags within one category of the taxonomy. */
export interface TagGroup {
  categoryId: string;
  /** The category's display name, e.g. "Road type". */
  name: string;
  tags: RouteTag[];
}

/**
 * A route's tags grouped by category, in taxonomy display order. Categories the
 * route carries no tag in are left out.
 */
export function groupTagsByCategory(tags: RouteTag[], categories: TagCategory[]): TagGroup[] {
  return categories
    .map((category) => ({
      categoryId: category.id,
      name: category.name,
      tags: tags.filter((tag) => tag.categorySlug === category.slug),
    }))
    .filter((group) => group.tags.length > 0);
}
