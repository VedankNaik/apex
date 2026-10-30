import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createIndexedDB, createLiveQueryCollection } from '@tanstack/react-db';
import type { Route, RouteTag } from '@apex/contracts';
import {
  createRoutesCollection,
  openRoutesCollection,
  upsertRoutes,
  visibleRoutesQuery,
} from '@/lib/routes-collection';
import type { RouteFilters } from '@/lib/routes-query';

const GOA = { minLon: 73.6, minLat: 14.9, maxLon: 74.4, maxLat: 15.8 };

const GHAT_ROAD: RouteTag = {
  id: '00000000-0000-4000-8000-0000000000a1',
  label: 'Ghat road',
  slug: 'ghat-road',
  categorySlug: 'road-type',
};

function route(overrides: Partial<Route> & Pick<Route, 'id' | 'name'>): Route {
  return {
    description: null,
    // Panaji to Margao, inside the Goa viewport.
    geometry: {
      type: 'LineString',
      coordinates: [
        [73.83, 15.49],
        [73.96, 15.28],
      ],
    },
    distanceKm: 34.2,
    elevationGainM: 120,
    elevationsM: null,
    gpxUrl: 'https://cdn.example.com/routes/a.gpx',
    tags: [],
    contributor: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Apex', avatarUrl: null },
    createdAt: '2026-10-01T00:00:00.000Z',
    ...overrides,
  };
}

async function visibleNames(
  collection: ReturnType<typeof createRoutesCollection>,
  filters: RouteFilters,
): Promise<string[]> {
  const live = createLiveQueryCollection(visibleRoutesQuery(collection, filters));
  await live.preload();
  return live.toArray.map((r) => r.name);
}

const MODERATE_TRAFFIC: RouteTag = {
  id: '00000000-0000-4000-8000-0000000000a2',
  label: 'Moderate',
  slug: 'moderate',
  categorySlug: 'traffic',
};

const MODERATE_DIFFICULTY: RouteTag = {
  id: '00000000-0000-4000-8000-0000000000a3',
  label: 'Moderate',
  slug: 'moderate',
  categorySlug: 'difficulty',
};

describe('routes collection', () => {
  it('shows only routes carrying every selected tag in its own category', async () => {
    const collection = createRoutesCollection();
    upsertRoutes(collection, [
      route({
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Chorla Ghat',
        tags: [GHAT_ROAD, MODERATE_TRAFFIC],
      }),
      // Same slugs, but `moderate` is a difficulty here, not traffic.
      route({
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Anmod Ghat',
        tags: [GHAT_ROAD, MODERATE_DIFFICULTY],
      }),
      route({ id: '00000000-0000-4000-8000-000000000003', name: 'Coastal NH66', tags: [] }),
    ]);

    const filters = { bbox: GOA, tagRefs: ['road-type/ghat-road', 'traffic/moderate'] };
    expect(await visibleNames(collection, filters)).toEqual(['Chorla Ghat']);
  });

  it('shows fetched routes', async () => {
    const collection = createRoutesCollection();
    upsertRoutes(collection, [
      route({ id: '00000000-0000-4000-8000-000000000001', name: 'Chorla Ghat', tags: [GHAT_ROAD] }),
    ]);

    expect(await visibleNames(collection, { bbox: GOA, tagRefs: [] })).toEqual(['Chorla Ghat']);
  });

  it('shows only routes that cross the viewport', async () => {
    const collection = createRoutesCollection();
    upsertRoutes(collection, [
      route({ id: '00000000-0000-4000-8000-000000000001', name: 'Chorla Ghat' }),
      // Fetched earlier while the map was over Kerala.
      route({
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Munnar Loop',
        geometry: {
          type: 'LineString',
          coordinates: [
            [76.9, 9.9],
            [77.1, 10.1],
          ],
        },
      }),
      // Starts and ends outside Goa but runs through it.
      route({
        id: '00000000-0000-4000-8000-000000000003',
        name: 'Mumbai to Mangalore',
        geometry: {
          type: 'LineString',
          coordinates: [
            [72.88, 19.07],
            [74.86, 12.91],
          ],
        },
      }),
    ]);

    expect(await visibleNames(collection, { bbox: GOA, tagRefs: [] })).toEqual([
      'Chorla Ghat',
      'Mumbai to Mangalore',
    ]);
  });

  it('keeps one copy of a route fetched again, with the latest data', async () => {
    const collection = createRoutesCollection();
    const id = '00000000-0000-4000-8000-000000000001';
    upsertRoutes(collection, [route({ id, name: 'Chorla Ghat' })]);
    upsertRoutes(collection, [route({ id, name: 'Chorla Ghat via Jamboti' })]);

    expect(await visibleNames(collection, { bbox: GOA, tagRefs: [] })).toEqual([
      'Chorla Ghat via Jamboti',
    ]);
  });
});

describe('routes collection stored in IndexedDB', () => {
  it('still has fetched routes after the app is reopened', async () => {
    const idbFactory = new IDBFactory();
    const before = await openRoutesCollection({ idbFactory });
    await upsertRoutes(before, [
      route({ id: '00000000-0000-4000-8000-000000000001', name: 'Chorla Ghat' }),
    ]);

    const after = await openRoutesCollection({ idbFactory });

    expect(await visibleNames(after, { bbox: GOA, tagRefs: [] })).toEqual(['Chorla Ghat']);
  });

  it('forgets routes not fetched for 30 days', async () => {
    const idbFactory = new IDBFactory();
    const fetchedAt = Date.parse('2026-10-01T00:00:00.000Z');
    const before = await openRoutesCollection({ idbFactory, now: fetchedAt });
    await upsertRoutes(
      before,
      [route({ id: '00000000-0000-4000-8000-000000000001', name: 'Chorla Ghat' })],
      fetchedAt,
    );
    await upsertRoutes(
      before,
      [route({ id: '00000000-0000-4000-8000-000000000002', name: 'Anmod Ghat' })],
      Date.parse('2026-10-20T00:00:00.000Z'),
    );

    const after = await openRoutesCollection({
      idbFactory,
      now: Date.parse('2026-11-01T00:00:00.000Z'),
    });

    expect(await visibleNames(after, { bbox: GOA, tagRefs: [] })).toEqual(['Anmod Ghat']);
  });

  it('keeps routes stored before the tag store was added', async () => {
    const idbFactory = new IDBFactory();
    // The database as #14 shipped it: version 1, routes only. Left open, like
    // a tab still running the old app.
    const versionOne = await createIndexedDB({
      name: 'apex',
      version: 1,
      stores: ['routes'],
      idbFactory,
    });
    await upsertRoutes(createRoutesCollection(versionOne), [
      route({ id: '00000000-0000-4000-8000-000000000001', name: 'Chorla Ghat' }),
    ]);

    const upgraded = await openRoutesCollection({ idbFactory });

    expect(await visibleNames(upgraded, { bbox: GOA, tagRefs: [] })).toEqual(['Chorla Ghat']);
  });
});
