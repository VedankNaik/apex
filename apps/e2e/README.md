# Browser tests

Playwright drives a real browser against the built web app and API, with Postgres and RustFS behind them. Journeys only, each a rider's path through the app; edge cases stay in the API and unit tests. [`docs/v1-coverage.md`](../../docs/v1-coverage.md) maps every v1 story to the journeys that cover it.

Every journey runs in three projects: `chromium`, `webkit` (Safari's engine) and `phone` (a Pixel 7 viewport on Chromium). Run one with `--project=webkit`.

## Run

```bash
docker compose up -d db storage && docker compose run --rm storage-init   # once
pnpm --filter @apex/e2e exec playwright install chromium webkit          # once
pnpm e2e                                                                  # builds api + web, then runs
```

To rerun without rebuilding: `pnpm --filter @apex/e2e e2e` (add `--ui` or `--headed` to watch). Ports 3000 and 4173 must be free: the tests never reuse a dev server, which would hold your dev data.

The run uses its own database, `apex_e2e` (`E2E_DATABASE_URL`), dropped, migrated and seeded each time. CI runs the same in the separate `e2e` job.

## How it works

- **Sign-in skips Google.** The `member` fixture inserts a user and sets an `apex_session` cookie signed with the secret the API was started with. Use it in any test that needs a signed-in rider.
- **Nothing external.** The `isolatedNetwork` fixture (automatic) serves a blank image for OpenStreetMap tiles and fails the test on any request to a host other than the app and RustFS. Fake any new provider there.
- **Every outside provider is faked.** `scripts/fake-providers.mjs` runs beside the app and the API is started with `ROUTING_URL`, `ELEVATION_URL`, `GEOCODING_URL`, `POINTS_OF_INTEREST_URL` and `WEATHER_URL` pointing at it: routing draws a straight line, elevation is ten times the latitude, geocoding finds only the cities listed there, Overpass answers with a few places beside the start of Agumbe Ghat, and every forecast is a warm, dry day. Short Google Maps links are not journeyed (expanding one calls Google); the API e2e tests cover them with a fake expander.
- **One worker, service workers blocked.** Journeys share one database; the service worker would answer requests before the tests can fake them. A journey that tests offline behaviour (J6) turns them back on for itself with `test.use({ serviceWorkers: 'allow' })`; the tile fake still answers the worker's requests, so the tiles it keeps are blank ones.
- **Google is never reached.** J7 reads the API's redirect to Google and stops it there. Only Chromium offers an install prompt, so J5 dispatches `beforeinstallprompt` itself.

## Flakes

CI retries a failed test twice and keeps a trace of the retry. A test that passes only on retry is reported as _flaky_, not green: treat it as a bug and fix it in the next change, never by adding retries or sleeps. Wait on what the rider sees (`expect(...)` locators) or on a response, not on time. Download the `playwright-report` artifact from the CI run and open the trace.
