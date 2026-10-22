import { BadRequestException } from '@nestjs/common';
import { and, eq, or } from 'drizzle-orm';
import { tagCategories, tagValues, type Database } from '@apex/db';

/** `category/value` references to tag value ids; 400 naming any that don't exist. */
export async function resolveTagRefs(
  db: Database,
  refs: string[],
): Promise<string[]> {
  const unique = [...new Set(refs)];
  if (unique.length === 0) return [];

  const rows = await db
    .select({
      id: tagValues.id,
      slug: tagValues.slug,
      categorySlug: tagCategories.slug,
    })
    .from(tagValues)
    .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
    .where(
      or(
        ...unique.map((ref) => {
          const [categorySlug, slug] = ref.split('/');
          return and(
            eq(tagCategories.slug, categorySlug),
            eq(tagValues.slug, slug),
          );
        }),
      ),
    );

  const idsByRef = new Map(
    rows.map((row) => [`${row.categorySlug}/${row.slug}`, row.id]),
  );
  const unknown = unique.filter((ref) => !idsByRef.has(ref));
  if (unknown.length > 0) {
    throw new BadRequestException(`Unknown tags: ${unknown.join(', ')}`);
  }
  return unique.map((ref) => idsByRef.get(ref) as string);
}
