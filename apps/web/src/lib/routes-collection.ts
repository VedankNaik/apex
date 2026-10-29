import {
  createCollection,
  createIndexedDB,
  indexedDBCollectionOptions,
  localOnlyCollectionOptions,
  type Collection,
  type IndexedDBInstance,
  type InitialQueryBuilder,
} from '@tanstack/react-db';
import type { BoundingBox, Route } from '@apex/contracts';
import { tagRef, type RouteFilters } from './routes-query';

/**
 * Every route the map has fetched, keyed by id (ADR-0006). Each `GET /routes`
 * response is merged in rather than replacing what's there, so panning back
 * over an area shows its routes straight away and they survive a failed fetch.
 */
export type RoutesCollection = Collection<StoredRoute, string>;

/** A route, and when it was last fetched (ms since the epoch). */
export type StoredRoute = Route & { fetchedAt: number };

/**
 * How long a route is kept without being fetched again. Bounds what the
 * collection stores to what a rider has looked at recently.
 */
const ROUTE_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;

/** Held in memory only, or stored in `db` so it outlives a reload. */
export function createRoutesCollection(db?: IndexedDBInstance): RoutesCollection {
  const getKey = (route: StoredRoute) => route.id;
  return createCollection(
    db
      ? indexedDBCollectionOptions<StoredRoute, string>({ db, name: 'routes', getKey })
      : localOnlyCollectionOptions<StoredRoute, string>({ getKey }),
  );
}

/**
 * The routes collection stored in IndexedDB, loaded and ready to read — so
 * routes fetched on an earlier visit show with no network. Routes not fetched
 * for 30 days are dropped. Falls back to memory where IndexedDB can't be opened
 * or read: the app must render either way.
 */
export async function openRoutesCollection(
  options: { idbFactory?: IDBFactory; now?: number } = {},
): Promise<RoutesCollection> {
  let collection: RoutesCollection;
  try {
    const db = await createIndexedDB({
      name: 'apex',
      version: 1,
      stores: ['routes'],
      idbFactory: options.idbFactory,
    });
    collection = createRoutesCollection(db);
    await collection.preload();
  } catch {
    collection = createRoutesCollection();
  }

  const expiredBefore = (options.now ?? Date.now()) - ROUTE_EXPIRY_MS;
  const expired = collection.toArray.filter((route) => route.fetchedAt < expiredBefore);
  if (expired.length > 0) {
    // Housekeeping: if it can't be stored, the next open tries again.
    await collection.delete(expired.map((route) => route.id)).isPersisted.promise.catch(() => {});
  }
  return collection;
}

/**
 * Merges a fetched page into the collection. The routes are readable at once;
 * the promise settles once they're stored.
 */
export async function upsertRoutes(
  collection: RoutesCollection,
  routes: Route[],
  now = Date.now(),
): Promise<void> {
  const transactions = routes.map((route) => {
    const stored = { ...route, fetchedAt: now };
    return collection.has(route.id)
      ? collection.update(route.id, (draft) => Object.assign(draft, stored))
      : collection.insert(stored);
  });
  await Promise.all(transactions.map((transaction) => transaction.isPersisted.promise));
}

/**
 * The routes to draw for the current filters. Runs over everything fetched so
 * far, so it re-applies the filters the API already did — and is stricter on
 * tags, matching each by category where the API only sees bare value slugs.
 */
export function visibleRoutesQuery(collection: RoutesCollection, filters: RouteFilters) {
  return (q: InitialQueryBuilder) =>
    q
      .from({ route: collection })
      .fn.where(
        ({ route }) =>
          overlapsViewport(route, filters.bbox) && carriesAllTags(route, filters.tagRefs),
      );
}

/**
 * Compares the route's envelope with the viewport — looser than the API's
 * PostGIS intersection, so it can keep a route that bends around the viewport.
 * That one is drawn off-screen, which costs nothing visible.
 */
function overlapsViewport(route: Route, bbox: BoundingBox): boolean {
  // A loop, not `Math.min(...coords)`: a long GPX track can exceed the spread
  // argument limit.
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of route.geometry.coordinates) {
    minLon = Math.min(minLon, lon);
    minLat = Math.min(minLat, lat);
    maxLon = Math.max(maxLon, lon);
    maxLat = Math.max(maxLat, lat);
  }
  return (
    minLon <= bbox.maxLon && maxLon >= bbox.minLon && minLat <= bbox.maxLat && maxLat >= bbox.minLat
  );
}

function carriesAllTags(route: Route, tagRefs: string[]): boolean {
  const carried = new Set(route.tags.map((tag) => tagRef(tag.categorySlug, tag.slug)));
  return tagRefs.every((ref) => carried.has(ref));
}
