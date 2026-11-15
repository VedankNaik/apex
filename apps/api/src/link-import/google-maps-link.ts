import {
  longitudeSchema,
  latitudeSchema,
  MAX_WAYPOINTS,
} from '@apex/contracts';
import type { LonLat } from '@api/routing/providers';

/** Why a link can't be turned into waypoints. Each maps to its own message. */
export type LinkProblem = 'unreadable' | 'single-place' | 'too-many-places';

export class LinkImportError extends Error {
  constructor(readonly problem: LinkProblem) {
    super(problem);
  }
}

const SHORT_LINK_HOST = 'maps.app.goo.gl';
/** `google.com`, `www.google.com`, `maps.google.com`, `google.co.in`, … */
const GOOGLE_HOST =
  /^(?:www\.|maps\.)?google\.(?:com|co\.[a-z]{2}|[a-z]{2,3})$/;

export function isShortLinkHost(hostname: string): boolean {
  return hostname === SHORT_LINK_HOST;
}

export function isGoogleMapsHost(hostname: string): boolean {
  return GOOGLE_HOST.test(hostname);
}

/** A short link's host, so the caller knows to expand it first. */
export function isShortLink(url: string): boolean {
  const parsed = parseUrl(url);
  return !!parsed && isShortLinkHost(parsed.hostname);
}

/**
 * The places of a Google Maps directions link, as `[lon, lat]` in travel order.
 * Reads only what the link itself carries: coordinates in the path or the
 * `api=1` query, or the coordinates Google writes into `data=` next to each
 * named place. A place whose coordinates can't be matched to it fails the whole
 * link — nothing is looked up or guessed.
 */
export function parseDirectionsLink(url: string): LonLat[] {
  const parsed = parseUrl(url);
  if (!parsed || !isGoogleMapsHost(parsed.hostname)) {
    throw new LinkImportError('unreadable');
  }

  const places = placesOf(parsed);
  if (places.length < 2) throw new LinkImportError('single-place');
  if (places.length > MAX_WAYPOINTS)
    throw new LinkImportError('too-many-places');
  return places;
}

function placesOf(url: URL): LonLat[] {
  const segments = url.pathname.split('/').filter((_, i) => i > 0);
  const [maps, kind, ...rest] = segments;
  if (maps !== 'maps') throw new LinkImportError('unreadable');

  // A pin, a search or a bare map view names one spot, not a journey.
  if (kind === 'place' || kind === 'search' || kind?.startsWith('@')) {
    throw new LinkImportError('single-place');
  }
  if (kind !== 'dir') throw new LinkImportError('unreadable');

  if (url.searchParams.get('api') === '1') return apiPlaces(url.searchParams);
  return pathPlaces(rest, url.pathname);
}

/** `?api=1&origin=…&destination=…&waypoints=a|b` — every place must be `lat,lng`. */
function apiPlaces(params: URLSearchParams): LonLat[] {
  const origin = params.get('origin');
  const destination = params.get('destination');
  if (!origin || !destination) throw new LinkImportError('single-place');
  const stops = params.get('waypoints')?.split('|') ?? [];
  return [origin, ...stops, destination].map(coordinatePlace);
}

/** `/dir/<place>/<place>/@view/data=…` — places up to the first `@` or `data=` segment. */
function pathPlaces(segments: string[], pathname: string): LonLat[] {
  const end = segments.findIndex(
    (s) => s.startsWith('@') || s.startsWith('data='),
  );
  const named = (end === -1 ? segments : segments.slice(0, end)).map(
    decodeSegment,
  );
  const places = named.filter((s) => s !== '');
  // `/dir//Pune` has a destination only: an empty origin is "your location".
  if (places.length < 2) {
    if (places.length === 1) throw new LinkImportError('single-place');
    throw new LinkImportError('unreadable');
  }
  if (named.length !== places.length) throw new LinkImportError('unreadable');

  if (places.every((p) => COORDINATES.test(p)))
    return places.map(coordinatePlace);

  // Named places: Google writes each one's coordinates into `data=`, in order.
  const pairs = [...pathname.matchAll(DATA_PLACE)].map(
    ([, lon, lat]): LonLat => [Number(lon), Number(lat)],
  );
  if (pairs.length !== places.length) throw new LinkImportError('unreadable');
  return pairs.map(checked);
}

const COORDINATES = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/;
/** `!2m2!1d<lon>!2d<lat>` — the location of one place in the `data=` blob. */
const DATA_PLACE = /!2m2!1d(-?\d+(?:\.\d+)?)!2d(-?\d+(?:\.\d+)?)/g;

/** `lat,lng` as Google writes it, as `[lon, lat]`. */
function coordinatePlace(text: string): LonLat {
  const match = COORDINATES.exec(text.trim());
  if (!match) throw new LinkImportError('unreadable');
  return checked([Number(match[2]), Number(match[1])]);
}

function checked([lon, lat]: LonLat): LonLat {
  if (
    !longitudeSchema.safeParse(lon).success ||
    !latitudeSchema.safeParse(lat).success
  ) {
    throw new LinkImportError('unreadable');
  }
  return [lon, lat];
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment.replace(/\+/g, ' ')).trim();
  } catch {
    throw new LinkImportError('unreadable');
  }
}

function parseUrl(text: string): URL | null {
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}
