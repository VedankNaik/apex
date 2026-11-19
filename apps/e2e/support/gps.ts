import type { Page } from '@playwright/test';

/** What the page-side stub keeps, for the journey to drive and read. */
interface FakeGps {
  emit(lat: number, lon: number, timestamp: number): void;
  watching: boolean;
  screenLocks: number;
}

declare global {
  interface Window {
    __fakeGps: FakeGps;
  }
}

/**
 * Replaces the phone's GPS and screen wake lock with stand-ins the journey
 * controls, before the page loads. Browsers can't produce a moving position or
 * a screen lock on demand, and Playwright's own geolocation has no clock.
 */
export async function installFakeGps(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let onFix: PositionCallback | null = null;
    const gps: FakeGps = {
      watching: false,
      screenLocks: 0,
      emit(latitude, longitude, timestamp) {
        onFix?.({
          coords: { latitude, longitude },
          timestamp,
        } as unknown as GeolocationPosition);
      },
    };
    window.__fakeGps = gps;

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition(callback: PositionCallback) {
          onFix = callback;
          gps.watching = true;
          return 1;
        },
        clearWatch() {
          onFix = null;
          gps.watching = false;
        },
      },
    });

    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        async request() {
          gps.screenLocks++;
          return {
            addEventListener() {},
            async release() {
              gps.screenLocks--;
            },
          };
        },
      },
    });
  });
}

/** Reports one position, as the phone would at `timestamp` (ms since the epoch). */
export async function reportPosition(
  page: Page,
  lat: number,
  lon: number,
  timestamp: number,
): Promise<void> {
  await page.evaluate(([a, b, t]) => window.__fakeGps.emit(a, b, t), [lat, lon, timestamp]);
}
