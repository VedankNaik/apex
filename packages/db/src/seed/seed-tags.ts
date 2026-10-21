import { sql } from 'drizzle-orm';
import type { Database } from '@db/client';
import { tagCategories, tagValues } from '@db/schema';
import { tagTaxonomy, type TagCategoryDefinition } from './tag-taxonomy';

/**
 * Writes the taxonomy into `tag_categories` and `tag_values`. Idempotent: rows
 * are matched by slug and updated in place, so ids — which `route_tags` points
 * at — survive a re-run. A value dropped from the definition is left alone
 * rather than deleted, since routes may still carry it.
 */
export async function seedTagTaxonomy(
  db: Database,
  taxonomy: readonly TagCategoryDefinition[] = tagTaxonomy,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [categoryIndex, category] of taxonomy.entries()) {
      const [{ id: categoryId }] = await tx
        .insert(tagCategories)
        .values({ name: category.name, slug: category.slug, sortOrder: categoryIndex })
        .onConflictDoUpdate({
          target: tagCategories.slug,
          set: { name: category.name, sortOrder: categoryIndex },
        })
        .returning({ id: tagCategories.id });

      await tx
        .insert(tagValues)
        .values(
          category.values.map((value, valueIndex) => ({
            categoryId,
            label: value.label,
            slug: value.slug,
            sortOrder: valueIndex,
          })),
        )
        .onConflictDoUpdate({
          target: [tagValues.categoryId, tagValues.slug],
          set: { label: sql`excluded.label`, sortOrder: sql`excluded.sort_order` },
        });
    }
  });
}
