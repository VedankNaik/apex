import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import { tagCategories, tagValues } from '@db/schema';
import { seedTagTaxonomy } from '@db/seed';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

afterAll(close);

beforeEach(() => resetDatabase(db));

/** The taxonomy as GLOSSARY.md writes it down, category by category, in display order. */
const GLOSSARY_TAXONOMY = [
  ['Road type', ['NH', 'State Highway', 'District road', 'Ghat road', 'Forest road']],
  ['Surface', ['Excellent tarmac', 'Good tarmac', 'Patchy', 'Gravel/dirt']],
  ['Scenery', ['Ghats/hills', 'Coastal', 'Forest', 'Desert', 'Plains', 'Waterfalls']],
  ['Traffic', ['Very low', 'Low', 'Moderate', 'High']],
  ['Twistiness', ['Straight', 'Some curves', 'Twisty', 'Very twisty']],
  ['Fuel stops', ['Plentiful (<20km)', 'Moderate (~50km)', 'Sparse (plan ahead)']],
  ['Best season', ['Year-round', 'Winter', 'Post-monsoon', 'Avoid monsoon']],
  ['Difficulty', ['Beginner', 'Moderate', 'Challenging', 'Expert']],
] as const;

/** Reads the taxonomy back as `[category name, value labels]`, both in `sort_order`. */
async function readTaxonomy() {
  const categories = await db.select().from(tagCategories).orderBy(asc(tagCategories.sortOrder));
  return Promise.all(
    categories.map(async (category) => {
      const values = await db
        .select()
        .from(tagValues)
        .where(eq(tagValues.categoryId, category.id))
        .orderBy(asc(tagValues.sortOrder));
      return [category.name, values.map((value) => value.label)];
    }),
  );
}

describe('seedTagTaxonomy', () => {
  it('populates every category with its values, in glossary order', async () => {
    await seedTagTaxonomy(db);

    expect(await readTaxonomy()).toEqual(GLOSSARY_TAXONOMY);
  });

  it('is safe to run again — no duplicate rows, and existing ids are kept', async () => {
    await seedTagTaxonomy(db);
    const firstIds = (await db.select({ id: tagValues.id }).from(tagValues)).map((row) => row.id);

    await seedTagTaxonomy(db);

    expect(await readTaxonomy()).toEqual(GLOSSARY_TAXONOMY);
    const secondIds = (await db.select({ id: tagValues.id }).from(tagValues)).map((row) => row.id);
    // Routes reference tag values by id, so a re-seed must not mint new ones.
    expect(secondIds.sort()).toEqual(firstIds.sort());
  });

  it('gives every category and value a URL-safe slug', async () => {
    await seedTagTaxonomy(db);

    const slugs = [
      ...(await db.select({ slug: tagCategories.slug }).from(tagCategories)),
      ...(await db.select({ slug: tagValues.slug }).from(tagValues)),
    ].map((row) => row.slug);

    expect(slugs).toHaveLength(8 + 34);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });
});
