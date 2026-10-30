# ADR-0001: Tech Stack

**Status:** Accepted

## Decision

| Layer             | Choice                                        | Reason                                                                                               |
| ----------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Frontend          | React (Vite) PWA                              | Developer knows React; Vite for fast builds; PWA for installable mobile experience without app store |
| Routing           | TanStack Router                               | Full TanStack ecosystem consistency; file-based routing; type-safe                                   |
| Server state      | TanStack Query                                | Route browsing is read-heavy; caching and background refetch matter                                  |
| Forms             | TanStack Form                                 | Full TanStack ecosystem; handles GPX upload form + tag selection                                     |
| UI components     | shadcn/ui + Tailwind CSS                      | Prebuilt primitives (modals, buttons, forms) save time for a solo dev                                |
| Map               | Leaflet + OpenStreetMap                       | Free, no usage limits, swappable to Google Maps or Mapbox later                                      |
| Backend           | NestJS                                        | Developer knows NestJS; structured, module-based                                                     |
| ORM               | Drizzle + drizzle-kit                         | PostGIS requires raw SQL; Drizzle's `sql` template makes raw queries clean; lightweight migrations   |
| Database          | PostgreSQL + PostGIS                          | Standard for geospatial route data; proximity queries, bounding box search                           |
| Auth              | Passport.js (Google OAuth strategy) on NestJS | Riders have Google accounts; no password friction                                                    |
| GPX parsing       | togeojson                                     | Converts GPX → GeoJSON directly; plugs straight into PostGIS                                         |
| Deploy — frontend | Vercel                                        | Free tier, zero config for Vite                                                                      |
| Deploy — backend  | Railway                                       | Managed PostgreSQL with PostGIS extension; NestJS container; free tier                               |

## What this rules out

- Next.js (no existing experience; not needed for API + SPA split)
- Prisma (Drizzle is better for PostGIS raw query ergonomics)
- TypeORM (Drizzle preferred)
- Redux Toolkit (overkill; TanStack Query handles server state)
- Native mobile app (PWA first; native is a v2+ decision)
- Google Maps API as primary map (cost at scale; OSM is free and swappable)

## Amendments

- 2026-10-30: Railway's free plan ran out, so the backend moved before launch. The API runs on Render's free web service (`render.yaml`) and the database on Neon's free Postgres, which supports PostGIS. Render's free Postgres expires after 30 days, so it isn't used. Free-tier costs: the API sleeps after 15 idle minutes, and Neon has a monthly compute budget. Setup is in `docs/deploy.md`.
