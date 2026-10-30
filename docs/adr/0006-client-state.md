# ADR-0006: Client State — TanStack DB + TanStack Query

**Status:** Accepted

## Decision

TanStack DB as reactive in-memory collections synced via TanStack Query, persisted to IndexedDB.

- **TanStack Query** — server state, cache invalidation, background refetch
- **TanStack DB** — reactive client-side collections (routes, tags), offline persistence via IndexedDB
- **TanStack Form** — form state (upload, tag selection)
- **TanStack Router** — routing

Full TanStack ecosystem. No Redux, no Zustand, no Jotai.

## Rationale

TanStack DB replaces manual PWA cache logic for API data. Routes collection lives client-side — offline browsing of previously fetched routes works automatically. An uploaded route joins the collection as soon as the API returns it — not optimistically, since its geometry, distance and elevation gain are computed by the API from the GPX. Reactive filtering (tag filter, bbox) runs client-side without server round-trips on already-fetched data.

OSM map tiles still cached via service worker (cache-first). App shell (HTML/JS/CSS) cached via service worker (cache-first). TanStack DB handles API data — service worker handles static assets and tiles.

## What this rules out

- Redux Toolkit (overkill)
- Zustand (replaced by TanStack DB for this use case)
- Manual IndexedDB management

## Amendments

- 2026-10-29: Route upload is not optimistic (see Rationale). The upload form (#13) inserts the API's response into the routes collection instead.
- 2026-10-30: The routes collection is stored in IndexedDB and opened before the app renders (#14). A route not fetched for 30 days is dropped when the app opens, so storage holds only what a rider has looked at recently. Where IndexedDB can't be opened, the collection falls back to memory.
- 2026-10-30: GPX files are cached by the service worker, but only when a rider downloads one: the app fetches the file and saves it, rather than linking to it. A link to another origin doesn't go through the app's service worker.
- 2026-10-30: The tag taxonomy is stored too, in a `tag-categories` store of the same IndexedDB database (version 2), so the tag filters work offline (#15). Each fetch of `GET /tags` replaces it whole. Store names and the database version live in `apps/web/src/lib/app-database.ts`.
- 2026-10-30: The collection also learns about deletions (#18). When a map fetch has no tag filter and isn't cut off by its page limit, its response is every live route crossing the requested box, so a stored route whose line crosses that box but isn't in it was deleted on the server and is dropped. A contributor's own delete (#17), and a 404 on a route's detail page, drop it at once.
