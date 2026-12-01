import { describe, expect, it } from 'vitest';
import { isAppRoute, type AppRoute, type AppRouter } from '@ts-rest/core';
import { contract, errorBodySchema } from '@/index';

/** Every leaf route in the contract, keyed by its dotted path (e.g. `routes.list`). */
function flattenRoutes(router: AppRouter, prefix = ''): Record<string, AppRoute> {
  const flattened: Record<string, AppRoute> = {};
  for (const [key, value] of Object.entries(router)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (isAppRoute(value as AppRoute | AppRouter)) {
      flattened[name] = value as AppRoute;
    } else {
      Object.assign(flattened, flattenRoutes(value as AppRouter, name));
    }
  }
  return flattened;
}

const routes = flattenRoutes(contract);

describe('v1 contract surface', () => {
  it('covers exactly the v1 endpoints and nothing else', () => {
    const surface = Object.values(routes)
      .map((route) => `${route.method} ${route.path}`)
      .sort();

    expect(surface).toEqual(
      [
        'GET /routes',
        'GET /routes/:id',
        'POST /routes',
        'POST /routes/plan',
        'POST /routes/import-link',
        'DELETE /routes/:id',
        'GET /tags',
        'GET /contributors/:id',
        'GET /routes/:id/reviews',
        'PUT /routes/:id/review',
        'DELETE /routes/:id/review',
        'GET /saved-routes',
        'PUT /saved-routes/:id',
        'DELETE /saved-routes/:id',
        'POST /routes/:id/rides',
        'GET /rides',
        'DELETE /rides/:id',
        'GET /routes/:id/ride-reports',
        'PUT /rides/:id/report',
        'DELETE /rides/:id/report',
        'GET /places',
        'GET /routes/:id/points-of-interest',
        'GET /routes/:id/weather',
        'GET /trips',
        'POST /trips',
        'GET /trips/:id',
        'PATCH /trips/:id',
        'PUT /trips/:id/days',
        'PUT /trips/:id/start-date',
        'DELETE /trips/:id',
        'POST /trips/:id/share',
        'DELETE /trips/:id/share',
        'GET /shared-trips/:token',
        'POST /shared-trips/:token/copy',
        'GET /auth/google',
        'GET /auth/google/callback',
        'GET /auth/me',
        'POST /auth/logout',
      ].sort(),
    );
  });

  it('leaves the /api/v1 prefix to the server and client base URLs', () => {
    for (const route of Object.values(routes)) {
      expect(route.path.startsWith('/api')).toBe(false);
    }
  });

  it('shapes every failure response as the { error: { code, message } } envelope', () => {
    for (const [name, route] of Object.entries(routes)) {
      for (const [status, schema] of Object.entries(route.responses)) {
        if (Number(status) < 400) continue;
        expect(schema, `${name} → ${status}`).toBe(errorBodySchema);
      }
    }
  });
});

describe('routes contract', () => {
  it('uploads via multipart/form-data', () => {
    expect(routes['routes.create']).toMatchObject({
      method: 'POST',
      contentType: 'multipart/form-data',
    });
  });

  it('returns 201 on upload and documents auth, size and validation failures', () => {
    const statuses = Object.keys(routes['routes.create'].responses).map(Number).sort();
    expect(statuses).toEqual([201, 400, 401, 413, 422, 502]);
  });

  it('documents a malformed and an unknown route id on detail', () => {
    const statuses = Object.keys(routes['routes.get'].responses).map(Number).sort();
    expect(statuses).toEqual([200, 400, 404]);
  });

  it('documents owner-only deletion with 400, 401, 403 and 404', () => {
    const statuses = Object.keys(routes['routes.delete'].responses).map(Number).sort();
    expect(statuses).toEqual([200, 400, 401, 403, 404]);
  });

  it('accepts bbox, tags, contributorId, limit and offset on the list endpoint', () => {
    const query = routes['routes.list'].query;
    expect(query).toBeDefined();
    const parsed = (query as { parse: (input: unknown) => unknown }).parse({
      bbox: '73.5,15.2,74.8,16.1',
      tags: ['ghat-road'],
      contributorId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      limit: '10',
      offset: '0',
    });
    expect(parsed).toEqual({
      bbox: { minLon: 73.5, minLat: 15.2, maxLon: 74.8, maxLat: 16.1 },
      tags: ['ghat-road'],
      contributorId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      limit: 10,
      offset: 0,
    });
  });
});

describe('auth contract', () => {
  it('answers OAuth initiation and callback with a redirect and nothing else', () => {
    // The rider's browser is on these URLs — an error envelope would render as
    // raw JSON in the tab, so failures redirect too.
    expect(Object.keys(routes['auth.google'].responses).map(Number)).toEqual([302]);
    expect(Object.keys(routes['auth.googleCallback'].responses).map(Number)).toEqual([302]);
  });

  it('guards the current-user endpoint with a 401', () => {
    expect(Object.keys(routes['auth.me'].responses).map(Number)).toContain(401);
  });
});
