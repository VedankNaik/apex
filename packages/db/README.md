# @apex/db

Drizzle schema, migrations and query helpers for Apex. Everything that talks to
PostgreSQL/PostGIS goes through this package.

## Layout

| Path                     | What lives there                                                               |
| ------------------------ | ------------------------------------------------------------------------------ |
| `src/schema/`            | Table definitions. `base.ts` holds the columns every table shares.             |
| `src/schema/geometry.ts` | The `geometry(LineString,4326)` column type, GeoJSON in and out.               |
| `src/query/`             | Shared `WHERE` fragments — `withoutDeleted`, `intersectsBbox`.                 |
| `src/client.ts`          | The application pool and Drizzle client, plus factories for scripts and tests. |
| `src/migrate.ts`         | Programmatic migrator, used by the test harness and the deploy pipeline.       |
| `src/seed/`              | The static tag taxonomy and `seedTagTaxonomy`, which writes it.                |
| `migrations/`            | Generated SQL. Committed, including `meta/`.                                   |
| `sql/`                   | Hand-written SQL folded into the first migration (see below).                  |

Tests import source through the `@db/*` alias (`@db/schema`, `@db/query`), never
`../src`. Source files that cross folders use it too. It is declared twice —
`paths` in `tsconfig.json` for the compiler and `resolve.alias` in
`vitest.config.mts` for the runtime — so both must be updated together. The
build runs `tsc-alias` to rewrite it to relative paths in `dist/`.

## Soft deletes

`routes.deleted_at` marks a route as removed; the row stays (ADR-0009). Every
query against `routes` must go through `withoutDeleted`:

```ts
db.select()
  .from(routes)
  .where(withoutDeleted(routes, eq(routes.userId, id)));
```

## Timestamps

`created_at` and `updated_at` default to `now()`. `updated_at` is maintained by
the `set_updated_at` trigger rather than by the ORM, so a seed script or a `psql`
session bumps it just like an API write does.

## Seeding

The tag taxonomy is static in v1: `src/seed/tag-taxonomy.ts` is the source of
truth, and there is no admin UI. After migrating, write it into the database:

```bash
pnpm db:seed
```

The seed is idempotent — rows are matched by slug and updated in place, so
re-running it after editing a label or reordering values keeps every id that
`route_tags` points at. Removing a value from the definition does not delete
its row.

To also load the cold-start routes, run `pnpm seed` from the repo root. It
lives in `apps/api` (`src/seed/`) because it reuses the upload path's GPX
parsing and storage, writes the taxonomy too, and is just as safe to re-run:
each route's id is derived from its slug. Its GPX files are routed over
OpenStreetMap data (© OpenStreetMap contributors, ODbL) by
`apps/api/scripts/build-seed-gpx.mjs`.

## Regenerating migrations

Drizzle-kit does not know about PostGIS or triggers, so two hand-written files in
`sql/` are folded into the first migration:

- `sql/00-extensions.sql` — `CREATE EXTENSION IF NOT EXISTS postgis`, which must
  run before any table with a geometry column is created.
- `sql/99-updated-at-triggers.sql` — the `set_updated_at` function and its triggers.

To rebuild the initial migration from scratch:

```bash
rm -rf migrations
pnpm db:generate --name init
{ cat sql/00-extensions.sql
  cat migrations/0000_init.sql
  printf '\n--> statement-breakpoint\n'
  cat sql/99-updated-at-triggers.sql
} > migrations/0000_init.sql.tmp && mv migrations/0000_init.sql.tmp migrations/0000_init.sql
```

Later migrations are plain `pnpm db:generate` output. Add a trigger by hand to
any new table that carries `updated_at`.

## Tests

Integration tests need the dev database running (`docker compose up -d db`). The
harness drops and recreates `apex_test`, applies every migration, then runs against
it — so the suite always tests the migration output, not the TypeScript schema.

```bash
pnpm test
```

Override the target with `TEST_DATABASE_URL`.
