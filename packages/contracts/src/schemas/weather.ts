import { z } from 'zod';
import { calendarDateSchema } from './common';
import { positionSchema } from './geometry';

/**
 * Days of forecast available, today included: today through today + 15. Set by
 * the weather provider, Open-Meteo (ADR-0012); a provider with a shorter range
 * changes this number.
 */
export const FORECAST_DAYS = 16;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The first and last day a forecast can be asked for, both `YYYY-MM-DD`. */
export interface ForecastRange {
  first: string;
  last: string;
}

/**
 * Today in UTC through `FORECAST_DAYS - 1` days later. Counted in UTC so the
 * API and every browser agree; in India that ends a day short of the
 * provider's own range, so a date offered is always one it can forecast.
 */
export function forecastRange(now: Date = new Date()): ForecastRange {
  const day = (offset: number) =>
    new Date(now.getTime() + offset * DAY_MS).toISOString().slice(0, 10);
  return { first: day(0), last: day(FORECAST_DAYS - 1) };
}

/** Whether a `YYYY-MM-DD` date can be forecast. */
export function isInForecastRange(date: string, { first, last }: ForecastRange): boolean {
  return date >= first && date <= last;
}

/** What a rider is told when they pick a day outside `forecastRange()`. */
export function forecastRangeMessage({ first, last }: ForecastRange): string {
  return `Forecasts cover the next ${FORECAST_DAYS} days only. Pick a date from ${first} to ${last}.`;
}

/**
 * The months, 1–12, of India's south-west monsoon, June to September — when a
 * Route tagged "Avoid monsoon" gets a warning.
 */
export const MONSOON_MONTHS: readonly number[] = [6, 7, 8, 9];

/** Whether a `YYYY-MM-DD` date falls in a monsoon month. */
export function isMonsoonDate(date: string): boolean {
  return MONSOON_MONTHS.includes(Number(date.slice(5, 7)));
}

/** Query params for `GET /routes/:id/weather`. */
export const routeWeatherQuerySchema = z.object({
  /** The day to forecast; must fall within `forecastRange()`. */
  date: calendarDateSchema,
});

/** The weather at one point over one day. */
export const dailyForecastSchema = z.object({
  minTempC: z.number(),
  maxTempC: z.number(),
  /** Highest chance of rain in any hour of the day. */
  rainChancePercent: z.number(),
  rainMm: z.number(),
  maxWindKmh: z.number(),
});

export type DailyForecast = z.infer<typeof dailyForecastSchema>;

/** Where along a Route a forecast is for. */
export const FORECAST_PLACES = ['start', 'middle', 'end'] as const;

/** A Route's forecast for one day, at its start, middle and end. */
export const routeWeatherSchema = z.object({
  date: calendarDateSchema,
  points: z.array(
    z.object({
      place: z.enum(FORECAST_PLACES),
      position: positionSchema,
      forecast: dailyForecastSchema,
    }),
  ),
});

export type RouteWeather = z.infer<typeof routeWeatherSchema>;
