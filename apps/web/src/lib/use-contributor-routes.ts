import { useInfiniteQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';
import { contributorRoutesRequest, nextPageOffset } from './contributor-routes';
import { routesCollection, upsertRoutes } from './routes-collection';

/**
 * A contributor's uploads, newest first, a page at a time. Each page is merged
 * into the routes collection too, so a route opened from the list shows at once.
 */
export function useContributorRoutes(contributorId: string) {
  return useInfiniteQuery({
    queryKey: contributorRoutesRequest(contributorId, 0).queryKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { query } = contributorRoutesRequest(contributorId, pageParam);
      const response = await api.routes.list({ query });
      if (response.status !== 200) throw new ApiError(response.status);
      upsertRoutes(routesCollection, response.body.data);
      return response.body;
    },
    getNextPageParam: (lastPage) => nextPageOffset(lastPage.meta),
  });
}
