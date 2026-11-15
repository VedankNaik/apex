import { Injectable } from '@nestjs/common';
import { decodePolyline } from './polyline';
import {
  PROVIDER_TIMEOUT_MS,
  ProviderError,
  RoutingProvider,
  type LonLat,
} from './providers';

/**
 * Valhalla's `/route` with `motorcycle` costing (ADR-0011). The base URL is the
 * public FOSSGIS server by default; point `ROUTING_URL` at a self-hosted
 * Valhalla to move off it.
 */
@Injectable()
export class ValhallaRoutingProvider extends RoutingProvider {
  private readonly baseUrl = (
    process.env.ROUTING_URL ?? 'https://valhalla1.openstreetmap.de'
  ).replace(/\/$/, '');

  async route(waypoints: LonLat[]): Promise<LonLat[]> {
    const response = await fetch(`${this.baseUrl}/route`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        locations: waypoints.map(([lon, lat]) => ({ lon, lat })),
        costing: 'motorcycle',
        directions_type: 'none',
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ProviderError(`Routing answered ${response.status}`);
    }

    const body = (await response.json()) as {
      trip?: { legs?: { shape?: string }[] };
    };
    const legs = body.trip?.legs;
    if (!legs?.length || legs.some((leg) => !leg.shape)) {
      throw new ProviderError('Routing returned no path');
    }

    // Each leg starts where the last ended; keep that joint point once.
    return legs.flatMap((leg, i) => {
      const points = decodePolyline(leg.shape as string, 6);
      return i === 0 ? points : points.slice(1);
    });
  }
}
