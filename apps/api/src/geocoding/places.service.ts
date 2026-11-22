import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Place } from '@apex/contracts';
import { GeocodingProvider } from './geocoding.provider';

/** Most names kept in the cache; the one searched least recently goes first. */
const MAX_CACHED_NAMES = 1000;

/**
 * Finds cities for near me. Every answer, found or not, is cached per
 * normalised name for the life of the process: Nominatim's policy asks for it
 * (ADR-0012), and the same few cities are searched again and again. The cache
 * holds a lookup while it runs, so riders searching the same new city at once
 * share one call. A provider failure leaves the cache, so the next search
 * tries again.
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);
  private readonly cache = new Map<string, Promise<Place | null>>();

  constructor(private readonly geocoding: GeocodingProvider) {}

  async find(city: string): Promise<Place> {
    const place = await this.cached(normaliseCityName(city));
    if (!place) {
      throw new NotFoundException(
        `No city called "${city.trim()}" was found. Check the spelling.`,
      );
    }
    return place;
  }

  private cached(name: string): Promise<Place | null> {
    let lookup = this.cache.get(name);
    if (lookup) {
      // Re-added, so it counts as the most recently searched.
      this.cache.delete(name);
    } else {
      const started = this.lookUp(name);
      started.catch(() => {
        if (this.cache.get(name) === started) this.cache.delete(name);
      });
      lookup = started;
      if (this.cache.size >= MAX_CACHED_NAMES) {
        this.cache.delete(this.cache.keys().next().value!);
      }
    }
    this.cache.set(name, lookup);
    return lookup;
  }

  private async lookUp(name: string): Promise<Place | null> {
    try {
      const found = await this.geocoding.find(name);
      return found && { name: found.name, position: found.position };
    } catch (error) {
      this.logger.warn(`Geocoding failed: ${String(error)}`);
      throw new BadGatewayException(
        'Could not look up the city just now. Try again.',
      );
    }
  }
}

/** `  Navi   MUMBAI ` → `navi mumbai`: what two searches for the same city share. */
function normaliseCityName(city: string): string {
  return city.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}
