import { describe, expect, it } from 'vitest';
import { gpxFileName } from '@/lib/download-gpx';

describe('GPX file name', () => {
  it("is the route's name in lowercase, words joined by hyphens", () => {
    expect(gpxFileName('Chorla Ghat via Jamboti')).toBe('chorla-ghat-via-jamboti.gpx');
  });

  it('drops punctuation', () => {
    expect(gpxFileName('Mumbai → Goa (NH66), day 1!')).toBe('mumbai-goa-nh66-day-1.gpx');
  });

  it('keeps letters outside the Latin alphabet', () => {
    expect(gpxFileName('खंबाटकी घाट')).toBe('खंबाटकी-घाट.gpx');
  });

  it('falls back to a generic name when nothing is left', () => {
    expect(gpxFileName('!!!')).toBe('route.gpx');
  });
});
