import { defineConfig, devices } from '@playwright/test';
import { API_PORT, E2E_DATABASE_URL, JWT_SECRET, WEB_ORIGIN, WEB_PORT } from './support/env';

const inCi = !!process.env.CI;

/**
 * Runs against the built app: the API from `apps/api/dist` and the web app
 * through `vite preview`, which forwards `/api` to the API as production does.
 * Build both first (`pnpm e2e` does).
 */
export default defineConfig({
  testDir: './tests',
  // One worker: the journeys share one database, and a route one publishes
  // shouldn't turn up in another's map.
  workers: 1,
  forbidOnly: inCi,
  retries: inCi ? 2 : 0,
  reporter: inCi
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: WEB_ORIGIN,
    trace: 'on-first-retry',
    // The service worker would answer some requests before the tests can see or fake them.
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node scripts/prepare-database.mjs && node ../api/dist/main.js',
      url: `http://localhost:${API_PORT}/api/v1/health`,
      // Resetting the database and seeding 12 routes comes before the API listens.
      timeout: 120_000,
      // Never adopt a dev server that is already listening: it has the dev database.
      reuseExistingServer: false,
      stdout: 'pipe',
      env: {
        NODE_ENV: 'test',
        LOG_LEVEL: 'silent',
        PORT: String(API_PORT),
        DATABASE_URL: E2E_DATABASE_URL,
        FRONTEND_URL: WEB_ORIGIN,
        JWT_SECRET,
        JWT_EXPIRES_IN: '1h',
      },
    },
    {
      command: `pnpm --filter @apex/web exec vite preview --port ${WEB_PORT} --strictPort`,
      url: WEB_ORIGIN,
      reuseExistingServer: false,
    },
  ],
});
