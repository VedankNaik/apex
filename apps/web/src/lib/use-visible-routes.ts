import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useLiveQuery } from '@tanstack/react-db';
import { MAX_PAGE_SIZE } from '@apex/contracts';
import { api, ApiError } from './api';
import { createRoutesCollection, upsertRoutes, visibleRoutesQuery } from './routes-collection';
import { routesRequest, type RouteFilters } from './routes-query';

/** One per app: what the map has fetched outlives any single viewport. */
const routesCollection = createRoutesCollection();

/**
 * Routes to draw for the current filters. Fetches the viewport from the API and
 * merges the result into the routes collection; what's drawn comes from the
 * collection, so cached routes show while a fetch is in flight or has failed.
 *
 * `filters` is null until the map has reported its first viewport.
 */
export function useVisibleRoutes(filters: RouteFilters | null) {
  const request = filters && routesRequest(filters);

  const fetch = useQuery({
    queryKey: request?.queryKey ?? ['routes'],
    placeholderData: keepPreviousData,
    queryFn: request
      ? async () => {
          const response = await api.routes.list({
            query: { ...request.query, limit: MAX_PAGE_SIZE },
          });
          if (response.status !== 200) throw new ApiError(response.status);
          upsertRoutes(routesCollection, response.body.data);
          return response.body.meta;
        }
      : skipToken,
  });

  const { data } = useLiveQuery(
    (q) => (filters ? visibleRoutesQuery(routesCollection, filters)(q) : undefined),
    [filters],
  );

  return {
    routes: data ?? [],
    isFetching: fetch.isFetching,
    isError: fetch.isError,
  };
}
