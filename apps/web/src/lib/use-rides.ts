import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Ride, RideInput, Route } from '@apex/contracts';
import { api, ApiError } from './api';
import { rideReportsKey } from './ride-reports';
import { rideErrorMessage, ridesKey } from './rides';
import { upsertRoutes } from './routes-collection';
import { routeKey } from './routes-query';
import { routesCollection } from './routes-store';
import { useAuth } from './use-auth';

/** The signed-in Member's ride log, newest first. Idle for an anonymous rider. */
export function useMyRides() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ridesKey,
    enabled: user !== null,
    queryFn: async () => {
      const response = await api.rides.list();
      if (response.status !== 200) throw new ApiError(response.status);
      // Each Ride carries its route's current ridden count, which the map's cards show too.
      void upsertRoutes(
        routesCollection,
        response.body.data.map((ride) => ride.route),
      );
      return response.body.data;
    },
  });
}

/**
 * Logs a Ride of `route` on a `YYYY-MM-DD` date, under a client-made `id` so
 * trying again after a dropped connection returns the same Ride. The route
 * comes back with its new ridden count, which the detail page and the map's
 * card pick up at once. Rejects with a message fit to show as is.
 */
export function useLogRide(route: Pick<Route, 'id'>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: RideInput): Promise<Ride> => {
      let response;
      try {
        response = await api.rides.log({ params: { id: route.id }, body: input });
      } catch {
        throw new Error(rideErrorMessage(null));
      }
      if (response.status !== 201) throw new Error(rideErrorMessage(response.status));
      return response.body.data;
    },
    onSuccess: (ride) => {
      queryClient.setQueryData(routeKey(route.id), ride.route);
      void upsertRoutes(routesCollection, [ride.route]);
      return queryClient.invalidateQueries({ queryKey: ridesKey });
    },
  });
}

/** Deletes one of the Member's Rides. Rejects with a message fit to show as is. */
export function useDeleteRide() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ride: Ride) => {
      let response;
      try {
        response = await api.rides.delete({ params: { id: ride.id } });
      } catch {
        throw new Error(rideErrorMessage(null));
      }
      // Already gone (another tab, or a retry) is still what was asked for.
      if (response.status !== 200 && response.status !== 404) {
        throw new Error(rideErrorMessage(response.status));
      }
    },
    onSuccess: (_, ride) => {
      queryClient.setQueryData<Ride[]>(ridesKey, (rides) => rides?.filter((r) => r.id !== ride.id));
      // The refetched route carries its lower count and latest report date back
      // into the routes collection; the Ride's report went with it.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ridesKey }),
        queryClient.invalidateQueries({ queryKey: routeKey(ride.route.id) }),
        queryClient.invalidateQueries({ queryKey: rideReportsKey(ride.route.id) }),
      ]);
    },
  });
}
