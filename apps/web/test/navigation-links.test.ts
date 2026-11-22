import { describe, expect, it } from 'vitest';
import type { LineString, Position } from '@apex/contracts';
import { googleMapsDirections } from '@/lib/navigation-links';

/** A line due north from 15°N 74°E, one point every 0.01° of latitude (about 1.1 km). */
function northwardLine(pointCount: number): LineString {
  return {
    type: 'LineString',
    coordinates: Array.from({ length: pointCount }, (_, i): Position => [74, 15 + i * 0.01]),
  };
}

function params(url: string) {
  const parsed = new URL(url);
  return {
    base: `${parsed.origin}${parsed.pathname}`,
    api: parsed.searchParams.get('api'),
    origin: parsed.searchParams.get('origin'),
    destination: parsed.searchParams.get('destination'),
    waypoints: parsed.searchParams.get('waypoints')?.split('|') ?? [],
    travelmode: parsed.searchParams.get('travelmode'),
  };
}

describe('Google Maps directions link', () => {
  it('goes from the start to the end of the route on a two-wheeler', () => {
    const { url } = googleMapsDirections(northwardLine(2));

    expect(params(url)).toEqual({
      base: 'https://www.google.com/maps/dir/',
      api: '1',
      origin: '15,74',
      destination: '15.01,74',
      waypoints: [],
      travelmode: 'two-wheeler',
    });
  });

  it('passes through every point of a short route, in order, and is exact', () => {
    const directions = googleMapsDirections(northwardLine(4));

    expect(params(directions.url).waypoints).toEqual(['15.01,74', '15.02,74']);
    expect(directions.approximate).toBe(false);
  });

  it('uses every point when the route has exactly as many as the link allows', () => {
    const directions = googleMapsDirections(northwardLine(11));

    expect(params(directions.url).waypoints).toHaveLength(9);
    expect(directions.approximate).toBe(false);
  });

  it('samples a long route down to 9 evenly spaced waypoints and says it is approximate', () => {
    const directions = googleMapsDirections(northwardLine(101));
    const { origin, destination, waypoints } = params(directions.url);

    expect(origin).toBe('15,74');
    expect(destination).toBe('16,74');
    expect(waypoints).toEqual([
      '15.1,74',
      '15.2,74',
      '15.3,74',
      '15.4,74',
      '15.5,74',
      '15.6,74',
      '15.7,74',
      '15.8,74',
      '15.9,74',
    ]);
    expect(directions.approximate).toBe(true);
  });

  it('keeps waypoints spread out where the route has few points', () => {
    // Dense to 15.1°N, one straight to 15.8°N, dense again to 16°N.
    const start = Array.from({ length: 50 }, (_, i): Position => [74, 15 + i * 0.002]);
    const finish = Array.from({ length: 101 }, (_, i): Position => [74, 15.8 + i * 0.002]);
    const directions = googleMapsDirections({
      type: 'LineString',
      coordinates: [...start, [74, 15.1], ...finish],
    });

    // The straight's two ends serve the steps along it, once each, and the rest stay put.
    expect(params(directions.url).waypoints).toEqual(['15.1,74', '15.8,74', '15.9,74']);
    expect(directions.approximate).toBe(true);
  });

  it('follows an out-and-back route out and back again', () => {
    const out = Array.from({ length: 51 }, (_, i): Position => [74, 15 + i * 0.01]);
    const back = out.slice(0, -1).reverse();
    const directions = googleMapsDirections({ type: 'LineString', coordinates: [...out, ...back] });

    expect(params(directions.url).waypoints).toEqual([
      '15.1,74',
      '15.2,74',
      '15.3,74',
      '15.4,74',
      '15.5,74',
      '15.4,74',
      '15.3,74',
      '15.2,74',
      '15.1,74',
    ]);
  });

  it('spaces sampled waypoints by distance along the route, not by point count', () => {
    // 100 points bunched into the first tenth of a degree, then one every 0.1° to 16°N.
    const bunched = Array.from({ length: 100 }, (_, i): Position => [74, 15 + i * 0.001]);
    const spread = Array.from({ length: 10 }, (_, i): Position => [74, 15.1 + i * 0.1]);
    const directions = googleMapsDirections({
      type: 'LineString',
      coordinates: [...bunched, ...spread],
    });

    expect(params(directions.url).waypoints).toEqual([
      '15.1,74',
      '15.2,74',
      '15.3,74',
      '15.4,74',
      '15.5,74',
      '15.6,74',
      '15.7,74',
      '15.8,74',
      '15.9,74',
    ]);
  });
});
