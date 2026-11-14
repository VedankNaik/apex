# Browser tests

Playwright drives a real Chromium against the built web app and API, with Postgres and RustFS behind them. Journeys only (J1 open the map, J3 route to card to detail, J8 upload); edge cases stay in the API and unit tests.

## Run

```bash
docker compose up -d db storage && docker compose run --rm storage-init   # once
pnpm e2e                                                                  # builds api + web, then runs
```

To rerun without rebuilding: `pnpm --filter @apex/e2e e2e` (add `--ui` or `--headed` to watch). Ports 3000 and 4173 must be free: the tests never reuse a dev server, which would hold your dev data.

The run uses its own database, `apex_e2e` (`E2E_DATABASE_URL`), dropped, migrated and seeded each time. CI runs the same in the separate `e2e` job.

## How it works

- **Sign-in skips Google.** The `member` fixture inserts a user and sets an `apex_session` cookie signed with the secret the API was started with. Use it in any test that needs a signed-in rider.
- **Nothing external.** The `isolatedNetwork` fixture (automatic) serves a blank image for OpenStreetMap tiles and fails the test on any request to a host other than the app and RustFS. Fake any new provider there.
- **One worker, service workers blocked.** Journeys share one database; the service worker would answer requests before the tests can fake them. A journey that tests offline behaviour turns it back on for its own project.

## Flakes

CI retries a failed test twice and keeps a trace of the retry. A test that passes only on retry is reported as _flaky_, not green: treat it as a bug and fix it in the next change, never by adding retries or sleeps. Wait on what the rider sees (`expect(...)` locators) or on a response, not on time. Download the `playwright-report` artifact from the CI run and open the trace.
