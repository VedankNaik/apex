import { describe, expect, it } from 'vitest';
import { haversineKm } from '@/schemas';

describe('haversineKm', () => {
  it('measures one degree of latitude as 111.19 km', () => {
    expect(haversineKm([77.6, 12.9], [77.6, 13.9])).toBeCloseTo(111.19, 2);
  });

  it('ignores an elevation ordinate', () => {
    expect(haversineKm([77.6, 12.9, 900], [77.6, 13.9, 0])).toBeCloseTo(111.19, 2);
  });

  it('is zero between a point and itself', () => {
    expect(haversineKm([77.6, 12.9], [77.6, 12.9])).toBe(0);
  });
});
