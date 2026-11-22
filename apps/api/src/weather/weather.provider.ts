import type { LonLat } from '@api/routing/providers';

/** The weather at one point over one day. */
export interface DailyForecast {
  minTempC: number;
  maxTempC: number;
  /** Highest chance of rain in any hour of the day. */
  rainChancePercent: number;
  rainMm: number;
  maxWindKmh: number;
}

/**
 * Forecasts the weather. An abstract class so it doubles as the Nest injection
 * token; tests swap in a fake with `overrideProvider` (ADR-0011, ADR-0012).
 */
export abstract class WeatherProvider {
  /**
   * The forecast at each point, in order, for `date` (`YYYY-MM-DD`, the
   * point's local date). `date` must fall within `FORECAST_DAYS` of today.
   * Throws `ProviderError` if any point has no forecast: weather is never made
   * up.
   */
  abstract forecast(points: LonLat[], date: string): Promise<DailyForecast[]>;
}
