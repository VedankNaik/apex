import { useQuery } from '@tanstack/react-query';
import type { PointOfInterestKind } from '@apex/contracts';
import { api, ApiError } from './api';

/** What each kind is called where a rider toggles it, and in a tapped place's label. */
export const POINT_OF_INTEREST_LABELS: Record<PointOfInterestKind, string> = {
  fuel: 'Fuel',
  food: 'Food',
  stay: 'Stays',
  viewpoint: 'Viewpoints',
  mechanic: 'Mechanics',
};

/** A single place's kind, as its popup names it. */
export const POINT_OF_INTEREST_KIND_NAMES: Record<PointOfInterestKind, string> = {
  fuel: 'Fuel station',
  food: 'Place to eat',
  stay: 'Place to stay',
  viewpoint: 'Viewpoint',
  mechanic: 'Mechanic or puncture repair',
};

/** Each kind's marker colour on the route map. */
export const POINT_OF_INTEREST_COLORS: Record<PointOfInterestKind, string> = {
  fuel: '#dc2626',
  food: '#d97706',
  stay: '#7c3aed',
  viewpoint: '#059669',
  mechanic: '#475569',
};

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
