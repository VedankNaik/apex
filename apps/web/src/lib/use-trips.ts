import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MAX_TRIP_DAYS,
  MAX_TRIP_ROUTES,
  type Trip,
  type TripRoute,
  type TripSummary,
} from '@apex/contracts';
import { api, ApiError } from './api';
import { addRoute, toDaysBody, type TripDays } from './trip-days';

const tripsKey = ['trips'] as const;
const tripKey = (id: string) => ['trips', id] as const;

/** Why a Trip change didn't save, in words for the Member. */
export function tripErrorMessage(error: unknown): string {
  if (!navigator.onLine) return "You're offline. Changing a trip needs a connection.";
  if (error instanceof ApiError && error.status === 404) return 'This trip no longer exists.';
  if (error instanceof ApiError && error.status === 409) {
    return 'This trip changed on another device. It now shows the latest plan; make your change again.';
  }
  if (error instanceof ApiError && error.status === 400) {
    return `A trip can hold at most ${MAX_TRIP_ROUTES} routes over ${MAX_TRIP_DAYS} days.`;
  }
  if (error instanceof ApiError && error.status === 422) {
    return 'One of these routes was deleted and can’t be added.';
  }
  return 'Could not save the trip. Try again.';
}

/** The signed-in Member's Trips, most recently changed first. */
export function useTrips(enabled = true) {
  return useQuery({
    queryKey: tripsKey,
    enabled,
    queryFn: async (): Promise<TripSummary[]> => {
      const response = await api.trips.list();
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
  });
}

/** One of the Member's Trips, with its days. */
export function useTrip(id: string) {
  return useQuery({
    queryKey: tripKey(id),
    queryFn: async (): Promise<Trip> => {
      const response = await api.trips.get({ params: { id } });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status < 500) && failureCount < 3,
  });
}

/** Keeps the cached Trip and the list in step with a Trip the API just returned. */
function useStoreTrip() {
  const queryClient = useQueryClient();
  return (trip: Trip) => {
    queryClient.setQueryData(tripKey(trip.id), trip);
    void queryClient.invalidateQueries({ queryKey: tripsKey, exact: true });
  };
}

export function useCreateTrip() {
  const storeTrip = useStoreTrip();
  return useMutation({
    mutationFn: async (name: string) => {
      const response = await api.trips.create({ body: { name } });
      if (response.status !== 201) throw new ApiError(response.status);
      return response.body.data;
    },
    onSuccess: storeTrip,
  });
}

export function useRenameTrip(id: string) {
  const storeTrip = useStoreTrip();
  return useMutation({
    mutationFn: async (name: string) => {
      const response = await api.trips.rename({ params: { id }, body: { name } });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
    onSuccess: storeTrip,
  });
}

/**
 * Saves a Trip's days in full, edited from the copy `trip` the page shows. If
 * another device changed the Trip since, the save is refused and the latest
 * copy is fetched, so the Member sees it before changing it again.
 */
export function useSaveTripDays(trip: Pick<Trip, 'id' | 'updatedAt'>) {
  const storeTrip = useStoreTrip();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (days: TripDays) => {
      const response = await api.trips.setDays({
        params: { id: trip.id },
        body: { ...toDaysBody(days), basedOn: trip.updatedAt },
      });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
    onSuccess: storeTrip,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: tripKey(trip.id) });
      }
    },
  });
}

/**
 * Adds a route to the end of a Trip's last day, from the Trip as the API has
 * it now. Should another device save in between, it starts again once from
 * the newer copy.
 */
export function useAddRouteToTrip(route: TripRoute) {
  const storeTrip = useStoreTrip();
  return useMutation({
    mutationFn: async (tripId: string) => {
      for (let attempt = 0; ; attempt++) {
        const current = await api.trips.get({ params: { id: tripId } });
        if (current.status !== 200) throw new ApiError(current.status);
        const response = await api.trips.setDays({
          params: { id: tripId },
          body: {
            ...toDaysBody(addRoute(current.body.data.days, route)),
            basedOn: current.body.data.updatedAt,
          },
        });
        if (response.status === 200) return response.body.data;
        if (response.status !== 409 || attempt > 0) throw new ApiError(response.status);
      }
    },
    onSuccess: storeTrip,
  });
}

export function useDeleteTrip(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await api.trips.delete({ params: { id } });
      if (response.status !== 200) throw new ApiError(response.status);
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: tripKey(id) });
      void queryClient.invalidateQueries({ queryKey: tripsKey, exact: true });
    },
  });
}
