# GLOSSARY.md — Apex

**Apex** is a motorcycle route discovery and community platform for India. Riders find great riding roads, share their own, and connect with other riders. Motorcycle-only — not mixed with hikers or cyclists.

GitHub: [VedankNaik/apex](https://github.com/VedankNaik/apex)

---

## Domain Glossary

**Route** — a recorded motorcycle path from start to finish, with geo-coordinates, distance, elevation, and rider-annotated tags. The core entity of the platform.

**Member** — a logged-in rider. Requires Google OAuth. Can do everything a Rider can, plus the account-bound actions (upload, delete own routes, and in v2 save routes and review them).

**Contributor** — a Member who has uploaded at least one route.

**Rider** — any visitor to the platform, logged in or not. Can browse and download routes without an account.

**Contributor page** — a public, read-only page for one Contributor: their name, avatar and routes. Opened from a route's detail page. No bio, follow or bike garage. Distinct from the private profile page where a Member manages their own uploads.

**Saved route** — a Route a Member has bookmarked to find again. Private to that Member.

**Rating** — a 1–5 star score a Member gives a Route. Shown on a Route as an average and a count.

**Review** — a Member's Rating of a Route plus optional text. One per Member per Route. A Member can't review their own Route.

**Ride** — a Member's entry saying they rode a Route on a given date. A Member's Rides make up their ride log. A Member can log the same Route many times.

**Ride report** — a dated note on what a Route was like on a Ride: road works, landslides, surface, closures. Always attached to a Ride. Perishable: shown newest first and never averaged. Distinct from a Review, which is a lasting opinion of the Route.

**Trip** — a Member's plan for a multi-day ride: an ordered list of Routes split into days. Private to the Member, who can share a read-only link to it.

**Waypoint** — a point a rider picks that a Route must pass through. Drawing a Route or importing a Google Maps link starts from waypoints, and the road-following path between them is worked out for the rider.

**Recording** — a Route captured live from the rider's phone GPS while riding. Foreground only: it needs the screen on, so a gap in the track is kept as recorded.

**Pending upload** — a Route a Member has prepared (from a GPX file or a Recording) that is waiting for a connection to be published. Kept until it is published or the Member discards it. One kind of item in the Outbox.

**Outbox** — everything a Member did offline that is waiting for a connection to be sent: Pending uploads, Rides and Ride reports. Nothing leaves the Outbox until it is sent or the Member discards it.

**Point of interest** — a place near a Route that matters to a rider: fuel, food, stay, viewpoint, or mechanic/puncture repair. Shown within about 2 km of the Route. Not added by Members.

**Tag** — a rider-annotated attribute describing a route's character. Tags are categorical, not computed. See Tag Taxonomy below.

**GPX** — GPS Exchange Format. The standard file format riders export from Strava, Google Maps, or their GPS device. The primary route ingestion format in v1.

**Seed route** — a route uploaded by the founder to bootstrap content before community contributors arrive. Not distinguished from community routes in the UI.

**Ghat road** — a winding road through a mountain pass or hillside. India-specific road type; distinct from plains or coastal roads in character and riding experience.

**NH / SH** — National Highway / State Highway. Common Indian road classifications. NH generally means faster, busier traffic; SH and district roads are preferred by riders seeking low-traffic riding.

**Cold start** — the bootstrapping problem: no routes → no users → no routes. Solved by seed routes (founder uploads) and importing from public GPX sources (e.g. OpenStreetMap trail data).

**Rollout** — the moment Apex is first shared with riders. Before Rollout the site is live but nobody has been told about it. Several versions may ship before Rollout.

**Launch region** — Maharashtra and Goa (Western Ghats, Konkan coast). Seed routes and Rollout promotion focus here first; Apex itself stays open to routes anywhere.

**v1** — the initial launch scope. See ADR-0003.

**v2** — the next scope: a broad set of features shipped together to give riders enough reason to come. Not gated on usage data from v1.

**v3** — "Plan a ride": features that give a rider planning a ride a reason to come back, shipped together before Rollout.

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

| Role               | Can do                                                              |
| ------------------ | ------------------------------------------------------------------- |
| Anonymous rider    | Browse map, view route detail, download GPX                         |
| Member (logged in) | Everything above + upload routes, add tags, delete their own routes |
