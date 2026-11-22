import { Injectable } from '@nestjs/common';
import { providerUserAgent } from '@api/config/env';
import {
  PROVIDER_TIMEOUT_MS,
  ProviderError,
  type LonLat,
} from '@api/routing/providers';
import { WeatherProvider, type DailyForecast } from './weather.provider';

const DAILY_FIELDS = {
  minTempC: 'temperature_2m_min',
  maxTempC: 'temperature_2m_max',
  rainChancePercent: 'precipitation_probability_max',
  rainMm: 'precipitation_sum',
  maxWindKmh: 'wind_speed_10m_max',
} as const satisfies Record<keyof DailyForecast, string>;

interface OpenMeteoLocation {
  daily?: Partial<Record<string, (number | null)[]>>;
}

/**
 * Open-Meteo's forecast API (ADR-0012). All points go in one request. Set
 * `WEATHER_URL` to a self-hosted Open-Meteo's forecast endpoint to move off
 * the free public API.
 */
@Injectable()
export class OpenMeteoWeatherProvider extends WeatherProvider {
  private readonly url = (
    process.env.WEATHER_URL ?? 'https://api.open-meteo.com/v1/forecast'
  ).replace(/\/$/, '');

  async forecast(points: LonLat[], date: string): Promise<DailyForecast[]> {
    const query = new URLSearchParams({
      latitude: points.map(([, lat]) => lat).join(','),
      longitude: points.map(([lon]) => lon).join(','),
      daily: Object.values(DAILY_FIELDS).join(','),
      // Each point's own time zone, so `date` is the local day there.
      timezone: 'auto',
      start_date: date,
      end_date: date,
    });
    const response = await fetch(`${this.url}?${query}`, {
      headers: { 'user-agent': providerUserAgent() },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ProviderError(`Weather answered ${response.status}`);
    }

    // One point comes back as an object, several as an array.
    const body = (await response.json()) as
      OpenMeteoLocation | OpenMeteoLocation[];
    const locations = Array.isArray(body) ? body : [body];
    if (locations.length !== points.length) {
      throw new ProviderError('Weather returned the wrong number of points');
    }
    return locations.map(toForecast);
  }
}

function toForecast({ daily }: OpenMeteoLocation): DailyForecast {
  const forecast = {} as DailyForecast;
  for (const [name, field] of Object.entries(DAILY_FIELDS)) {
    const value = daily?.[field]?.[0];
    if (typeof value !== 'number') {
      throw new ProviderError(`Weather returned no ${field}`);
    }
    forecast[name as keyof DailyForecast] = value;
  }
  return forecast;
}
