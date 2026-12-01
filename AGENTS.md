# AGENTS.md

Instructions for any coding agent working in this repo (Claude Code, Gemini CLI, Codex, and others).

## Before writing code

- Read `CODING_STANDARDS.md` first, on every ticket, before copying patterns from existing code. Where existing code contradicts it, follow the standards and point out the drift. Keep that file short.
- Read `GLOSSARY.md` and any ADR in `docs/adr/` that touches the area. Name things with the glossary's terms, not synonyms.

## Issue tracker

Issues live in GitHub Issues on [VedankNaik/apex](https://github.com/VedankNaik/apex). Use the `gh` CLI. See `docs/agents/issue-tracker.md`.

- Labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.
- Tickets have native GitHub blocked-by links. Work a ticket only when all its blockers are closed. `ready-for-human` tickets are for the maintainer, not an agent.
- Domain docs layout: `docs/agents/domain.md`.

## Working a ticket

1. Read the ticket, its parent spec, the standards and the relevant ADRs.
2. Build test-first, one red-green slice at a time. Each acceptance criterion needs a test that proves it (API e2e, web logic test, or Playwright journey, as the ticket says).
3. Before committing, run `pnpm typecheck`, `pnpm lint` and `pnpm test` (or the `--filter` for the package you changed). Run `pnpm e2e` when a ticket asks for an e2e or Playwright test.
4. Review your own diff against `CODING_STANDARDS.md` and the ticket's acceptance criteria.
5. When done: `git push`, then `gh issue close <n> --comment "Implemented in <first>..<last>."`. Don't ask first.

## Commits

- Angular conventional commits: `type(scope): description`. Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`, `revert`.
- **Subject line only.** No body. No `Co-Authored-By` or other trailer, whatever your tool's default.
- Commit after each logical step (schema, then endpoint, then tests, then docs). One concern per commit: unrelated fixes get their own commit even if tiny. Don't split a coherent change into a commit per file.
- Husky runs lint-staged (prettier) on commit. Don't skip hooks.

## Production is live

- Apex v1 went live on 2026-10-30 at https://rideapex.vercel.app. The production database may hold real uploads.
- Schema or storage changes need a migration, plus a backfill if existing rows need values, safe on production data. Apply it to Neon before deploying (`docs/deploy.md`). Never reset or re-seed production.
- Seed and data loads must be safe to run twice and must not create duplicates.

## Hosting

- Web: Vercel project `rideapex`. API: Render service `apex-api`. Database and GPX storage: Neon project `apex`, which is in the maintainer's personal Neon org, not the Vercel-linked org the console may open on.
- Everything is on free tiers. Don't suggest services that need a credit card (no Cloudflare R2, no Google Cloud billing).
- Secrets live only in Render env vars and GitHub secrets. Never ask for a secret in chat. To hand one off, have the maintainer write it to a file under `D:\tmp` and use it from scripts that don't print it. Never read that file back.

## Seed routes

- Seed routes belong to the "Apex" system contributor (`googleId: 'apex-seed'`), not the founder's account. Don't reassign them unless the maintainer asks.
- Seed GPX is routed between hand-picked waypoints in `apps/api/scripts/build-seed-gpx.mjs`. The v3 Launch region push uses the Valhalla motorcycle adapter (ADR-0011). The agent drafts the roads and tags, and the maintainer checks the tags.

## Product direction

- Production has no real users yet (as of 2026-11-20). The plan is to build many features, then roll out. Group many related features into each version.
- Don't propose analytics, usage metrics, or "ship one bet, then measure" phasing. The target user is a Rider planning a ride (a Member).

## Replies

- End every reply with a short **Next:** line saying what the maintainer should do next, based on the open tickets whose blockers are all closed.
