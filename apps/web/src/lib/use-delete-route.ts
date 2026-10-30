import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { Route } from '@apex/contracts';
import { api } from './api';
import { contributorRoutesKey } from './contributor-routes';
import { deleteRouteErrorMessage } from './delete-route';
import { routesCollection } from './routes-store';

/**
 * Deletes a route its contributor uploaded. On success the route leaves the
 * routes collection and the contributor's profile list, and the contributor
 * lands on their profile.
 *
 * A failed delete rejects with a message fit to show the contributor as is.
 */
export function useDeleteRoute(route: Pick<Route, 'id' | 'contributor'>) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async () => {
      let response;
      try {
        response = await api.routes.delete({ params: { id: route.id } });
      } catch {
        throw new Error(deleteRouteErrorMessage(null));
      }
      // Already deleted (another tab, or a retry) is still what was asked for.
      if (response.status !== 200 && response.status !== 404) {
        throw new Error(deleteRouteErrorMessage(response.status));
      }
    },
    onSuccess: async () => {
      // Off the detail page first: dropping its query while it's mounted
      // would refetch it and flash "Route not found".
      await navigate({ to: '/profile' });
      if (routesCollection.has(route.id)) routesCollection.delete(route.id);
      queryClient.removeQueries({ queryKey: ['routes', route.id] });
      await queryClient.invalidateQueries({ queryKey: contributorRoutesKey(route.contributor.id) });
    },
  });
}
