# ADR-0009: Foundation Patterns — Set Once, Never Revisit

**Status:** Accepted

## Decision

The following patterns are established in the scaffold (ticket #2) and schema (ticket #3) and applied globally. No module should need to add these later.

### NestJS global setup

- API versioning: all routes under `/api/v1/`
- Global `ValidationPipe`: automatic request validation via class-validator
- Helmet: security headers on all responses
- `@nestjs/throttler`: rate limiting globally configured
- gzip compression middleware
- Consistent response envelope: `{ data, meta? }` for success, `{ error: { code, message } }` for errors
- Global exception filter: maps all unhandled errors to the envelope, logs + Sentry

### Event system

`EventEmitterModule` registered globally in `apps/api`. Modules emit domain events (`route.created`, `route.deleted`, etc.) with no subscribers in v1. Subscribers for activity stream, notifications, or audit log are added in v2 without touching existing modules.

### Schema: soft deletes

`routes.deleted_at` (nullable timestamp). Deleting a route sets this field; the row is preserved. All route queries apply a `WHERE deleted_at IS NULL` filter via a shared `withoutDeleted` helper. Rationale: retrofitting soft deletes requires migrating all existing queries; setting it up from day one costs nothing and enables audit, recovery, and activity stream without future schema changes.

### Schema: base columns

`id` (UUID), `created_at`, `updated_at` composed into every table via a shared Drizzle helper.

### Schema: spatial indexes

GIST index on `routes.geometry` in first migration. Without it, every bbox query is a full table scan. Also: btree indexes on `routes.user_id`, `routes.deleted_at`, `route_tags.route_id`.

### Operations

- CI/CD: GitHub Actions — lint + typecheck + tests on PR, deploy to Railway + Vercel on merge to main
- Shared ESLint + Prettier config at monorepo root, extended by all workspaces
- Husky + lint-staged pre-commit hooks
- Graceful shutdown: SIGTERM/SIGINT drain in-flight requests before exit
- DB connection pool: min 2, max 10, idle timeout 30s

### Analytics

PostHog in `apps/web`. Tracks route views, filter usage, upload funnel. No SEO investment in v1 — pure SPA, no prerendering.

### GPX upload constraints

Server-side (not just client-side): 10MB file size limit (413), MIME type check (422), coordinate range validation (422). Defense against malformed or malicious uploads.

The MIME check accepts `application/gpx+xml`, `text/xml` and `application/octet-stream`. Browsers don't recognise `.gpx` and send it as `application/octet-stream`, and the type is whatever the client claims anyway — GPX parsing (422) is what actually rejects a non-GPX file.

## What this rules out

- Hard deletes on routes (data is gone, unrecoverable, no audit trail)
- Per-controller validation setup (global pipe handles it)
- Ad-hoc error response shapes (the envelope is the contract)
- SEO / prerendering in v1 (pure SPA, revisit when community is large enough to warrant it)
- Client-side-only GPX validation (server must validate independently)

## Amendments

- 2026-10-30: The API deploys to Render, not Railway (ADR-0001). The `Deploy` workflow calls Render's deploy hook; Render builds from `render.yaml`.
