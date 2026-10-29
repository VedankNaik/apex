import { z } from 'zod';
import { latitudeSchema, longitudeSchema } from '@apex/contracts';

/** The deepest zoom OpenStreetMap serves tiles for. */
export const MAX_ZOOM = 19;

/** Where the map is looking: its centre and zoom level. */
export interface MapView {
  lat: number;
  lon: number;
  zoom: number;
}

/** The map view as `/` search params — all of it, or none. */
export type MapSearch = Partial<MapView>;

const mapViewSchema = z.object({
  lat: latitudeSchema,
  lon: longitudeSchema,
  zoom: z.number().min(0).max(MAX_ZOOM),
});

/**
 * Reads `?lat&lon&zoom` off the map URL, which the map keeps up to date as it
 * moves — so navigating back to it lands where the rider left it. A partial or
 * hand-mangled view is dropped whole and the map opens on its default view.
 */
export function validateMapSearch(search: Record<string, unknown>): MapSearch {
  const view = mapViewSchema.safeParse(search);
  return view.success ? view.data : {};
}

/** The view a validated search holds, if any. */
export function mapViewFrom(search: MapSearch): MapView | undefined {
  const { lat, lon, zoom } = search;
  return lat === undefined || lon === undefined || zoom === undefined
    ? undefined
    : { lat, lon, zoom };
}

/** About a metre — enough for a map position, and it keeps the URL short. */
const COORDINATE_DECIMALS = 5;

/** The search params to write for a view. */
export function toMapSearch(view: MapView): MapSearch {
  const round = (value: number) => Number(value.toFixed(COORDINATE_DECIMALS));
  return { lat: round(view.lat), lon: round(view.lon), zoom: view.zoom };
}
