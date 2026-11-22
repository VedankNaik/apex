import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Place } from '@apex/contracts';
import {
  GeocodingProvider,
  type Place as GeocodedPlace,
} from './geocoding.provider';

/** Most names kept in the cache; the oldest goes first once it is full. */
const MAX_CACHED_NAMES = 1000;

/**
 * Finds cities for near me. Every answer, found or not, is cached per
 * normalised name for the life of the process: Nominatim's policy asks for it
 * (ADR-0012), and the same few cities are searched again and again. A provider
 * failure is not cached, so the next search tries again.
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);
  private readonly cache = new Map<string, Place | null>();

  constructor(private readonly geocoding: GeocodingProvider) {}

  async find(city: string): Promise<Place> {
    const name = normaliseCityName(city);
    const place = this.cache.has(name)
      ? this.cache.get(name)!
      : await this.lookUp(name);
    if (!place) {
      throw new NotFoundException(
        `No city called "${city.trim()}" was found. Check the spelling.`,
      );
    }
    return place;
  }

  private async lookUp(name: string): Promise<Place | null> {
    let found: GeocodedPlace | null;
    try {
      found = await this.geocoding.find(name);
    } catch (error) {
      this.logger.warn(`Geocoding failed: ${String(error)}`);
      throw new BadGatewayException(
        'Could not look up the city just now. Try again.',
      );
    }
    const place = found && {
      name: found.name,
      position: [found.position[0], found.position[1]] as [number, number],
    };
    if (this.cache.size >= MAX_CACHED_NAMES) {
      this.cache.delete(this.cache.keys().next().value!);
    }
    this.cache.set(name, place);
    return place;
  }
}

/** `  Navi   MUMBAI ` → `navi mumbai`: what two searches for the same city share. */
function normaliseCityName(city: string): string {
  return city.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}
