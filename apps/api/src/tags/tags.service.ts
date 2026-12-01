import { BadRequestException, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, or } from 'drizzle-orm';
import { routeTags, tagCategories, tagValues, type Database } from '@apex/db';
import {
  untaggedCategories,
  type RouteTag,
  type TagCategory,
} from '@apex/contracts';
import { InjectDatabase } from '@api/database/database.module';

@Injectable()
export class TagsService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  /** Every category with its values nested, both in display order. */
  async listTaxonomy(): Promise<TagCategory[]> {
    const rows = await this.db
      .select({ category: tagCategories, value: tagValues })
      .from(tagCategories)
      .leftJoin(tagValues, eq(tagValues.categoryId, tagCategories.id))
      .orderBy(asc(tagCategories.sortOrder), asc(tagValues.sortOrder));

    // Rows arrive grouped by category, so a Map keeps that order while nesting.
    const byCategory = new Map<string, TagCategory>();
    for (const { category, value } of rows) {
      let entry = byCategory.get(category.id);
      if (!entry) {
        entry = {
          id: category.id,
          name: category.name,
          slug: category.slug,
          values: [],
        };
        byCategory.set(category.id, entry);
      }
      if (value) {
        entry.values.push({
          id: value.id,
          label: value.label,
          slug: value.slug,
        });
      }
    }
    return [...byCategory.values()];
  }

  /** 400 naming every category `refs` picks no tag in — an upload needs one in each. */
  async requireEveryCategory(refs: string[]): Promise<void> {
    const untagged = untaggedCategories(await this.listTaxonomy(), refs);
    if (untagged.length > 0) {
      throw new BadRequestException(
        `Missing tags for: ${untagged.map((category) => category.name).join(', ')}`,
      );
    }
  }

  /** `category/value` references to tag value ids; 400 naming any that don't exist. */
  async resolveRefs(refs: string[]): Promise<string[]> {
    const unique = [...new Set(refs)];
    if (unique.length === 0) return [];

    const rows = await this.db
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

  /** Each route's tags, in taxonomy display order. */
  async forRoutes(routeIds: string[]): Promise<Map<string, RouteTag[]>> {
    const byRoute = new Map<string, RouteTag[]>();
    if (routeIds.length === 0) return byRoute;

    const rows = await this.db
      .select({
        routeId: routeTags.routeId,
        id: tagValues.id,
        label: tagValues.label,
        slug: tagValues.slug,
        categorySlug: tagCategories.slug,
      })
      .from(routeTags)
      .innerJoin(tagValues, eq(tagValues.id, routeTags.tagValueId))
      .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
      .where(inArray(routeTags.routeId, routeIds))
      .orderBy(asc(tagCategories.sortOrder), asc(tagValues.sortOrder));

    for (const { routeId, ...tag } of rows) {
      const tags = byRoute.get(routeId) ?? [];
      tags.push(tag);
      byRoute.set(routeId, tags);
    }
    return byRoute;
  }
}
