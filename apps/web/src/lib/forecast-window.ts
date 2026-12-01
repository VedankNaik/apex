import { forecastRange, type ForecastRange } from '@apex/contracts';
import { localToday } from './rides';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** The days weather can be shown for, as of one moment. */
export interface ForecastWindow {
  /** The rider's own today, `YYYY-MM-DD`. */
  today: string;
  /** The days the API can forecast, counted in UTC. */
  range: ForecastRange;
}

export function forecastWindow(now: Date = new Date()): ForecastWindow {
  return { today: localToday(now), range: forecastRange(now) };
}

/**
 * When `forecastWindow` next changes: the rider's own midnight, which moves
 * their today, or UTC midnight, which moves the range, whichever comes first.
 * `utcOffsetMinutes` is how far the rider's clock is ahead of UTC.
 */
export function nextDayChange(
  now: Date,
  utcOffsetMinutes: number = -now.getTimezoneOffset(),
): Date {
  const time = now.getTime();
  const offset = utcOffsetMinutes * MINUTE_MS;
  const nextUtcMidnight = (Math.floor(time / DAY_MS) + 1) * DAY_MS;
  const nextLocalMidnight = (Math.floor((time + offset) / DAY_MS) + 1) * DAY_MS - offset;
  return new Date(Math.min(nextUtcMidnight, nextLocalMidnight));
}
