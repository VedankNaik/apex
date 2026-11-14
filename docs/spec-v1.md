# Spec: Apex v1 — Motorcycle Route Discovery Platform

## Problem Statement

Indian motorcycle riders have no dedicated platform to discover great riding roads. Google Maps routes for cars — it ignores scenic ghat roads, prefers National Highways, and has no concept of what makes a road enjoyable on two wheels. Generic platforms like Wikiloc mix motorcycles with hikers and cyclists. There is no India-specific, motorcycle-only tool where a rider can find a road worth riding, understand its character before leaving home, or share one they've discovered.

## Solution

Apex is a PWA where Indian motorcycle riders can:

1. **Browse** a map of curated motorcycle routes, filtered by tags (surface, scenery, traffic, difficulty, region)
2. **Discover** a route's character before riding it — road type, twistiness, fuel availability, best season
3. **Contribute** their own routes by uploading a GPX file and tagging it with rider-relevant attributes
4. **Download** any route as a GPX file to load into their GPS device or Google Maps

The platform is motorcycle-only. Every tag, every piece of content, every UX decision is specific to two-wheeled riding in India.

## User Stories

### Discovery — Anonymous Rider

1. As a rider, I want to open Apex on my phone and see a map of motorcycle routes near me, so that I can find something worth riding today.
2. As a rider, I want to browse routes across India on a full-screen map, so that I can plan a trip to a region I haven't ridden in.
3. As a rider, I want to filter routes by scenery type (ghats, coastal, forest), so that I can find the kind of ride I'm in the mood for.
4. As a rider, I want to filter routes by surface quality, so that I can avoid broken roads on a sport bike.
5. As a rider, I want to filter routes by traffic level, so that I can find a quiet road for an early morning ride.
6. As a rider, I want to filter routes by difficulty, so that I can find something appropriate for my skill level.
7. As a rider, I want to filter routes by best season, so that I know if this road is worth visiting right now.
8. As a rider, I want to filter routes by fuel availability, so that I can plan fuel stops on a long ride.
9. As a rider, I want to see a route drawn on the map when I tap it, so that I know exactly which road it follows.
10. As a rider, I want to see a route's distance and elevation profile, so that I can judge how long the ride will take and how hard it will be.
11. As a rider, I want to see all tags for a route on its detail page, so that I can understand its character before riding it.
12. As a rider, I want to download a route as a GPX file, so that I can load it into my GPS device or Google Maps.
13. As a rider, I want to install Apex on my phone's home screen, so that I can open it without a browser.
14. As a rider, I want Apex to work on a slow mobile connection, so that I can use it in areas with poor signal.

### Contribution — Logged-in Rider

15. As a contributor, I want to sign in with my Google account, so that I don't have to create a new password.
16. As a contributor, I want to upload a GPX file I recorded on Strava, so that I can share a route I've ridden.
17. As a contributor, I want to give my route a name and description when uploading, so that other riders understand where it goes and what's special about it.
18. As a contributor, I want to select tags from each category (road type, surface, scenery, traffic, twistiness, fuel, season, difficulty), so that other riders can filter and discover my route.
19. As a contributor, I want to see a preview of my route on the map before publishing, so that I can confirm the GPX imported correctly.
20. As a contributor, I want to see my uploaded routes on my profile, so that I can track what I've contributed.
21. As a contributor, I want to delete a route I uploaded, so that I can remove outdated or incorrect information.

### Platform

22. As a rider, I want Apex to work on any modern mobile browser, so that I don't need to install a native app.
23. As a rider, I want routes to load quickly on the map, so that browsing doesn't feel slow.

## Implementation Decisions

### Repo structure

pnpm workspaces + Turborepo monorepo:

```
apex/
  apps/
    web/          ← React (Vite) PWA
    api/          ← NestJS
  packages/
    contracts/    ← ts-rest contract (imported by both web + api)
    db/           ← Drizzle schema + migrations (imported by api)
  docker-compose.yml   ← postgres+postgis, minio (dev only)
```

### Architecture

- **Frontend:** React (Vite) SPA configured as PWA (service worker + web manifest). Deployed to Vercel.
- **Backend:** NestJS REST API. API contract defined in `packages/contracts` via ts-rest — imported by both API (server) and web (typed client). Deployed to Railway.
- **Database:** PostgreSQL + PostGIS on Railway. Route geometry stored as `geometry(LineString, 4326)`. Spatial queries via Drizzle `sql` template literals.
- **File storage:** Cloudflare R2 in production (S3-compatible, 10GB free). MinIO in Docker Compose for local dev — identical API, zero code change.
- **Local dev:** `docker-compose up` starts PostgreSQL/PostGIS + MinIO. No cloud account needed to develop.

### Auth flow (httpOnly cookie)

1. Frontend redirects to `GET /auth/google`
2. NestJS Passport.js completes OAuth exchange with Google
3. On success: NestJS sets `httpOnly`, `SameSite=Strict`, `Secure` cookie containing JWT, redirects to frontend
4. All subsequent requests send cookie automatically — no JS token management
5. `GET /auth/me` (guarded by `JwtAuthGuard`) returns current user
6. `POST /auth/logout` clears cookie server-side

NestJS CORS configured to allow credentials from Vercel frontend origin only.

### Client state

- **TanStack DB** — reactive in-memory route/tag collections, persisted to IndexedDB. Offline browsing of previously fetched routes works automatically. Client-side filtering (tags, bbox) on cached data without server round-trips.
- **TanStack Query** — syncs TanStack DB collections with server. Cache invalidation, background refetch.
- **TanStack Form** — upload form + tag selector.
- **TanStack Router** — file-based routing.

