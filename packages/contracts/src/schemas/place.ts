import { z } from 'zod';
import { positionSchema } from './geometry';

/** Longest city name a rider can search for. */
export const MAX_CITY_NAME_LENGTH = 100;

/** Query params for `GET /places`: what the rider typed. */
export const findPlaceQuerySchema = z.object({
  city: z.string().trim().min(1, 'Type a city').max(MAX_CITY_NAME_LENGTH),
});

export type FindPlaceQuery = z.infer<typeof findPlaceQuerySchema>;

/** A city, town or village found from a typed name: what near me searches from. */
export const placeSchema = z.object({
  /** Its full name, such as "Lonavala, Mawal, Pune, Maharashtra, India". */
  name: z.string(),
  position: positionSchema,
});

export type Place = z.infer<typeof placeSchema>;
