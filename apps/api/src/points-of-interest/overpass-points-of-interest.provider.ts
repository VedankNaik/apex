import { Injectable } from '@nestjs/common';
import type { PointOfInterestKind } from '@apex/contracts';
import { providerUserAgent } from '@api/config/env';
import { ProviderError, type LonLat } from '@api/routing/providers';
import {
  PointsOfInterestProvider,
  type PointOfInterest,
} from './points-of-interest.provider';

interface KindTags {
  key: string;
  values: string[];
}

/**
 * The OpenStreetMap tags each kind is read from. Every kind must have an entry,
 * and their order is the priority: a place tagged both a restaurant and a
 * hotel counts as food.
 */
const KIND_TAGS: Record<PointOfInterestKind, KindTags> = {
  fuel: { key: 'amenity', values: ['fuel'] },
  food: {
    key: 'amenity',
    values: ['restaurant', 'cafe', 'fast_food', 'food_court'],
  },
  stay: {
    key: 'tourism',
    values: ['hotel', 'motel', 'guest_house', 'hostel', 'camp_site'],
  },
  viewpoint: { key: 'tourism', values: ['viewpoint'] },
  mechanic: {
    key: 'shop',
    values: ['motorcycle_repair', 'car_repair', 'tyres'],
  },
};

/**
 * Most line points put in one query. Overpass measures the distance to the
 * straight segments between them, so a thinned line still finds what sits
 * near the road.
 */
const MAX_LINE_POINTS = 200;

/**
 * The public instance took 37–51 s to answer a 50 km line on 2026-11-22, so
 * this call gets longer than other providers. Results are cached per Route.
 */
const OVERPASS_TIMEOUT_MS = 60_000;

interface OverpassElement {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/**
 * OpenStreetMap through the Overpass API (ADR-0012). Set
 * `POINTS_OF_INTEREST_URL` to another instance's interpreter endpoint to move
 * off the public one.
 */
@Injectable()
export class OverpassPointsOfInterestProvider extends PointsOfInterestProvider {
  private readonly url =
    process.env.POINTS_OF_INTEREST_URL ??
    'https://overpass-api.de/api/interpreter';

  async near(line: LonLat[], withinM: number): Promise<PointOfInterest[]> {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'user-agent': providerUserAgent(),
      },
      body: new URLSearchParams({ data: buildQuery(line, withinM) }),
      signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ProviderError(`Points of interest answered ${response.status}`);
    }

    const body = (await response.json()) as {
      elements?: OverpassElement[];
      remark?: string;
    };
    // A query that ran out of time or memory still answers 200, with a remark
    // and whatever it found so far. A partial list must not be cached as the
    // Route's answer.
    if (body.remark) {
      throw new ProviderError(
        `Points of interest stopped early: ${body.remark}`,
      );
    }
    if (!Array.isArray(body.elements)) {
      throw new ProviderError('Points of interest returned no elements');
    }
    return body.elements.flatMap((element) => {
      const point = toPointOfInterest(element);
      return point ? [point] : [];
    });
  }
}

function buildQuery(line: LonLat[], withinM: number): string {
  const around = `around:${Math.round(withinM)},${thin(line)
    .map(([lon, lat]) => `${lat.toFixed(5)},${lon.toFixed(5)}`)
    .join(',')}`;
  const byKey = new Map<string, string[]>();
  for (const { key, values } of Object.values(KIND_TAGS)) {
    byKey.set(key, [...(byKey.get(key) ?? []), ...values]);
  }
  const statements = [...byKey].map(
    ([key, values]) => `nwr(${around})[${key}~"^(${values.join('|')})$"];`,
  );
  return `[out:json][timeout:50];(${statements.join('')});out center tags;`;
}

/** At most `MAX_LINE_POINTS` of `line`, evenly spaced, keeping both ends. */
function thin(line: LonLat[]): LonLat[] {
  if (line.length <= MAX_LINE_POINTS) return line;
  const step = (line.length - 1) / (MAX_LINE_POINTS - 1);
  return Array.from(
    { length: MAX_LINE_POINTS },
    (_, i) => line[Math.round(i * step)],
  );
}

function toPointOfInterest(element: OverpassElement): PointOfInterest | null {
  const tags = element.tags ?? {};
  const kind = (
    Object.entries(KIND_TAGS) as [PointOfInterestKind, KindTags][]
  ).find(([, { key, values }]) => values.includes(tags[key]))?.[0];
  // Ways and relations carry a centre instead of a position of their own.
  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;
  if (!kind || lat === undefined || lon === undefined) return null;
  return {
    kind,
    name: tags['name:en'] ?? tags.name ?? null,
    position: [lon, lat],
  };
}
