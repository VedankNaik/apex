# GLOSSARY.md — Apex

**Apex** is a motorcycle route discovery and community platform for India. Riders find great riding roads, share their own, and connect with other riders. Motorcycle-only — not mixed with hikers or cyclists.

GitHub: [VedankNaik/apex](https://github.com/VedankNaik/apex)

---

## Domain Glossary

**Route** — a recorded motorcycle path from start to finish, with geo-coordinates, distance, elevation, and rider-annotated tags. The core entity of the platform.

**Contributor** — a logged-in rider who uploads and tags routes. Requires Google OAuth.

**Rider** — any visitor to the platform. Can browse and download routes without an account.

**Tag** — a rider-annotated attribute describing a route's character. Tags are categorical, not computed. See Tag Taxonomy below.

**GPX** — GPS Exchange Format. The standard file format riders export from Strava, Google Maps, or their GPS device. The primary route ingestion format in v1.

**Seed route** — a route uploaded by the founder to bootstrap content before community contributors arrive. Not distinguished from community routes in the UI.

**Ghat road** — a winding road through a mountain pass or hillside. India-specific road type; distinct from plains or coastal roads in character and riding experience.

**NH / SH** — National Highway / State Highway. Common Indian road classifications. NH generally means faster, busier traffic; SH and district roads are preferred by riders seeking low-traffic riding.

**Cold start** — the bootstrapping problem: no routes → no users → no routes. Solved by seed routes (founder uploads) and importing from public GPX sources (e.g. OpenStreetMap trail data).

**v1** — the initial launch scope. See ADR-0004.

**v2** — post-launch scope, unlocked after real users validate v1.

---

## Tag Taxonomy

Tags a contributor applies when uploading a route. Every category needs at least one tag, so a route can be found by any filter; a category may carry several.

| Category        | Values                                                   |
| --------------- | -------------------------------------------------------- |
| **Road type**   | NH, State Highway, District road, Ghat road, Forest road |
| **Surface**     | Excellent tarmac, Good tarmac, Patchy, Gravel/dirt       |
| **Scenery**     | Ghats/hills, Coastal, Forest, Desert, Plains, Waterfalls |
| **Traffic**     | Very low, Low, Moderate, High                            |
| **Twistiness**  | Straight, Some curves, Twisty, Very twisty               |
| **Fuel stops**  | Plentiful (<20km), Moderate (~50km), Sparse (plan ahead) |
| **Best season** | Year-round, Winter, Post-monsoon, Avoid monsoon          |
| **Difficulty**  | Beginner, Moderate, Challenging, Expert                  |

---

## Differentiator

Wikiloc and similar tools exist but mix motorcycle routes with hiking, cycling, and other activities. This platform is **motorcycles only** — every tag, every UX decision, every piece of content is specific to two-wheeled riding in India.

---

## User Roles

| Role                    | Can do                                                              |
| ----------------------- | ------------------------------------------------------------------- |
| Anonymous rider         | Browse map, view route detail, download GPX                         |
| Contributor (logged in) | Everything above + upload routes, add tags, delete their own routes |
