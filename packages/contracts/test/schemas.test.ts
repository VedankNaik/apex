import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dataEnvelope,
  errorBodySchema,
  lineStringSchema,
  paginatedEnvelope,
  planRouteBodySchema,
  isFutureRideDate,
  reviewInputSchema,
  rideInputSchema,
  rideReportInputSchema,
  routeSchema,
  tagCategorySchema,
  uploadRouteMetadataSchema,
  userSchema,
} from '@/schemas';
import { z } from 'zod';

const validGeometry = {
  type: 'LineString' as const,
  coordinates: [
    [73.8567, 18.5204],
    [73.9, 18.6],
  ],
};

const validRoute = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  name: 'Tamhini Ghat',
  description: 'Waterfalls the whole way down in post-monsoon.',
  geometry: validGeometry,
  distanceKm: 62.4,
  elevationGainM: 810,
  elevationsM: [560, 612.5],
  gpxUrl: 'https://storage.example.com/gpx/tamhini.gpx',
  tags: [
    {
      id: '3f2504e0-4f89-41d3-9a0c-0305e82c3302',
      slug: 'ghat-road',
      label: 'Ghat road',
      categorySlug: 'road-type',
    },
  ],
  contributor: { id: '3f2504e0-4f89-41d3-9a0c-0305e82c3303', name: 'Asha', avatarUrl: null },
  rating: { average: 4.5, count: 2 },
  riddenCount: 3,
  latestReportDate: '2026-11-20',
  createdAt: '2026-08-14T06:30:00.000Z',
};

describe('reviewInputSchema', () => {
  it.each([1, 3, 5])('accepts %i stars', (rating) => {
    expect(reviewInputSchema.parse({ rating })).toEqual({ rating });
  });

  it.each([0, 6, 2.5, -1])('rejects %s stars', (rating) => {
    expect(reviewInputSchema.safeParse({ rating }).success).toBe(false);
  });

  it('trims the text and rejects text over 2000 characters', () => {
    expect(reviewInputSchema.parse({ rating: 4, text: '  Lovely  ' }).text).toBe('Lovely');
    expect(reviewInputSchema.safeParse({ rating: 4, text: 'a'.repeat(2001) }).success).toBe(false);
  });
});

describe('isFutureRideDate', () => {
  // 12:00 UTC on 22 Nov: already 23 Nov east of UTC+12, so 23 Nov has happened somewhere.
  const noonUtc = new Date('2026-11-22T12:00:00Z');

  it('accepts today and earlier', () => {
    expect(isFutureRideDate('2026-11-22', noonUtc)).toBe(false);
    expect(isFutureRideDate('2025-01-01', noonUtc)).toBe(false);
  });

  it('accepts a date some time zone has already reached', () => {
    expect(isFutureRideDate('2026-11-23', noonUtc)).toBe(false);
  });

  it('rejects a date no time zone has reached yet', () => {
    expect(isFutureRideDate('2026-11-24', noonUtc)).toBe(true);
    expect(isFutureRideDate('2026-11-23', new Date('2026-11-22T09:00:00Z'))).toBe(true);
  });
});

describe('rideInputSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-22T06:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('accepts a ride date of today', () => {
    expect(rideInputSchema.parse({ rideDate: '2026-11-22' })).toEqual({ rideDate: '2026-11-22' });
  });

  it('rejects a future ride date with a clear message', () => {
    const result = rideInputSchema.safeParse({ rideDate: '2026-12-01' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("A ride date can't be in the future");
  });

  it.each(['22/11/2026', '2026-11-31', '2026-2-3', '', 20261122])(
    'rejects %j, which is not a calendar date',
    (rideDate) => {
      expect(rideInputSchema.safeParse({ rideDate }).success).toBe(false);
    },
  );
});

describe('rideReportInputSchema', () => {
  it('accepts a report of exactly 500 characters', () => {
    const text = 'a'.repeat(500);
    expect(rideReportInputSchema.parse({ text })).toEqual({ text });
  });

  it('rejects a report of 501 characters with a clear message', () => {
    const result = rideReportInputSchema.safeParse({ text: 'a'.repeat(501) });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('A ride report can be at most 500 characters');
  });

  it('trims the text, so spaces around it do not count', () => {
    expect(rideReportInputSchema.parse({ text: `  ${'a'.repeat(500)}  ` }).text).toHaveLength(500);
  });

  it.each(['', '   '])('rejects blank text %j', (text) => {
    expect(rideReportInputSchema.safeParse({ text }).success).toBe(false);
  });
});

describe('lineStringSchema', () => {
  it('accepts a two-point GeoJSON LineString', () => {
    expect(lineStringSchema.parse(validGeometry)).toEqual(validGeometry);
  });

  it('rejects a LineString with fewer than two points', () => {
    expect(
      lineStringSchema.safeParse({ type: 'LineString', coordinates: [[73.8567, 18.5204]] }).success,
    ).toBe(false);
  });

  it('rejects any geometry type other than LineString', () => {
    expect(
      lineStringSchema.safeParse({ type: 'Point', coordinates: [73.8567, 18.5204] }).success,
    ).toBe(false);
  });

  it('rejects coordinates outside WGS 84 range', () => {
    expect(
      lineStringSchema.safeParse({
        type: 'LineString',
        coordinates: [
          [73.8567, 18.5204],
          [181, 18.6],
        ],
      }).success,
    ).toBe(false);
  });

  it('rejects a position carrying an elevation ordinate', () => {
    // Route geometry is stored as 2D — see packages/db geometry column.
    expect(
      lineStringSchema.safeParse({
        type: 'LineString',
        coordinates: [
          [73.8567, 18.5204, 560],
          [73.9, 18.6, 610],
        ],
      }).success,
    ).toBe(false);
  });
});

