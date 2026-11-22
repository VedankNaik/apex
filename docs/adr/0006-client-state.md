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
- 2026-11-15: Pending uploads are stored too (#30), in a `pending-uploads` store of the same IndexedDB database (version 3). An upload made offline keeps its name, description, tags and the GPX as text. It publishes when the app opens online and on the browser's `online` event, oldest first; the Background Sync API is not used. Each upload's id is sent as a `clientId`, and the API keeps one live route per contributor and `clientId`, so a sync cut off after the API saved the route can be sent again without a duplicate. A 401 marks the queue as needing a sign-in, a 4xx marks that upload rejected with its reason (kept until edited or discarded), and a dropped connection or 5xx leaves everything waiting.
- 2026-11-22: The Pending upload queue becomes the Outbox (#33), in an `outbox` store (version 4) holding items of several kinds, each with a `kind`. A Pending upload is one kind. Items still send oldest first across kinds, with the same rules for a 401, a 4xx and a dropped connection. Each kind adds a handler that sends it and words its refusals. Uploads left in the old `pending-uploads` store are moved into `outbox` when the app opens.
- 2026-11-22: Rides and Ride reports join the Outbox (#37) as the `ride` and `ride-report` kinds, used when "Log a ride" or a report is saved with no connection. A Ride's Outbox id is the Ride's own id: the API keeps a client-made `id` it is sent and returns the same Ride when it comes again. A report is idempotent through its Ride, which holds one. An item may name another it comes `after`; it is held while that one is in the Outbox, even past a rejection, and discarded with it, so a report never reaches the API before its Ride. A Recording's upload carries its ride date, and the API logs that Ride as it publishes the route.
- 2026-11-22: A Ride report sent from the Outbox carries `writtenAt`, when the Member wrote it, and the API keeps whichever report was written last (#37). An old report queued offline on one device can't replace a newer edit made elsewhere. A Recording's ride date is taken on the client's word: the API can't prove a GPX came from a Recording, and the Ride it logs is one the contributor could log anyway.
