# Coding standards

## API

- Add an endpoint to `packages/contracts` first. Then implement it with `@TsRestHandler` in a bare `@Controller()`.
- Return `{ data }`. For errors, throw a Nest `HttpException`.
- Keep queries in services that use `@InjectDatabase()`. Map rows to contract types before returning them.
- Run every `routes` query through `withoutDeleted`.

## Contracts

- If the API and the web app need the same rule (a schema, bound, constant, query-param name or calculation), put it in `packages/contracts` and import it on both sides.

## Database

- After a schema change, run `pnpm db:generate` and commit the migration.
- Order seeded display data (like the tag taxonomy) by a `sort_order` column, not by id or `created_at`. User content such as routes lists newest first, by `created_at` then `id`; a Member's own plans that they keep editing (Trips) list most recently changed first, by `updated_at` then `id`.
- Seeds upsert by slug so existing ids stay the same.

## Tests

- API: supertest e2e in `apps/api/test`, checking bodies with the contract schema.
- DB: vitest in `packages/db/test`.
- Write expected values as literals taken from the spec.
- When you add a table, add it to both `resetDatabase` helpers.
- Browser: Playwright journeys in `apps/e2e`; how to run them and handle flakes is in its README.

## Gotchas

- Use the same `@types/node` major in `apps/api` and `packages/contracts`. Otherwise contract routes fail to typecheck.
