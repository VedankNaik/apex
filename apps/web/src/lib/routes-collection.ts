import {
  createCollection,
  localOnlyCollectionOptions,
  type InitialQueryBuilder,
} from '@tanstack/react-db';
import type { BoundingBox, Route } from '@apex/contracts';
import { tagRef, type RouteFilters } from './routes-query';

/**
 * Every route the map has fetched, keyed by id (ADR-0006). Each `GET /routes`
 * response is merged in rather than replacing what's there, so panning back
 * over an area shows its routes straight away and they survive a failed fetch.
 */
export function createRoutesCollection() {
  return createCollection(
    localOnlyCollectionOptions<Route, string>({ getKey: (route) => route.id }),
  );
}

export type RoutesCollection = ReturnType<typeof createRoutesCollection>;

/** Merges a fetched page into the collection. */
export function upsertRoutes(collection: RoutesCollection, routes: Route[]): void {
  for (const route of routes) {
    if (collection.has(route.id)) {
      collection.update(route.id, (draft) => Object.assign(draft, route));
    } else {
      collection.insert(route);
    }
  }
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
  const lons = route.geometry.coordinates.map(([lon]) => lon);
  const lats = route.geometry.coordinates.map(([, lat]) => lat);
  return (
    Math.min(...lons) <= bbox.maxLon &&
    Math.max(...lons) >= bbox.minLon &&
    Math.min(...lats) <= bbox.maxLat &&
    Math.max(...lats) >= bbox.minLat
  );
}

function carriesAllTags(route: Route, tagRefs: string[]): boolean {
  const carried = new Set(route.tags.map((tag) => tagRef(tag.categorySlug, tag.slug)));
  return tagRefs.every((ref) => carried.has(ref));
}
