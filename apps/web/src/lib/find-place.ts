import type { Place } from '@apex/contracts';
import { api } from './api';

const UNREACHABLE = 'Could not reach the city search. Check your connection and try again.';

/**
 * The city a rider typed, as a point near me can search from. Rejects with a
 * message to show: the API's own for a name it can't find or a lookup that
 * failed, or one about the connection when the API gave no usable answer.
 */
export async function findPlace(city: string): Promise<Place> {
  let response;
  try {
    response = await api.places.find({ query: { city } });
  } catch {
    throw new Error(UNREACHABLE);
  }
  if (response.status === 200) return response.body.data;
  if (response.status === 400 || response.status === 404 || response.status === 502) {
    throw new Error(response.body.error.message);
  }
  throw new Error(UNREACHABLE);
}

/** `Lonavala, Mawal, Pune, Maharashtra, India` → `Lonavala`: enough to say where a search is from. */
export function shortPlaceName(name: string): string {
  return name.split(',')[0].trim();
}
