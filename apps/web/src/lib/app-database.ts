import { createIndexedDB, type IndexedDBInstance } from '@tanstack/react-db';

/**
 * Apex's IndexedDB database, one object store per stored collection (ADR-0006).
 * Bump `version` when adding a store; the upgrade only adds what's missing, so
 * stored rows survive it.
 */
function openAppDatabase(idbFactory?: IDBFactory): Promise<IndexedDBInstance> {
  return createIndexedDB({ name: 'apex', version: 2, stores: ['routes', 'tags'], idbFactory });
}

/**
 * A collection stored in the app database, loaded and ready to read. Falls back
 * to memory (`create()` with no database) where IndexedDB can't be opened or
 * read: the app must render either way.
 */
export async function openStoredCollection<TCollection extends { preload(): Promise<void> }>(
  create: (db?: IndexedDBInstance) => TCollection,
  idbFactory?: IDBFactory,
): Promise<TCollection> {
  try {
    const collection = create(await openAppDatabase(idbFactory));
    await collection.preload();
    return collection;
  } catch {
    return create();
  }
}
