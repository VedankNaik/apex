import {
  createCollection,
  indexedDBCollectionOptions,
  localOnlyCollectionOptions,
  type Collection,
  type IndexedDBInstance,
} from '@tanstack/react-db';
import type { TagCategory } from '@apex/contracts';
import { openStoredCollection } from './app-database';

/**
 * The tag taxonomy as last fetched, keyed by category id (ADR-0006), so the tag
 * filters work offline.
 */
export type TagCategoriesCollection = Collection<StoredTagCategory, string>;

/** A category, and its place in the taxonomy's display order. */
type StoredTagCategory = TagCategory & { position: number };

/** Held in memory only, or stored in `db` so it outlives a reload. */
export function createTagCategoriesCollection(db?: IndexedDBInstance): TagCategoriesCollection {
  const getKey = (category: StoredTagCategory) => category.id;
  return createCollection(
    db
      ? indexedDBCollectionOptions<StoredTagCategory, string>({ db, name: 'tags', getKey })
      : localOnlyCollectionOptions<StoredTagCategory, string>({ getKey }),
  );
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
  const latest = new Set(categories.map((category) => category.id));
  const dropped = collection.toArray.filter((category) => !latest.has(category.id));
  const transactions = categories.map((category, position) => {
    const stored = { ...category, position };
    return collection.has(category.id)
      ? collection.update(category.id, (draft) => Object.assign(draft, stored))
      : collection.insert(stored);
  });
  if (dropped.length > 0) {
    transactions.push(collection.delete(dropped.map((category) => category.id)));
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
