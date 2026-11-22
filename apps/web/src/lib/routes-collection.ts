import {
  type Collection,
  type IndexedDBInstance,
  type InitialQueryBuilder,
} from '@tanstack/react-db';
import type { BoundingBox, LineString, PaginationMeta, Route } from '@apex/contracts';
import { createStoredCollection, openStoredCollection } from './app-database';
import { tagRef, type RouteFilters, type RoutesRequest } from './routes-query';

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
  return createStoredCollection<StoredRoute>('routes', (row) => row.id, db);
}

/**
 * The routes collection stored in IndexedDB, loaded and ready to read — so
 * routes fetched on an earlier visit show with no network. Routes not fetched
 * for 30 days are dropped.
 */
export async function openRoutesCollection(
  options: { idbFactory?: IDBFactory; now?: number } = {},
): Promise<RoutesCollection> {
  const collection = await openStoredCollection(createRoutesCollection, options.idbFactory);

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

/** Drops one route the API no longer has (a 404, or its contributor deleted it). */
export function forgetRoute(collection: RoutesCollection, id: string): void {
  if (collection.has(id)) collection.delete(id);
}

/**
 * Drops stored routes that were deleted on the server. A page fetched with no
 * tag filter, and not cut off by its limit, lists every live route crossing
 * the box it asked for; a stored route crossing that box but missing from it
 * is gone.
 */
export async function dropDeletedRoutes(
  collection: RoutesCollection,
  request: RoutesRequest,
  page: { data: Route[]; meta: PaginationMeta },
): Promise<void> {
  if (request.query.tags || page.meta.total > page.data.length) return;
  const live = new Set(page.data.map((route) => route.id));
  const deleted = collection.toArray
    .filter((route) => !live.has(route.id) && crossesBox(route.geometry, request.bbox))
    .map((route) => route.id);
  if (deleted.length > 0) await collection.delete(deleted).isPersisted.promise;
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

/**
 * Whether the line crosses the box, as PostGIS `ST_Intersects` decides it for
 * `GET /routes` — exact, unlike the envelope check above.
 */
function crossesBox(line: LineString, bbox: BoundingBox): boolean {
  const points = line.coordinates;
  for (let i = 1; i < points.length; i++) {
    if (segmentCrossesBox(points[i - 1], points[i], bbox)) return true;
  }
  return false;
}

/**
 * Liang–Barsky clipping: narrows the segment's `[0, 1]` parameter range by
 * each edge of the box; any range left means part of the segment is inside.
 */
function segmentCrossesBox([x0, y0]: number[], [x1, y1]: number[], bbox: BoundingBox): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let enter = 0;
  let leave = 1;
  for (const [p, q] of [
    [-dx, x0 - bbox.minLon],
    [dx, bbox.maxLon - x0],
    [-dy, y0 - bbox.minLat],
    [dy, bbox.maxLat - y0],
  ]) {
    if (p === 0) {
      // Parallel to this edge: inside it all along, or never.
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) enter = Math.max(enter, t);
    else leave = Math.min(leave, t);
    if (enter > leave) return false;
  }
  return true;
}

/** Whether the route carries every selected `category/value` tag ref. */
export function carriesAllTags(route: Route, tagRefs: string[]): boolean {
  const carried = new Set(route.tags.map((tag) => tagRef(tag.categorySlug, tag.slug)));
  return tagRefs.every((ref) => carried.has(ref));
}
