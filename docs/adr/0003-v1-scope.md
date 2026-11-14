# ADR-0003: v1 Scope

**Status:** Accepted

## v1 — Build first

- Map view showing browseable routes
- Route detail page (tags, distance, elevation, GPX download)
- GPX file upload + tag selection
- Google OAuth login
- Seed routes (founder-uploaded to bootstrap content)

## v2 — After real users validate v1

- Draw route on map (click waypoints)
- Google Maps link import
- Reviews and ratings
- Saved routes / favourites
- User profiles

## Amendment (2026-11-14)

v2 is no longer gated on real users validating v1. v1 does too little to attract riders on its own, so v2 ships as one broad push. Final v2 scope, in build order: contributor page, saved routes, reviews and ratings, Google Maps link import, draw route on map. "User profiles" is redefined as the public contributor page (see GLOSSARY.md). The tag management UI is dropped from v2.

## Rationale

Solo developer. Shipping a tight v1 and getting real feedback from riders is more valuable than building a complete platform no one has validated. GPX upload covers the power users (touring riders who already record their rides on Strava). Draw-on-map and link import are convenience features that can wait.
