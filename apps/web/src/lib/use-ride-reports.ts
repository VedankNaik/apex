import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Ride } from '@apex/contracts';
import { api, ApiError } from './api';
import { rideReportErrorMessage, rideReportsKey } from './ride-reports';
import { ridesKey } from './rides';
import { upsertRoutes } from './routes-collection';
import { routeKey } from './routes-query';
import { routesCollection } from './routes-store';

/** A route's Ride reports, newest ride date first. Readable without signing in. */
export function useRideReports(routeId: string) {
  return useQuery({
    queryKey: rideReportsKey(routeId),
    queryFn: async () => {
      const response = await api.rideReports.list({ params: { id: routeId } });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
  });
}

/**
 * Writes or edits the report on one of the Member's Rides. Rejects with a
 * message fit to show as is.
 */
export function useSaveRideReport() {
  const refresh = useRefreshAfterWrite();

  return useMutation({
    mutationFn: async ({ ride, text }: { ride: Pick<Ride, 'id'>; text: string }) => {
      let response;
      try {
        response = await api.rideReports.save({ params: { id: ride.id }, body: { text } });
      } catch {
        throw new Error(rideReportErrorMessage(null));
      }
      if (response.status !== 200) throw new Error(rideReportErrorMessage(response.status));
      return response.body.data;
    },
    onSuccess: refresh,
  });
}

/** Deletes the report on one of the Member's Rides. Rejects with a message fit to show as is. */
export function useDeleteRideReport() {
  const refresh = useRefreshAfterWrite();

  return useMutation({
    mutationFn: async (ride: Pick<Ride, 'id'>) => {
      let response;
      try {
        response = await api.rideReports.delete({ params: { id: ride.id } });
      } catch {
        throw new Error(rideReportErrorMessage(null));
      }
      if (response.status !== 200) throw new Error(rideReportErrorMessage(response.status));
      return response.body.data;
    },
    onSuccess: refresh,
  });
}

/**
 * The Ride comes back with its route's new latest report date, which the
 * detail page and the map's card pick up at once; the route's reports and the
 * ride log are fetched again.
 */
function useRefreshAfterWrite() {
  const queryClient = useQueryClient();
  return (ride: Ride) => {
    queryClient.setQueryData(routeKey(ride.route.id), ride.route);
    void upsertRoutes(routesCollection, [ride.route]);
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: rideReportsKey(ride.route.id) }),
      queryClient.invalidateQueries({ queryKey: ridesKey }),
    ]);
  };
}
