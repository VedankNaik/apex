import { describe, expect, it } from 'vitest';
import { forecastRange, isMonsoonDate } from '@/schemas';

describe('forecast range', () => {
  it('runs 16 days from today in UTC', () => {
    expect(forecastRange(new Date('2026-11-22T10:00:00Z'))).toEqual({
      first: '2026-11-22',
      last: '2026-12-07',
    });
  });

  it('counts today in UTC even when India is already on the next day', () => {
    // 20:00 UTC is 01:30 the next morning in India.
    expect(forecastRange(new Date('2026-11-22T20:00:00Z'))).toEqual({
      first: '2026-11-22',
      last: '2026-12-07',
    });
  });
});

describe('monsoon dates', () => {
  it.each([
    ['2026-06-01', true],
    ['2026-07-15', true],
    ['2026-09-30', true],
    ['2026-05-31', false],
    ['2026-10-01', false],
    ['2026-01-10', false],
  ])('%s is in the monsoon: %s', (date, monsoon) => {
    expect(isMonsoonDate(date)).toBe(monsoon);
  });
});
