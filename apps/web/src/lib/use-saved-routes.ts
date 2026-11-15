import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from '@apex/contracts';
import { api, ApiError } from './api';
import { savedRoutesKey, withSavedRoute } from './saved-routes';
import { upsertRoutes } from './routes-collection';
import { routesCollection } from './routes-store';
import { useAuth } from './use-auth';

/** The signed-in Member's saved routes, most recently saved first. Idle for an anonymous rider. */
export function useSavedRoutes() {
  const { user } = useAuth();
  return useQuery({
    queryKey: savedRoutesKey,
    enabled: user !== null,
    queryFn: async () => {
      const response = await api.savedRoutes.list();
      if (response.status !== 200) throw new ApiError(response.status);
      void upsertRoutes(routesCollection, response.body.data);
      return response.body.data;
    },
  });
}

/** Saves or un-saves one route, keeping the cached list in step. */
export function useToggleSaved(route: Route) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (save: boolean) => {
      const response = save
        ? await api.savedRoutes.save({ params: { id: route.id } })
        : await api.savedRoutes.unsave({ params: { id: route.id } });
      if (response.status !== 200) throw new ApiError(response.status);
      return save;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<Route[]>(savedRoutesKey, (list) =>
        saved ? withSavedRoute(list ?? [], route) : (list ?? []).filter((r) => r.id !== route.id),
      );
    },
  });
}
