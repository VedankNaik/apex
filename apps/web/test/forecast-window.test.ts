import { describe, expect, it } from 'vitest';
import { nextDayChange } from '@/lib/forecast-window';

/** India's offset from UTC, in minutes: UTC+5:30. */
const INDIA = 330;

describe('the next day change', () => {
  it('is UTC midnight in the small hours in India, when the forecast range moves on', () => {
    // 01:30 on 2 December in India; UTC midnight comes at 05:30.
    expect(nextDayChange(new Date('2026-12-01T20:00:00Z'), INDIA).toISOString()).toBe(
      '2026-12-02T00:00:00.000Z',
    );
  });

  it("is the rider's own midnight later in the day, when their today moves on", () => {
    // 15:30 on 2 December in India; midnight there is 18:30 UTC.
    expect(nextDayChange(new Date('2026-12-02T10:00:00Z'), INDIA).toISOString()).toBe(
      '2026-12-02T18:30:00.000Z',
    );
  });

  it('is the one midnight when the rider is on UTC', () => {
    expect(nextDayChange(new Date('2026-12-02T10:00:00Z'), 0).toISOString()).toBe(
      '2026-12-03T00:00:00.000Z',
    );
  });

  it('is the rider’s midnight west of UTC when it comes first', () => {
    // 10:00 on 2 December in New York (UTC−5); its midnight is 05:00 UTC on the 3rd,
    // after UTC midnight at 00:00 on the 3rd.
    expect(nextDayChange(new Date('2026-12-02T15:00:00Z'), -300).toISOString()).toBe(
      '2026-12-03T00:00:00.000Z',
    );
    // 21:00 on 2 December in New York: its midnight, 05:00 UTC, comes before the next UTC one.
    expect(nextDayChange(new Date('2026-12-03T02:00:00Z'), -300).toISOString()).toBe(
      '2026-12-03T05:00:00.000Z',
    );
  });
});
