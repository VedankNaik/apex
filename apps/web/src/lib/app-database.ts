import {
  createCollection,
  createIndexedDB,
  indexedDBCollectionOptions,
  localOnlyCollectionOptions,
  type Collection,
  type IndexedDBInstance,
} from '@tanstack/react-db';

/**
 * Apex's IndexedDB object stores, one per stored collection (ADR-0006). Adding
 * one means bumping `DATABASE_VERSION`; the upgrade only adds what's missing,
 * so stored rows survive it. `pending-uploads` predates the Outbox and is only
 * read to move what it still holds into `outbox`.
 */
const STORES = ['routes', 'tag-categories', 'pending-uploads', 'outbox'] as const;
const DATABASE_VERSION = 4;

type StoreName = (typeof STORES)[number];

/**
 * Rejects if an upgrade is blocked by a connection that won't close, rather than
 * waiting on it: the app renders only once its stores are open.
 */
function openAppDatabase(idbFactory?: IDBFactory): Promise<IndexedDBInstance> {
  return new Promise((resolve, reject) => {
    createIndexedDB({
      name: 'apex',
      version: DATABASE_VERSION,
      stores: STORES,
      idbFactory,
      onBlocked: () => reject(new Error('Opening the app database is blocked by another tab')),
    }).then(resolve, reject);
  });
}

/** A collection held in memory only, or kept in `store` of `db` so it outlives a reload. */
export function createStoredCollection<T extends object>(
  store: StoreName,
  getKey: (row: T) => string,
  db?: IndexedDBInstance,
): Collection<T, string> {
  return createCollection(
    db
      ? indexedDBCollectionOptions<T, string>({ db, name: store, getKey })
      : localOnlyCollectionOptions<T, string>({ getKey }),
  );
}

/**
 * A collection stored in the app database, loaded and ready to read. Falls back
 * to memory (`create()` with no database) where IndexedDB can't be opened or
 * read: the app must render either way.
 */
export async function openStoredCollection<TCollection extends { preload(): Promise<void> }>(
  create: (db?: IndexedDBInstance) => TCollection,
  idbFactory?: IDBFactory,
  afterOpen?: (collection: TCollection, db: IndexedDBInstance) => Promise<void>,
): Promise<TCollection> {
  let collection: TCollection;
  let db: IndexedDBInstance;
  try {
    db = await openAppDatabase(idbFactory);
    collection = create(db);
    await collection.preload();
  } catch {
    return create();
  }
  // Runs only against the stored collection. If it fails, that collection is
  // still the one to use: the app must render either way.
  await afterOpen?.(collection, db).catch(() => undefined);
  return collection;
}
