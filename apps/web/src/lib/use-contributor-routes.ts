import { useInfiniteQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { contributorRoutesKey, contributorRoutesQuery, nextPageOffset } from './contributor-routes';
import { upsertRoutes } from './routes-collection';
import { routesCollection } from './routes-store';

/**
 * A contributor's uploads, newest first, a page at a time. Each page is merged
 * into the routes collection too, so a route opened from the list shows at once.
 */
export function useContributorRoutes(contributorId: string) {
  return useInfiniteQuery({
    queryKey: contributorRoutesKey(contributorId),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const response = await api.routes.list({
        query: contributorRoutesQuery(contributorId, pageParam),
      });
      if (response.status !== 200) throw new ApiError(response.status);
      void upsertRoutes(routesCollection, response.body.data);
      return response.body;
    },
    getNextPageParam: (lastPage) => nextPageOffset(lastPage.meta),
  });
}
