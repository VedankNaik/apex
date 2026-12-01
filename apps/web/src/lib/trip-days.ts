import {
  isInForecastRange,
  type ForecastRange,
  type TripDaysBody,
  type TripEntry,
  type TripRoute,
} from '@apex/contracts';

/**
 * A Trip's days as the Trip page edits them: each day's entries, in order.
 * Every `day` taken below is an index into it, so the Trip's day 1 is `0`.
 */
export type TripDays = TripEntry[][];

export interface DayTotals {
  /** To one decimal place, like each route's own distance. */
  distanceKm: number;
  elevationGainM: number;
  /** Routes on the day that their contributors deleted, left out of the totals. */
  removedCount: number;
}

/** How long and how hilly a day is: its routes added up. */
export function dayTotals(day: TripEntry[]): DayTotals {
  let distanceKm = 0;
  let elevationGainM = 0;
  let removedCount = 0;
  for (const { route } of day) {
    if (!route) {
      removedCount += 1;
      continue;
    }
    distanceKm += route.distanceKm;
    elevationGainM += route.elevationGainM;
  }
  return { distanceKm: Math.round(distanceKm * 10) / 10, elevationGainM, removedCount };
}

/** The route added at the end of the last day, or as day 1 of an empty Trip. */
export function addRoute(days: TripDays, route: TripRoute): TripDays {
  const added: TripEntry = { routeId: route.id, route };
  if (days.length === 0) return [[added]];
  return [...days.slice(0, -1), [...days[days.length - 1], added]];
}

/** Starts a new day at entry `index` of `day`: it and the entries after it move to the new day. */
export function splitDayBefore(days: TripDays, day: number, index: number): TripDays {
  if (index <= 0 || index >= days[day].length) return days;
  return [
    ...days.slice(0, day),
    days[day].slice(0, index),
    days[day].slice(index),
    ...days.slice(day + 1),
  ];
}

/** Joins `day` onto the end of the day before it. */
export function joinWithPreviousDay(days: TripDays, day: number): TripDays {
  if (day <= 0) return days;
  return [...days.slice(0, day - 1), [...days[day - 1], ...days[day]], ...days.slice(day + 1)];
}

/** Moves an entry one place up (`-1`) or down (`1`) within its day; at the edge it stays. */
export function moveEntry(days: TripDays, day: number, index: number, by: -1 | 1): TripDays {
  const target = index + by;
  if (target < 0 || target >= days[day].length) return days;
  const moved = [...days[day]];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return days.map((entries, i) => (i === day ? moved : entries));
}

/** Swaps a day with the one before (`-1`) or after (`1`) it; at either end it stays. */
export function moveDay(days: TripDays, day: number, by: -1 | 1): TripDays {
  const target = day + by;
  if (target < 0 || target >= days.length) return days;
  const moved = [...days];
  [moved[day], moved[target]] = [moved[target], moved[day]];
  return moved;
}

/** Takes an entry out. A day left with no routes goes too, and the days after it move up. */
export function removeEntry(days: TripDays, day: number, index: number): TripDays {
  return days
    .map((entries, i) => (i === day ? entries.filter((_, j) => j !== index) : entries))
    .filter((entries) => entries.length > 0);
}

/** The body that saves these days. A removed route goes by id, so it keeps its place. */
export function toDaysBody(days: TripDays): TripDaysBody {
  return { days: days.map((entries) => entries.map((entry) => entry.routeId)) };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The date `day` falls on, both `YYYY-MM-DD`: the start date, plus a day for
 * each day before it. Counted in UTC, so no clock change skips or repeats one.
 */
export function dayDate(startDate: string, day: number): string {
  return new Date(Date.parse(startDate) + day * DAY_MS).toISOString().slice(0, 10);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A `YYYY-MM-DD` day as its heading shows it: "Sat 5 Dec". */
export function formatDayDate(date: string): string {
  const day = new Date(Date.parse(date));
  return `${WEEKDAYS[day.getUTCDay()]} ${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}`;
}

/**
 * Whether a dated day can show weather: `past` once it is before the rider's
 * own `today`, `forecast` within the range, `too-far` while it is beyond what
 * can be forecast. The range counts in UTC, so in India it still holds
 * yesterday for the first hours after midnight; that day has passed all the same.
 */
export function dayForecast(
  date: string,
  range: ForecastRange,
  today: string,
): 'forecast' | 'past' | 'too-far' {
  if (date < today) return 'past';
  if (isInForecastRange(date, range)) return 'forecast';
  return date < range.first ? 'past' : 'too-far';
}
