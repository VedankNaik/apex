# Coding standards

How code is written in this repo. This file covers the conventions, the reasons behind them, and the known gotchas. Anything that lint, Prettier or a config file already enforces is left out. Decisions behind these rules live in `docs/adr/`.

## API (`apps/api`)

### Contract first

`packages/contracts` is the API (ADR-0005). A new or changed endpoint starts there, and the handler follows.

- Bind every contract endpoint with `@TsRestHandler(contract.<router>.<route>)` returning `tsRestHandler(...)`. Decorate the controller with a bare `@Controller()`, because the path comes from the contract.
- `TsRestModule` is global with `validateResponses: true`. A handler whose body drifts from the contract returns a 500, so build the contract's type exactly rather than spreading a DB row.
- Plain Nest verb decorators (`@Get`, `@Post`) are only for endpoints that are deliberately outside the contract, such as `health`.

### Responses and errors

- Success bodies use the contract's envelope: `{ data }`, or `{ data, meta }` for paginated responses.
- For a failure, throw a Nest `HttpException`. The global `AllExceptionsFilter` turns it into `{ error: { code, message } }`.
- Endpoints that a browser navigates to directly (the OAuth flow) answer with a redirect, never JSON. Set `Location`, return the contract's `302`, and catch failures with a scoped filter that also redirects (see `OAuthFailureFilter`).

### Data access

- Inject Drizzle with `@InjectDatabase()`. Services own the queries, and controllers call services.
- Map rows to the contract type at the service boundary. Internal columns such as `google_id` stay inside the API.
- Every `routes` query goes through `withoutDeleted` (soft deletes, ADR-0009).
- For a protected handler, import `AuthModule` and use `@UseGuards(JwtAuthGuard)` + `@CurrentUser()`.

## Database (`packages/db`)

- For schema changes, follow `packages/db/README.md`. Generated migrations, including `meta/`, are committed.
- Display order is stored in a `sort_order` column. Ids are random UUIDs and rows inserted together share `created_at`, so neither can be used for ordering.
- Static data is written by a seed in `src/seed/`. Seeds upsert by slug and keep existing ids, because other rows reference those ids.
- `src` files can import each other through `@db/*`. The build runs `tsc-alias`, which rewrites those imports in `dist/`.

## Tests

- Write tests only at the seams agreed for the ticket: supertest e2e in `apps/api/test`, vitest integration in `packages/db/test`. Both run against a real, freshly migrated Postgres.
- In e2e tests, check response bodies with the contract schema (`contract.x.y.responses[200].parse(body)`) on top of the value assertions.
- Take expected values from the spec or `GLOSSARY.md` as literals, never derive them from the source under test.
- A new table goes into **both** `resetDatabase` helpers: `apps/api/test/support/test-app.ts` and `packages/db/test/test-db.ts`.

## Workspace gotchas

- Keep `@types/node` on the same major in `apps/api` and `packages/contracts`. A mismatch makes pnpm install two copies of `@ts-rest/core`, and every `c.noBody()` route then fails to typecheck.
- `lint` does not wait for upstream builds. A false wave of `error`-typed lint failures in `apps/api` means `@apex/contracts` or `@apex/db` hasn't been built yet: build those and rerun lint.