### PWA caching

| Resource                | Strategy                                                      |
| ----------------------- | ------------------------------------------------------------- |
| App shell (HTML/JS/CSS) | Cache-first via service worker                                |
| OSM map tiles           | Cache-first via service worker with expiry                    |
| API data (routes, tags) | TanStack DB + IndexedDB — offline reads from local collection |
| GPX file downloads      | Cache-first via service worker on explicit download           |

### Modules (NestJS)

- `AuthModule` — Google OAuth via Passport.js. Issues JWTs for authenticated sessions.
- `RoutesModule` — CRUD for routes. Handles GPX upload, GeoJSON conversion, PostGIS write, tag association, bounding box query.
- `TagsModule` — read-only taxonomy of tag categories and values. Seeded from a static definition. No admin UI in v1.

### Data model (Drizzle schema)

- `users` — `id`, `google_id`, `name`, `email`, `avatar_url`, `created_at`
- `routes` — `id`, `user_id`, `name`, `description`, `geometry` (PostGIS LineString), `distance_km`, `elevation_gain_m`, `gpx_url`, `created_at`
- `route_tags` — join table: `route_id`, `tag_value_id`
- `tag_categories` — `id`, `name` (e.g. "Surface", "Scenery")
- `tag_values` — `id`, `category_id`, `label` (e.g. "Excellent tarmac"), `slug`

### API contracts (v1)

| Method | Path                    | Auth             | Description                                                    |
| ------ | ----------------------- | ---------------- | -------------------------------------------------------------- |
| GET    | `/routes`               | No               | List routes. Query params: `bbox`, `tags[]`, `limit`, `offset` |
| GET    | `/routes/:id`           | No               | Route detail including tags and geometry                       |
| POST   | `/routes`               | Yes              | Upload route. Multipart form: GPX file + metadata + tag slugs  |
| DELETE | `/routes/:id`           | Yes (owner only) | Delete a route                                                 |
| GET    | `/tags`                 | No               | Full tag taxonomy                                              |
| GET    | `/auth/google`          | No               | Initiate Google OAuth                                          |
| GET    | `/auth/google/callback` | No               | OAuth callback, issues JWT                                     |
| GET    | `/auth/me`              | Yes              | Current user profile                                           |

### GPX processing

On `POST /routes`, the backend:

1. Receives GPX file via Multer
2. Parses with `togeojson` → GeoJSON LineString
3. Stores raw GPX file to cloud storage (URL saved in `routes.gpx_url`)
4. Writes geometry to PostGIS via `ST_GeomFromGeoJSON`
5. Computes distance and elevation gain from the GeoJSON coordinates

### Frontend routing (TanStack Router)

- `/` — map view (full-screen Leaflet map, route markers/lines)
- `/routes/:id` — route detail page
- `/upload` — GPX upload form (auth-gated)
- `/profile` — contributor's uploaded routes (auth-gated)

### Map

- Leaflet with OpenStreetMap tiles.
- Routes rendered as polylines from GeoJSON.
- Map provider abstracted behind a thin wrapper component — swappable to Mapbox or Google Maps later without rewriting the rest of the frontend.

### Cold start

- Founder seeds the database with own rides and public GPX data (OpenStreetMap, public Strava segments).
- Seed script runs via `drizzle-kit` seed or a standalone NestJS CLI command.
- Seed routes are indistinguishable from community routes in the UI.

## Testing Decisions

### What makes a good test

Test external behaviour, not implementation details. A test should survive a refactor that doesn't change what the API does. Assert on HTTP response shape and database state — not on which service method was called or how many queries ran.

### Testing seam

**NestJS HTTP API** — integration tests using `supertest` against a real test PostgreSQL/PostGIS instance. Tests spin up the full NestJS application and issue real HTTP requests. The database is seeded before each suite and torn down after.

### Suites

| Suite                | What it covers                                                       |
| -------------------- | -------------------------------------------------------------------- |
| `GET /routes`        | Listing routes, bounding box filter, tag filter, pagination          |
| `GET /routes/:id`    | Route detail shape, 404 for unknown id                               |
| `POST /routes`       | GPX upload (valid file, invalid file, missing tags, unauthenticated) |
| `DELETE /routes/:id` | Owner can delete, non-owner cannot, 404 for unknown                  |
| `GET /tags`          | Returns full taxonomy                                                |
| Auth flow            | Google OAuth callback issues a valid JWT                             |

### Frontend tests

The web app has vitest unit tests (`apps/web/test`) for its logic. Every story a rider can see is also covered by a Playwright journey in `apps/e2e`, run in a real browser against the built app and API on Chromium, WebKit and a phone viewport. `docs/v1-coverage.md` maps each story to its tests.

## Out of Scope

- Draw route on map (v2)
- Google Maps link import (v2)
- Route reviews and ratings (v2)
- Saved routes / favourites (v2)
- User profiles (v2 — contributors can see their own uploads in v1)
- Native mobile app
- Admin dashboard
- Route moderation / reporting
- Notifications
- Multi-language / Hindi UI
- Monetisation

## Further Notes

- The map provider (Leaflet + OSM) is wrapped in a thin abstraction. If OSM tile quality proves insufficient for India, swap to Mapbox or Google Maps without rewriting route rendering logic.
- PostGIS is enabled on Railway's managed PostgreSQL via `CREATE EXTENSION IF NOT EXISTS postgis` in the first migration.
- GPX file storage (S3 / Supabase Storage / Cloudinary) is a deployment decision, not a code architecture decision — the backend writes to an abstracted storage interface.
- The tag taxonomy is static in v1 (seeded, not editable via UI). A tag management UI is a v2 concern.
