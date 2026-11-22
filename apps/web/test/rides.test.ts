import { describe, expect, it } from 'vitest';
import {
  formatRideDate,
  localToday,
  riddenLabel,
  rideDateError,
  rideErrorMessage,
} from '@/lib/rides';

describe('riddenLabel', () => {
  it('counts the Rides', () => {
    expect(riddenLabel(12)).toBe('Ridden 12 times');
  });

  it('says once for a single Ride', () => {
    expect(riddenLabel(1)).toBe('Ridden once');
  });

  it('says so when nobody has ridden it yet', () => {
    expect(riddenLabel(0)).toBe('Not ridden yet');
  });

  it('treats a route stored before ridden counts existed as not ridden', () => {
    expect(riddenLabel(undefined)).toBe('Not ridden yet');
  });
});

describe('localToday', () => {
  it("is the Member's own calendar day, not UTC's", () => {
    // 23:30 local on 22 Nov, whatever the time zone the tests run in.
    expect(localToday(new Date(2026, 10, 22, 23, 30))).toBe('2026-11-22');
  });

  it('pads the month and day', () => {
    expect(localToday(new Date(2026, 0, 5, 9))).toBe('2026-01-05');
  });
});

describe('formatRideDate', () => {
  it('shows the day as written, never shifted by the time zone', () => {
    expect(formatRideDate('2026-11-02')).toBe('2 Nov 2026');
  });
});

describe('rideDateError', () => {
  it('accepts today and earlier', () => {
    expect(rideDateError('2026-11-22', '2026-11-22')).toBeNull();
    expect(rideDateError('2026-01-01', '2026-11-22')).toBeNull();
  });

  it('asks for a date when none is picked', () => {
    expect(rideDateError('', '2026-11-22')).toBe('Pick the day you rode it.');
  });

  it('rejects a date after today', () => {
    expect(rideDateError('2026-11-23', '2026-11-22')).toBe("A ride date can't be in the future.");
  });
});

describe('rideErrorMessage', () => {
  it('asks for a past date when the API rejects the date', () => {
    expect(rideErrorMessage(400)).toBe("Pick the day you rode it. It can't be in the future.");
  });

  it('asks the Member to sign in again when the session ran out', () => {
    expect(rideErrorMessage(401)).toBe('You were signed out. Sign in again, then try again.');
  });

  it('says the route or Ride is gone on a 404', () => {
    expect(rideErrorMessage(404)).toBe('This route or ride no longer exists.');
  });

  it('asks for a discard when the Ride was already logged as another', () => {
    expect(rideErrorMessage(409)).toBe(
      'This ride clashes with one already logged. Discard it and log it again.',
    );
  });

  it("blames the connection when the request didn't reach Apex", () => {
    expect(rideErrorMessage(null)).toBe(
      "Couldn't reach Apex. Check your connection and try again.",
    );
  });

  it('asks for a retry when the API fails', () => {
    expect(rideErrorMessage(500)).toBe(
      "Something went wrong on our side and your ride log wasn't updated. Try again in a moment.",
    );
  });
});
