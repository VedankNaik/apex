# ADR-0001: Tech Stack

**Status:** Accepted

## Decision

- **Frontend:** React (Vite) — developer already knows React
- **Backend:** NestJS — developer already knows NestJS
- **Database:** PostgreSQL + PostGIS — standard for geospatial route data
- **Maps:** Leaflet + OpenStreetMap — free, no usage limits, swappable
- **Auth:** Passport.js with Google OAuth strategy on NestJS
- **GPX storage:** TBD (S3, Supabase Storage, or Cloudinary — choose at implementation)
- **Platform:** PWA — installable on phone without app store, web tech, offline support

## Rationale

Developer is a React + NestJS full-stack engineer with no Next.js experience. Stack chosen to minimise learning curve and maximise shipping speed for a solo project. PostGIS is the standard extension for geographic queries (route proximity, bounding box search). Leaflet + OSM keeps map costs at zero for the entire early stage.

## What this rules out

- Next.js (no existing experience)
- Native mobile app (web PWA first; native is a v2+ decision)
- Google Maps API as primary map (cost at scale; OSM is free and swappable in)
