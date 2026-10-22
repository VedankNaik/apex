import { describe, expect, it } from 'vitest';
import { routesRequest } from '@/lib/routes-query';

const GOA = { minLon: 73.8312, minLat: 15.4867, maxLon: 74.1209, maxLat: 15.7001 };

describe('routesRequest', () => {
  it('sends the viewport as a bbox rounded outward to two decimals', () => {
    expect(routesRequest({ bbox: GOA, tagRefs: [] }).query.bbox).toBe('73.83,15.48,74.13,15.71');
  });

  it('sends selected tags as value slugs, each once', () => {
    const { query } = routesRequest({
      bbox: GOA,
      tagRefs: ['traffic/moderate', 'road-type/ghat-road', 'difficulty/moderate'],
    });
    expect(query.tags).toEqual(['ghat-road', 'moderate']);
  });

  it('leaves tags off when none are selected', () => {
    expect(routesRequest({ bbox: GOA, tagRefs: [] }).query).not.toHaveProperty('tags');
  });

  it('gives the same filters picked in a different order the same cache key', () => {
    const a = routesRequest({ bbox: GOA, tagRefs: ['scenery/coastal', 'road-type/ghat-road'] });
    const b = routesRequest({ bbox: GOA, tagRefs: ['road-type/ghat-road', 'scenery/coastal'] });
    expect(a.queryKey).toEqual(b.queryKey);
  });

  it('gives a different viewport a different cache key', () => {
    const elsewhere = { minLon: 76.2, minLat: 9.9, maxLon: 76.4, maxLat: 10.1 };
    expect(routesRequest({ bbox: GOA, tagRefs: [] }).queryKey).not.toEqual(
      routesRequest({ bbox: elsewhere, tagRefs: [] }).queryKey,
    );
  });

  it('clamps a viewport that wraps past the antimeridian or the poles', () => {
    const world = { minLon: -250.5, minLat: -95, maxLon: 260, maxLat: 91 };
    expect(routesRequest({ bbox: world, tagRefs: [] }).query.bbox).toBe('-180,-90,180,90');
  });

  it('keeps a viewport edge already on the grid where it is', () => {
    const onGrid = { minLon: 73.29, minLat: 16.06, maxLon: 74.12, maxLat: 16.1 };
    expect(routesRequest({ bbox: onGrid, tagRefs: [] }).query.bbox).toBe('73.29,16.06,74.12,16.1');
  });
});
