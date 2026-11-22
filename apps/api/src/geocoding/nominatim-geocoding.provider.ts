import { Injectable } from '@nestjs/common';
import { providerUserAgent } from '@api/config/env';
import { PROVIDER_TIMEOUT_MS, ProviderError } from '@api/routing/providers';
import { GeocodingProvider, type GeocodedPlace } from './geocoding.provider';

/** Nominatim's public instance allows at most one request a second (ADR-0012). */
const MIN_GAP_MS = 1100;

/**
 * Nominatim search, limited to settlements (ADR-0012). Set `GEOCODING_URL` to
 * another Nominatim's base URL to move off the public instance.
 *
 * Calls run one at a time, at least `MIN_GAP_MS` apart. The API runs as one
 * process, so this keeps Apex inside the policy however many riders search at
 * once.
 */
@Injectable()
export class NominatimGeocodingProvider extends GeocodingProvider {
  private readonly baseUrl = (
    process.env.GEOCODING_URL ?? 'https://nominatim.openstreetmap.org'
  ).replace(/\/$/, '');

  /** Settles when the previous call may be followed by the next. */
  private queue: Promise<void> = Promise.resolve();

  find(city: string): Promise<GeocodedPlace | null> {
    const call = this.queue.then(() => this.search(city));
    this.queue = call.then(
      () => sleep(MIN_GAP_MS),
      () => sleep(MIN_GAP_MS),
    );
    return call;
  }

  private async search(city: string): Promise<GeocodedPlace | null> {
    const query = new URLSearchParams({
      q: city,
      format: 'jsonv2',
      limit: '1',
      featureType: 'settlement',
    });
    const response = await fetch(`${this.baseUrl}/search?${query}`, {
      headers: { 'user-agent': providerUserAgent() },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ProviderError(`Geocoding answered ${response.status}`);
    }

    const body = (await response.json()) as unknown;
    if (!Array.isArray(body)) {
      throw new ProviderError('Geocoding returned no result list');
    }
    const [first] = body as {
      display_name?: string;
      lat?: string;
      lon?: string;
    }[];
    if (!first) return null;

    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (!first.display_name || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new ProviderError('Geocoding returned an unreadable place');
    }
    return { name: first.display_name, position: [lon, lat] };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
