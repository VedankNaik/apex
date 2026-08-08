# ADR-0005: API Contracts — ts-rest

**Status:** Accepted

## Decision

ts-rest for API contracts. Contract defined once in `packages/contracts`, imported by both `apps/api` (NestJS server) and `apps/web` (React client).

## Rationale

- Stays REST — HTTP verbs and paths preserved, Swagger/OpenAPI auto-generated
- NestJS first-class adapter (`@ts-rest/nest`)
- Handles multipart/form-data (GPX file upload) — tRPC does not
- Type drift between FE and BE is impossible: both import the same contract object
- No runtime overhead — just TypeScript types + a thin fetch wrapper on the client

## What this rules out

- tRPC (RPC-style, awkward multipart, less idiomatic for NestJS)
- Manual OpenAPI spec (maintenance burden)
- Shared types only (no contract enforcement at the call site)
