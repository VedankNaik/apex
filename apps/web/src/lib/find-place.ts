import type { Place } from '@apex/contracts';
import { api } from './api';

const LOOKUP_FAILED = 'Could not look up the city just now. Try again.';

/**
 * The city a rider typed, as a point near me can search from. Rejects with a
 * message to show: the API's own for a name it can't find or a lookup that
 * failed, a generic one when there was no answer at all.
 */
export async function findPlace(city: string): Promise<Place> {
  let response;
  try {
    response = await api.places.find({ query: { city } });
  } catch {
    throw new Error(LOOKUP_FAILED);
  }
  if (response.status === 200) return response.body.data;
  if (response.status === 400 || response.status === 404 || response.status === 502) {
    throw new Error(response.body.error.message);
  }
  throw new Error(LOOKUP_FAILED);
}

/** `Lonavala, Mawal, Pune, Maharashtra, India` → `Lonavala`: enough to say where a search is from. */
export function shortPlaceName(name: string): string {
  return name.split(',')[0].trim();
}
