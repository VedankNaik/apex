import { describe, expect, it } from 'vitest';
import type { TripEntry, TripRoute } from '@apex/contracts';
import {
  addRoute,
  dayDate,
  dayForecast,
  dayTotals,
  formatDayDate,
  joinWithPreviousDay,
  moveDay,
  moveEntry,
  removeEntry,
  splitDayBefore,
  toDaysBody,
} from '@/lib/trip-days';

function route(id: string, distanceKm: number, elevationGainM: number): TripRoute {
  return {
    id,
    name: id,
    distanceKm,
    elevationGainM,
    geometry: {
      type: 'LineString',
      coordinates: [
        [73, 18],
        [73.1, 18.1],
      ],
    },
    gpxUrl: `https://storage.test/gpx/${id}.gpx`,
    tags: [],
  };
}

const entry = (r: TripRoute): TripEntry => ({ routeId: r.id, route: r });
const removed = (routeId: string): TripEntry => ({ routeId, route: null });

const TAMHINI = route('tamhini', 62.4, 540);
const VARANDHA = route('varandha', 48.1, 820);
const AMBOLI = route('amboli', 35.5, 690);

/** Each day's route ids, the shape a save sends. */
const ids = (days: TripEntry[][]) => toDaysBody(days).days;

describe('day totals', () => {
  it("adds up the day's distance and elevation gain", () => {
    expect(dayTotals([entry(TAMHINI), entry(VARANDHA)])).toEqual({
      distanceKm: 110.5,
      elevationGainM: 1360,
      removedCount: 0,
    });
  });

  it('leaves out removed routes and counts them', () => {
    expect(dayTotals([entry(AMBOLI), removed('gone')])).toEqual({
      distanceKm: 35.5,
      elevationGainM: 690,
      removedCount: 1,
    });
  });

  it('keeps the distance to one decimal place however many routes add up', () => {
    const shortHops = [route('a', 0.1, 1), route('b', 0.2, 2)].map(entry);
    expect(dayTotals(shortHops).distanceKm).toBe(0.3);
  });
});

describe('adding a route', () => {
  it('starts day 1 on an empty Trip', () => {
    expect(ids(addRoute([], TAMHINI))).toEqual([['tamhini']]);
  });

  it('goes at the end of the last day', () => {
    expect(ids(addRoute([[entry(TAMHINI)], [entry(VARANDHA)]], AMBOLI))).toEqual([
      ['tamhini'],
      ['varandha', 'amboli'],
    ]);
  });
});

describe('splitting into days', () => {
  it('starts a new day at the chosen route, keeping the rest after it', () => {
    const oneDay = [[entry(TAMHINI), entry(VARANDHA), entry(AMBOLI)]];

    expect(ids(splitDayBefore(oneDay, 0, 1))).toEqual([['tamhini'], ['varandha', 'amboli']]);
  });

  it('joins a day back onto the one before it', () => {
    const twoDays = [[entry(TAMHINI)], [entry(VARANDHA), entry(AMBOLI)]];

    expect(ids(joinWithPreviousDay(twoDays, 1))).toEqual([['tamhini', 'varandha', 'amboli']]);
  });
});

describe('reordering', () => {
  const twoDays = [[entry(TAMHINI), entry(VARANDHA)], [entry(AMBOLI)]];

  it('moves a route up or down within its day', () => {
    expect(ids(moveEntry(twoDays, 0, 1, -1))).toEqual([['varandha', 'tamhini'], ['amboli']]);
    expect(ids(moveEntry(twoDays, 0, 0, 1))).toEqual([['varandha', 'tamhini'], ['amboli']]);
  });

  it('leaves a route at the edge of its day where it is', () => {
    expect(ids(moveEntry(twoDays, 0, 0, -1))).toEqual([['tamhini', 'varandha'], ['amboli']]);
  });

  it('swaps a day with the one before or after it', () => {
    expect(ids(moveDay(twoDays, 1, -1))).toEqual([['amboli'], ['tamhini', 'varandha']]);
    expect(ids(moveDay(twoDays, 1, 1))).toEqual([['tamhini', 'varandha'], ['amboli']]);
  });
});

describe('removing a route', () => {
  it('takes it out of its day', () => {
    const days = [[entry(TAMHINI), removed('gone')], [entry(AMBOLI)]];

    expect(ids(removeEntry(days, 0, 1))).toEqual([['tamhini'], ['amboli']]);
  });

  it('drops a day once it has no routes left, so the days after it move up', () => {
    const days = [[entry(TAMHINI)], [entry(VARANDHA)], [entry(AMBOLI)]];

    expect(ids(removeEntry(days, 1, 0))).toEqual([['tamhini'], ['amboli']]);
  });
});

describe('saving', () => {
  it('sends a removed route by id, so it stays in its day until taken out', () => {
    expect(toDaysBody([[entry(TAMHINI), removed('gone')]])).toEqual({
      days: [['tamhini', 'gone']],
    });
  });
});

describe('day dates', () => {
  it('puts day 1 on the start date and each day after it one day later', () => {
    expect([0, 1, 2].map((day) => dayDate('2026-12-05', day))).toEqual([
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ]);
  });

  it('runs on into the next month and the next year', () => {
    expect(dayDate('2026-11-30', 1)).toBe('2026-12-01');
    expect(dayDate('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('counts the leap day', () => {
    expect(dayDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(dayDate('2028-02-28', 2)).toBe('2028-03-01');
  });

  it('shows a date as its weekday, day and month', () => {
    expect(formatDayDate('2026-12-05')).toBe('Sat 5 Dec');
    expect(formatDayDate('2027-01-02')).toBe('Sat 2 Jan');
  });
});

describe("a day's forecast", () => {
  const range = { first: '2026-12-01', last: '2026-12-16' };
  const today = '2026-12-01';

  it('is shown from the first to the last day of the forecast range', () => {
    expect(dayForecast('2026-12-01', range, today)).toBe('forecast');
    expect(dayForecast('2026-12-16', range, today)).toBe('forecast');
  });

  it('is not out yet for a day after the range', () => {
    expect(dayForecast('2026-12-17', range, today)).toBe('too-far');
  });

  it('is gone for a day already past', () => {
    expect(dayForecast('2026-11-30', range, today)).toBe('past');
  });

  it("goes by the rider's own today: just after midnight in India, yesterday has passed though UTC is still on it", () => {
    // 00:30 on 2 December in India is 19:00 on 1 December in UTC.
    expect(dayForecast('2026-12-01', range, '2026-12-02')).toBe('past');
    expect(dayForecast('2026-12-02', range, '2026-12-02')).toBe('forecast');
  });
});
