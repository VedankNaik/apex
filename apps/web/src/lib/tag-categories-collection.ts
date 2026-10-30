import { type Collection, type IndexedDBInstance } from '@tanstack/react-db';
import type { TagCategory } from '@apex/contracts';
import { createStoredCollection, openStoredCollection } from './app-database';

/**
 * The tag taxonomy as last fetched, keyed by category slug (ADR-0006), so the tag
 * filters work offline.
 */
export type TagCategoriesCollection = Collection<StoredTagCategory, string>;

/** A category, and its place in the taxonomy's display order. */
type StoredTagCategory = TagCategory & { position: number };

/** Held in memory only, or stored in `db` so it outlives a reload. */
export function createTagCategoriesCollection(db?: IndexedDBInstance): TagCategoriesCollection {
  return createStoredCollection<StoredTagCategory>('tag-categories', (row) => row.slug, db);
}

/** The tag categories stored in IndexedDB, loaded and ready to read. */
export function openTagCategoriesCollection(
  options: { idbFactory?: IDBFactory } = {},
): Promise<TagCategoriesCollection> {
  return openStoredCollection(createTagCategoriesCollection, options.idbFactory);
}

/**
 * Stores a fetched taxonomy in place of the last one. It's seeded and
 * read-only, so each fetch is the whole of it, in display order.
 */
export async function replaceTagCategories(
  collection: TagCategoriesCollection,
  categories: TagCategory[],
): Promise<void> {
  const latest = new Set(categories.map((category) => category.slug));
  const dropped = collection.toArray.filter((category) => !latest.has(category.slug));
  const transactions = categories.map((category, position) => {
    const stored = { ...category, position };
    return collection.has(category.slug)
      ? collection.update(category.slug, (draft) => Object.assign(draft, stored))
      : collection.insert(stored);
  });
  if (dropped.length > 0) {
    transactions.push(collection.delete(dropped.map((category) => category.slug)));
  }
  await Promise.all(transactions.map((transaction) => transaction.isPersisted.promise));
}

/** The stored taxonomy in display order; empty if it was never fetched. */
export function storedTagCategories(collection: TagCategoriesCollection): TagCategory[] {
  return (
    collection.toArray
      .sort((a, b) => a.position - b.position)
      // Just the contract's fields: rows also carry the position and the
      // collection's own `$`-prefixed props.
      .map(({ id, name, slug, values }) => ({ id, name, slug, values }))
  );
}
