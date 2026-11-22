import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { contributorRoutesKey } from './contributor-routes';
import { ridesKey } from './rides';
import { upsertRoutes } from './routes-collection';
import { routesCollection } from './routes-store';
import { uploadErrorMessage, uploadRouteFormData, type UploadRouteValues } from './upload-route';

/**
 * Uploads a route. The new route goes straight into the routes collection, so
 * the map and its detail page show it without waiting on a refetch, and the
 * contributor's profile list and ride log are refreshed to include it.
 *
 * A failed upload rejects with a message fit to show the contributor as is.
 */
export function useUploadRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: UploadRouteValues) => {
      let response;
      try {
        response = await api.routes.create({ body: uploadRouteFormData(values) });
      } catch {
        throw new Error("Couldn't reach Apex. Check your connection and try again.");
      }
      if (response.status !== 201) {
        throw new Error(uploadErrorMessage(response.status, response.body));
      }
      return response.body.data;
    },
    onSuccess: async (route) => {
      void upsertRoutes(routesCollection, [route]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: contributorRoutesKey(route.contributor.id) }),
        // A Recording logs a Ride as it publishes.
        queryClient.invalidateQueries({ queryKey: ridesKey }),
      ]);
    },
  });
}
