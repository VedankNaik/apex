import { describe, expect, it } from 'vitest';
import {
  isCurrentReport,
  latestReportLabel,
  reportAge,
  rideReportErrorMessage,
} from '@/lib/ride-reports';

const TODAY = '2026-11-22';

describe('reportAge', () => {
  it('says today for a ride today', () => {
    expect(reportAge('2026-11-22', TODAY)).toBe('today');
  });

  it('says yesterday for a ride the day before', () => {
    expect(reportAge('2026-11-21', TODAY)).toBe('yesterday');
  });

  it('counts the days for a ride this month', () => {
    expect(reportAge('2026-11-19', TODAY)).toBe('3 days ago');
    expect(reportAge('2026-10-23', TODAY)).toBe('30 days ago');
  });

  it('counts whole days across a month end', () => {
    expect(reportAge('2026-10-31', TODAY)).toBe('22 days ago');
  });

  it('counts months for an older ride', () => {
    expect(reportAge('2026-10-22', TODAY)).toBe('1 month ago');
    expect(reportAge('2026-07-15', TODAY)).toBe('4 months ago');
  });

  it('never counts twelve months for a ride just under a year ago', () => {
    expect(reportAge('2025-11-23', TODAY)).toBe('11 months ago');
  });

  it('counts years for a ride a year or more ago', () => {
    expect(reportAge('2025-11-22', TODAY)).toBe('1 year ago');
    expect(reportAge('2023-06-01', TODAY)).toBe('3 years ago');
  });

  it("reads a ride date past the Member's today as today", () => {
    // The API accepts the date some time zone has already reached.
    expect(reportAge('2026-11-23', TODAY)).toBe('today');
  });
});

describe('isCurrentReport', () => {
  it('is current for a ride in the last 30 days', () => {
    expect(isCurrentReport('2026-11-22', TODAY)).toBe(true);
    expect(isCurrentReport('2026-11-01', TODAY)).toBe(true);
    expect(isCurrentReport('2026-10-23', TODAY)).toBe(true);
  });

  it('is not current for a ride 31 days ago or more', () => {
    expect(isCurrentReport('2026-10-22', TODAY)).toBe(false);
    expect(isCurrentReport('2025-11-22', TODAY)).toBe(false);
  });
});

describe('latestReportLabel', () => {
  it('labels a current latest report with its age', () => {
    expect(latestReportLabel('2026-11-19', TODAY)).toBe('Latest report: 3 days ago');
    expect(latestReportLabel('2026-11-22', TODAY)).toBe('Latest report: today');
  });

  it('shows nothing when the latest report is not current', () => {
    expect(latestReportLabel('2026-10-01', TODAY)).toBeNull();
  });

  it('shows nothing for a route without reports', () => {
    expect(latestReportLabel(null, TODAY)).toBeNull();
  });

  it('shows nothing for a route stored on this device before reports existed', () => {
    expect(latestReportLabel(undefined, TODAY)).toBeNull();
  });
});

describe('rideReportErrorMessage', () => {
  it('asks for shorter text when the API rejects the report', () => {
    expect(rideReportErrorMessage(400)).toBe(
      'Write what the road was like, in 500 characters or fewer.',
    );
  });

  it('asks the Member to sign in again when the session ran out', () => {
    expect(rideReportErrorMessage(401)).toBe('You were signed out. Sign in again, then try again.');
  });

  it('says the ride or route is gone on a 404', () => {
    expect(rideReportErrorMessage(404)).toBe('This ride or its route no longer exists.');
  });

  it("blames the connection when the request didn't reach Apex", () => {
    expect(rideReportErrorMessage(null)).toBe(
      "Couldn't reach Apex. Check your connection and try again.",
    );
  });

  it('asks for a retry when the API fails', () => {
    expect(rideReportErrorMessage(500)).toBe(
      "Something went wrong on our side and your ride report wasn't saved. Try again in a moment.",
    );
  });
});
