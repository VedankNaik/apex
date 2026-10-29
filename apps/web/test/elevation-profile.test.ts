import { describe, expect, it } from 'vitest';
import type { LineString } from '@apex/contracts';
import { elevationProfile } from '@/lib/elevation-profile';

/** Due north along 73°E, 0.1° apart — 11.12 km per leg on a 6371 km sphere. */
const NORTHBOUND: LineString = {
  type: 'LineString',
  coordinates: [
    [73.0, 18.0],
    [73.0, 18.1],
    [73.0, 18.2],
  ],
};

describe('elevationProfile', () => {
  it('pairs each elevation with the distance ridden to that point', () => {
    const profile = elevationProfile(NORTHBOUND, [500, 620, 580]);

    expect(profile?.map((point) => point.elevationM)).toEqual([500, 620, 580]);
    const distances = profile?.map((point) => point.distanceKm) ?? [];
    expect(distances[0]).toBe(0);
    expect(distances[1]).toBeCloseTo(11.12, 2);
    expect(distances[2]).toBeCloseTo(22.24, 2);
  });

  it('has no profile for a route recorded without elevation', () => {
    expect(elevationProfile(NORTHBOUND, null)).toBeNull();
  });

  it('has no profile when the elevations do not line up with the points', () => {
    expect(elevationProfile(NORTHBOUND, [500, 620])).toBeNull();
  });
});
