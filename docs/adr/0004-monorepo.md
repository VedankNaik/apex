# ADR-0004: Monorepo Structure

**Status:** Accepted

## Decision

pnpm workspaces + Turborepo.

```
apex/
  apps/
    web/          ← React (Vite) PWA
    api/          ← NestJS
  packages/
    contracts/    ← ts-rest contract (imported by both web + api)
    db/           ← Drizzle schema + migrations (imported by api)
```

## Rationale

Single repo — one git push, shared TypeScript types across FE and BE. `packages/contracts` is the single source of truth for API shape. `packages/db` keeps schema and migrations colocated, importable by the API without duplication. Turborepo handles build caching and task orchestration across workspaces.

## What this rules out

- Separate repos (context-switching overhead, type drift between FE and BE)
- Nx (heavier than Turborepo for this scale)