describe('routeSchema', () => {
  it('accepts a fully populated route', () => {
    expect(routeSchema.parse(validRoute)).toEqual(validRoute);
  });

  it('allows a null description, elevations and avatar', () => {
    const result = routeSchema.safeParse({
      ...validRoute,
      description: null,
      elevationsM: null,
      contributor: { ...validRoute.contributor, avatarUrl: null },
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-integer elevation gain', () => {
    expect(routeSchema.safeParse({ ...validRoute, elevationGainM: 810.5 }).success).toBe(false);
  });

  it('accepts a route with no Ride reports', () => {
    expect(routeSchema.safeParse({ ...validRoute, latestReportDate: null }).success).toBe(true);
  });

  it('rejects a latest report date that is not a calendar date', () => {
    expect(routeSchema.safeParse({ ...validRoute, latestReportDate: '2026-11-31' }).success).toBe(
      false,
    );
  });

  it('rejects a negative ridden count', () => {
    expect(routeSchema.safeParse({ ...validRoute, riddenCount: -1 }).success).toBe(false);
  });

  it('rejects a route without geometry', () => {
    expect(routeSchema.safeParse({ ...validRoute, geometry: undefined }).success).toBe(false);
  });
});

describe('uploadRouteMetadataSchema', () => {
  it('accepts a name with optional description and tags', () => {
    expect(uploadRouteMetadataSchema.parse({ name: 'Tamhini Ghat' })).toMatchObject({
      name: 'Tamhini Ghat',
      tags: [],
    });
  });

  it('normalises a single tag into an array', () => {
    expect(
      uploadRouteMetadataSchema.parse({ name: 'Tamhini', tags: 'road-type/ghat-road' }),
    ).toMatchObject({
      tags: ['road-type/ghat-road'],
    });
  });

  it('rejects a bare value slug, since `moderate` names a value in several categories', () => {
    expect(
      uploadRouteMetadataSchema.safeParse({ name: 'Tamhini', tags: ['moderate'] }).success,
    ).toBe(false);
  });

  it('rejects a blank name', () => {
    expect(uploadRouteMetadataSchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('trims surrounding whitespace from the name', () => {
    expect(uploadRouteMetadataSchema.parse({ name: '  Tamhini Ghat  ' }).name).toBe('Tamhini Ghat');
  });
});

describe('tagCategorySchema', () => {
  it('accepts a category with its values', () => {
    const category = {
      id: '3f2504e0-4f89-41d3-9a0c-0305e82c3304',
      name: 'Road type',
      slug: 'road-type',
      values: [
        { id: '3f2504e0-4f89-41d3-9a0c-0305e82c3305', label: 'Ghat road', slug: 'ghat-road' },
      ],
    };
    expect(tagCategorySchema.parse(category)).toEqual(category);
  });
});

describe('userSchema', () => {
  it('accepts the current-user profile', () => {
    const user = {
      id: '3f2504e0-4f89-41d3-9a0c-0305e82c3306',
      name: 'Asha',
      email: 'asha@example.com',
      avatarUrl: 'https://lh3.example.com/a/asha',
    };
    expect(userSchema.parse(user)).toEqual(user);
  });

  it('rejects a malformed email', () => {
    expect(
      userSchema.safeParse({
        id: '3f2504e0-4f89-41d3-9a0c-0305e82c3306',
        name: 'Asha',
        email: 'not-an-email',
        avatarUrl: null,
      }).success,
    ).toBe(false);
  });
});

describe('response envelopes', () => {
  it('wraps a single resource under `data`', () => {
    const schema = dataEnvelope(z.object({ id: z.string() }));
    expect(schema.parse({ data: { id: 'abc' } })).toEqual({ data: { id: 'abc' } });
    expect(schema.safeParse({ id: 'abc' }).success).toBe(false);
  });

  it('wraps a collection under `data` with pagination `meta`', () => {
    const schema = paginatedEnvelope(z.object({ id: z.string() }));
    const payload = { data: [{ id: 'abc' }], meta: { total: 1, limit: 50, offset: 0 } };
    expect(schema.parse(payload)).toEqual(payload);
    expect(schema.safeParse({ data: [{ id: 'abc' }] }).success).toBe(false);
  });

  it('shapes errors as { error: { code, message } }', () => {
    const payload = { error: { code: 'NOT_FOUND', message: 'Route not found' } };
    expect(errorBodySchema.parse(payload)).toEqual(payload);
    expect(errorBodySchema.safeParse({ message: 'Route not found' }).success).toBe(false);
  });
});

describe('planRouteBodySchema', () => {
  const at = (lon: number) => [lon, 18] as [number, number];

  it('accepts two to 25 waypoints', () => {
    expect(planRouteBodySchema.safeParse({ waypoints: [at(73), at(74)] }).success).toBe(true);
    expect(
      planRouteBodySchema.safeParse({
        waypoints: Array.from({ length: 25 }, (_, i) => at(73 + i / 100)),
      }).success,
    ).toBe(true);
  });

  it('rejects one waypoint, 26 waypoints and an out-of-range point', () => {
    expect(planRouteBodySchema.safeParse({ waypoints: [at(73)] }).success).toBe(false);
    expect(
      planRouteBodySchema.safeParse({
        waypoints: Array.from({ length: 26 }, (_, i) => at(73 + i / 100)),
      }).success,
    ).toBe(false);
    expect(planRouteBodySchema.safeParse({ waypoints: [at(73), [73, 91]] }).success).toBe(false);
  });
});
