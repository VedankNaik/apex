import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { forgetRoute, upsertRoutes } from './routes-collection';
import { routeKey } from './routes-query';
import { routesCollection } from './routes-store';

/** A 400 is a malformed id, which names no route any more than an unknown one. */
const isNotFound = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);

/**
 * One route, for its detail page. A route the map already fetched shows straight
 * from the routes collection while `GET /routes/:id` refreshes it; a route the
 * API no longer has is dropped from the collection too.
 */
export function useRoute(id: string) {
  const query = useQuery({
    queryKey: routeKey(id),
    queryFn: async () => {
      const response = await api.routes.get({ params: { id } });
      if (response.status !== 200) {
        if (response.status === 404) forgetRoute(routesCollection, id);
        throw new ApiError(response.status);
      }
      void upsertRoutes(routesCollection, [response.body.data]);
      return response.body.data;
    },
    initialData: () => routesCollection.get(id),
    // Cached data is shown, but counts as stale so it's refetched at once.
    initialDataUpdatedAt: 0,
    // Retrying a 4xx gets the same answer, just later.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status < 500) && failureCount < 3,
  });

  return { ...query, notFound: isNotFound(query.error) };
}
