import { useQuery } from '@tanstack/react-query';
import type { RouteWeather } from '@apex/contracts';
import { api } from './api';

/** A failed forecast, with the message to show the rider. */
export class WeatherError extends Error {}

/**
 * A route's forecast for `date`, or nothing while no date is picked. A
 * failure is the rider's to retry: a provider that just failed rarely
 * recovers within the seconds an automatic retry would wait.
 */
export function useRouteWeather(routeId: string, date: string | null) {
  return useQuery({
    queryKey: ['routes', routeId, 'weather', date],
    enabled: date !== null,
    retry: false,
    queryFn: async (): Promise<RouteWeather> => {
      let response;
      try {
        response = await api.weather.forRoute({ params: { id: routeId }, query: { date: date! } });
      } catch {
        throw new WeatherError(
          'Could not reach the forecast. Check your connection and try again.',
        );
      }
      if (response.status === 200) return response.body.data;
      if (response.status === 400 || response.status === 502) {
        throw new WeatherError(response.body.error.message);
      }
      throw new WeatherError('Could not load the forecast. Try again.');
    },
  });
}
