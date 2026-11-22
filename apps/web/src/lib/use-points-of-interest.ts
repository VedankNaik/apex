import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api';

/**
 * A route's Points of interest. The first fetch for a route can take most of
 * a minute (the API asks OpenStreetMap), so a failure is left for the rider to
 * retry rather than retried behind their back.
 */
export function usePointsOfInterest(routeId: string) {
  return useQuery({
    queryKey: ['routes', routeId, 'points-of-interest'],
    queryFn: async () => {
      const response = await api.pointsOfInterest.list({ params: { id: routeId } });
      if (response.status !== 200) throw new ApiError(response.status);
      return response.body.data;
    },
    retry: false,
    staleTime: Infinity,
  });
}
