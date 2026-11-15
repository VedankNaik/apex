import { BadGatewayException } from '@nestjs/common';
import { ElevationProvider, RoutingProvider, type LonLat } from './providers';
import { RoutingService } from './routing.service';

class FakeRouting extends RoutingProvider {
  calls: LonLat[][] = [];
  path: LonLat[] = [
    [73.0, 18.0],
    [73.0, 18.1],
    [73.0, 18.2],
  ];
  fail = false;
  route(waypoints: LonLat[]): Promise<LonLat[]> {
    this.calls.push(waypoints);
    return this.fail
      ? Promise.reject(new Error('down'))
      : Promise.resolve(this.path);
  }
}

class FakeElevation extends ElevationProvider {
  calls: LonLat[][] = [];
  /** Elevation is ten times the latitude: 18.1 gives 181 m. */
  fail = false;
  lookup(points: LonLat[]): Promise<number[]> {
    this.calls.push(points);
    if (this.fail) return Promise.reject(new Error('down'));
    return Promise.resolve(points.map(([, lat]) => Math.round(lat * 10)));
  }
}

describe('RoutingService', () => {
  let routing: FakeRouting;
  let elevation: FakeElevation;
  let service: RoutingService;

  beforeEach(() => {
    routing = new FakeRouting();
    elevation = new FakeElevation();
    service = new RoutingService(routing, elevation);
  });

  describe('plan', () => {
    it('returns the routed path with distance, climb, elevations and a GPX', async () => {
      const { route, gpx } = await service.plan([
        [73.0, 18.0],
        [73.0, 18.2],
      ]);

      expect(routing.calls).toEqual([
        [
          [73.0, 18.0],
          [73.0, 18.2],
        ],
      ]);
      expect(route.geometry.coordinates).toEqual(routing.path);
      expect(route.distanceKm).toBe(22.24);
      expect(route.elevationsM).toEqual([180, 181, 182]);
      expect(route.elevationGainM).toBe(2);
      expect(gpx.toString()).toContain('<ele>181</ele>');
    });

    it('fails with a try-again 502 when routing is down', async () => {
      routing.fail = true;

      await expect(
        service.plan([
          [73, 18],
          [73, 18.2],
        ]),
      ).rejects.toThrow(BadGatewayException);
      expect(elevation.calls).toHaveLength(0);
    });

    it('fails with a try-again 502 when elevation is down', async () => {
      elevation.fail = true;

      const result = service.plan([
        [73, 18],
        [73, 18.2],
      ]);

      await expect(result).rejects.toThrow(BadGatewayException);
      await expect(result).rejects.toThrow(/try again/i);
    });
  });

  describe('withElevation', () => {
    const geometryOf = (coordinates: LonLat[]) => ({
      geometry: { type: 'LineString' as const, coordinates },
      distanceKm: 1,
      elevationGainM: 0,
      elevationsM: null,
    });

    it('fills elevation and climb from the lookup', async () => {
      const filled = await service.withElevation(
        geometryOf([
          [73.0, 18.0],
          [73.0, 18.1],
        ]),
      );

      expect(filled.elevationsM).toEqual([180, 181]);
      expect(filled.elevationGainM).toBe(1);
    });

    it('looks up a sample of a long line and interpolates the rest', async () => {
      // 1001 points climbing evenly: 18.000 … 19.000 in 0.001 steps.
      const coordinates: LonLat[] = Array.from({ length: 1001 }, (_, i) => [
        73.0,
        18 + i / 1000,
      ]);

      const filled = await service.withElevation(geometryOf(coordinates));

      expect(elevation.calls.flat().length).toBeLessThanOrEqual(200);
      expect(filled.elevationsM).toHaveLength(1001);
      expect(filled.elevationsM?.[0]).toBe(180);
      expect(filled.elevationsM?.[1000]).toBe(190);
      // Halfway between two samples lands on a straight line between them.
      expect(filled.elevationsM?.[500]).toBeCloseTo(185, 0);
    });

    it('fails with 502 and leaves nothing filled when elevation is down', async () => {
      elevation.fail = true;

      await expect(
        service.withElevation(
          geometryOf([
            [73, 18],
            [73, 18.1],
          ]),
        ),
      ).rejects.toThrow(BadGatewayException);
    });
  });
});
