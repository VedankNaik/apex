import type { Position } from '@apex/contracts';

/** The rider said no to sharing their location, now or before. */
export class LocationDeniedError extends Error {
  constructor() {
    super('Location access is off');
  }
}

/** How long to wait for a fix before giving up. */
const LOCATE_TIMEOUT_MS = 15_000;

/**
 * The rider's position, once, as `[lon, lat]`. A coarse fix is enough for
 * near me, and a recent one will do. Rejects with `LocationDeniedError` when
 * the rider has refused access, or with a plain error when no fix came.
 */
export function locate(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser cannot share its location'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.longitude, coords.latitude]),
      (error) =>
        reject(
          error.code === error.PERMISSION_DENIED
            ? new LocationDeniedError()
            : new Error('Could not find your location'),
        ),
      { enableHighAccuracy: false, maximumAge: 5 * 60_000, timeout: LOCATE_TIMEOUT_MS },
    );
  });
}
