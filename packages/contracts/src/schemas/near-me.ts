import { z } from 'zod';
import { numericParam } from './common';

/** The distances, in km, a rider can search for routes near them. */
export const NEAR_ME_RADII_KM = [25, 50, 100, 200] as const;

export type NearMeRadiusKm = (typeof NEAR_ME_RADII_KM)[number];

export const DEFAULT_NEAR_ME_RADIUS_KM: NearMeRadiusKm = 100;

/** `?radiusKm=` — one of `NEAR_ME_RADII_KM`. */
export const nearMeRadiusParamSchema = numericParam((n) => n.int()).refine(
  (km): km is NearMeRadiusKm => (NEAR_ME_RADII_KM as readonly number[]).includes(km),
  { message: `radiusKm must be one of ${NEAR_ME_RADII_KM.join(', ')}` },
);
