import type { BoundingBox } from '@apex/contracts';

/** What the map view filters routes by. */
export interface RouteFilters {
  /** The map viewport. */
  bbox: BoundingBox;
  /** Selected tags as `category-slug/value-slug` refs; a route must carry all of them. */
  tagRefs: string[];
}

/**
 * Grid the viewport snaps to — 0.01° is about a kilometre. Rounding outward keeps
 * every visible route inside the box while letting small pans reuse a cached
 * response instead of refetching.
 */
const BBOX_PRECISION = 100;

/**
 * Absorbs float error in the scaling, so an edge already on the grid (`16.06`,
 * which scales to `1605.9999…`) is not pushed a cell outward.
 */
const GRID_EPSILON = 1e-6;

export type RoutesRequest = ReturnType<typeof routesRequest>;

const floorTo = (value: number) =>
  Math.floor(value * BBOX_PRECISION + GRID_EPSILON) / BBOX_PRECISION;
const ceilTo = (value: number) => Math.ceil(value * BBOX_PRECISION - GRID_EPSILON) / BBOX_PRECISION;

const clamp = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit);

/** The `GET /routes` query for the current filters, and the box it asks for. */
export function routesRequest(filters: RouteFilters) {
  // A zoomed-out Leaflet viewport runs past ±180°/±90°, which the API rejects.
  const minLon = clamp(floorTo(filters.bbox.minLon), 180);
  const minLat = clamp(floorTo(filters.bbox.minLat), 90);
  const maxLon = clamp(ceilTo(filters.bbox.maxLon), 180);
  const maxLat = clamp(ceilTo(filters.bbox.maxLat), 90);
  const bbox = { minLon, minLat, maxLon, maxLat };

  const tags = tagQuery(filters.tagRefs);
  const query = {
    bbox: [minLon, minLat, maxLon, maxLat].join(','),
    ...(tags.length > 0 && { tags }),
  };
  return { queryKey: ['routes', query] as const, query, bbox };
}

/**
 * The `tags` a `GET /routes` query sends for the selected refs. The API matches
 * bare value slugs, so `traffic/moderate` and `difficulty/moderate` collapse
 * into one `moderate`. The response is then a superset; the caller narrows it
 * back by category with `carriesAllTags`.
 */
export function tagQuery(tagRefs: string[]): string[] {
  return [...new Set(tagRefs.map(valueSlug))].sort();
}

/** The query key for one route's `GET /routes/:id`. */
export function routeKey(id: string) {
  return ['routes', id] as const;
}

/** The ref picking one tag, e.g. `road-type` + `ghat-road` → `road-type/ghat-road`. */
export function tagRef(categorySlug: string, valueSlug: string): string {
  return `${categorySlug}/${valueSlug}`;
}

/** `road-type/ghat-road` → `ghat-road`. */
function valueSlug(tagRef: string): string {
  return tagRef.slice(tagRef.indexOf('/') + 1);
}
