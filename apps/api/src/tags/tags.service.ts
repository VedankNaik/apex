import { Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { tagCategories, tagValues, type Database } from '@apex/db';
import type { TagCategory } from '@apex/contracts';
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
}
