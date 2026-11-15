/** Where the browser tests run the app. Ports are fixed: `apps/web`'s Vite proxy forwards `/api` to :3000. */
export const WEB_PORT = 4173;
export const API_PORT = 3000;
export const WEB_ORIGIN = `http://localhost:${WEB_PORT}`;

/** RustFS from `docker-compose.yml` — the one place besides the app the browser may reach. */
export const STORAGE_ORIGIN = process.env.STORAGE_ENDPOINT ?? 'http://localhost:9000';

/**
 * A database of its own, dropped and recreated on every run, so the tests never
 * touch the development data. The name must end in `_e2e` (see `prepare-database.mjs`).
 */
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://apex:apex@localhost:5432/apex_e2e';

/** Signs the session cookie the tests mint; the API is started with the same secret. */
export const JWT_SECRET = 'e2e-jwt-secret';

/** The fake routing and elevation server the API is pointed at (`scripts/fake-providers.mjs`). */
export const PROVIDERS_PORT = 4010;
export const PROVIDERS_ORIGIN = `http://localhost:${PROVIDERS_PORT}`;
