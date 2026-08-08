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

TanStack DB replaces manual PWA cache logic for API data. Routes collection lives client-side — offline browsing of previously fetched routes works automatically. Optimistic updates on route upload. Reactive filtering (tag filter, bbox) runs client-side without server round-trips on already-fetched data.

OSM map tiles still cached via service worker (cache-first). App shell (HTML/JS/CSS) cached via service worker (cache-first). TanStack DB handles API data — service worker handles static assets and tiles.

## What this rules out

- Redux Toolkit (overkill)
- Zustand (replaced by TanStack DB for this use case)
- Manual IndexedDB management
