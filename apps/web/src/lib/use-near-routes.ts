import { useQuery } from '@tanstack/react-query';
import { MAX_PAGE_SIZE, type NearMeRadiusKm, type Position, type Route } from '@apex/contracts';
import { api, ApiError } from './api';
import { carriesAllTags, upsertRoutes } from './routes-collection';
import { tagQuery } from './routes-query';
import { routesCollection } from './routes-store';

/** Where near me searches from, and how far. */
export interface NearSearch {
  point: Position;
  radiusKm: NearMeRadiusKm;
  /** The typed city searched from; absent when it is the rider's own location. */
  placeName?: string;
}

/** A route near the rider, with how close it passes. */
export type NearRoute = Route & { awayKm: number };

/**
 * Routes passing within the radius of the point and carrying every selected
 * tag, nearest first. Needs a connection; the routes are kept in the routes
 * collection like any others, so the map still has them afterwards.
 */
export function useNearRoutes(search: NearSearch | null, tagRefs: string[]) {
  const tags = tagQuery(tagRefs);

  return useQuery({
    // Keyed by bare slugs, as the API matches them; `select` narrows by category.
    queryKey: ['routes', 'near', search, tags],
    enabled: search !== null,
    select: (routes) => routes.filter((route) => carriesAllTags(route, tagRefs)),
    queryFn: async (): Promise<NearRoute[]> => {
      const { point, radiusKm } = search!;
      const response = await api.routes.list({
        query: {
          near: point.join(','),
          radiusKm,
          ...(tags.length > 0 && { tags }),
          limit: MAX_PAGE_SIZE,
        },
      });
      if (response.status !== 200) throw new ApiError(response.status);
      const near = response.body.data.filter(
        (route): route is NearRoute => route.awayKm !== undefined,
      );
      // Stored without the distance: that belongs to this search, not the route.
      void upsertRoutes(
        routesCollection,
        near.map(({ awayKm: _awayKm, ...route }) => route),
      );
      return near;
    },
  });
}

/** `0.4 km away`, `12 km away`. */
export function awayLabel(awayKm: number): string {
  return `${awayKm < 10 ? awayKm.toFixed(1) : Math.round(awayKm)} km away`;
}
