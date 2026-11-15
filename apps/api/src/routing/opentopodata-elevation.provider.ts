import { Injectable } from '@nestjs/common';
import {
  ElevationProvider,
  PROVIDER_TIMEOUT_MS,
  ProviderError,
  type LonLat,
} from './providers';

/** Most locations Open Topo Data takes in one request. */
const BATCH_SIZE = 100;
/** The public API allows one request per second (ADR-0011). */
const MIN_GAP_MS = 1100;

/**
 * Open Topo Data, `srtm30m` dataset (ADR-0011). Set `ELEVATION_URL` to a
 * dataset endpoint of a self-hosted copy to move off the public API.
 */
@Injectable()
export class OpenTopoDataElevationProvider extends ElevationProvider {
  private readonly baseUrl = (
    process.env.ELEVATION_URL ?? 'https://api.opentopodata.org/v1/srtm30m'
  ).replace(/\/$/, '');

  async lookup(points: LonLat[]): Promise<number[]> {
    const elevations: number[] = [];
    for (let start = 0; start < points.length; start += BATCH_SIZE) {
      if (start > 0) await sleep(MIN_GAP_MS);
      elevations.push(
        ...(await this.lookupBatch(points.slice(start, start + BATCH_SIZE))),
      );
    }
    return elevations;
  }

  private async lookupBatch(points: LonLat[]): Promise<number[]> {
    const locations = points.map(([lon, lat]) => `${lat},${lon}`).join('|');
    const response = await fetch(
      `${this.baseUrl}?locations=${encodeURIComponent(locations)}`,
      { signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS) },
    );
    if (!response.ok) {
      throw new ProviderError(`Elevation answered ${response.status}`);
    }

    const body = (await response.json()) as {
      status?: string;
      results?: { elevation: number | null }[];
    };
    const { results } = body;
    if (
      body.status !== 'OK' ||
      results?.length !== points.length ||
      results.some(({ elevation }) => typeof elevation !== 'number')
    ) {
      throw new ProviderError('Elevation returned no value for some points');
    }
    return results.map(({ elevation }) => elevation as number);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
