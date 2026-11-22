# ADR-0011: Routing and Elevation Providers

**Status:** Accepted. ADR-0012 later accepted non-commercial-only providers, which undoes the reason Open-Meteo elevation was ruled out below. Open Topo Data stays.

## Decision

- **Routing:** Valhalla on the public FOSSGIS server (`valhalla1.openstreetmap.de`), `motorcycle` costing.
- **Elevation:** Open Topo Data public API, `srtm30m` dataset.

Both sit behind two abstract classes in the API, `RoutingProvider` and `ElevationProvider`. A provider is chosen by one class and one base-URL env var (`ROUTING_URL`, `ELEVATION_URL`), so swapping one touches a single file.

## Options considered

| Option                 | Free, no card                                     | Motorcycle                                            | Verdict                              |
| ---------------------- | ------------------------------------------------- | ----------------------------------------------------- | ------------------------------------ |
| OSRM public demo       | Yes                                               | No: car profile only, and not for production traffic  | Out                                  |
| OpenRouteService       | Free key; card-free sign-up not confirmed         | No motorcycle profile found (car, HGV, cycling, foot) | Out                                  |
| GraphHopper            | Free plan, non-commercial only, 500 credits a day | `motorcycle` only on request                          | Out                                  |
| **Valhalla (FOSSGIS)** | Yes: no key, no account                           | Yes: built-in `motorcycle` costing                    | **Routing**                          |
| Open-Meteo elevation   | Yes, no key                                       | n/a                                                   | Out: free use is non-commercial only |
| **Open Topo Data**     | Yes: no key                                       | n/a                                                   | **Elevation**                        |

Checked on 2026-11-15 with a live request: Valhalla returned a motorcycle route for a Pune–Ghat pair, and Open Topo Data returned SRTM elevations for the same points (559 m and 127 m).

## Usage terms and limits

- FOSSGIS: at most 1 request per second, no availability guarantee, run by volunteers. It is a demo server, not production infrastructure.
- Open Topo Data public API: 100 locations per request, 1 request per second, 1000 requests per day.

Neither server is a production service: FOSSGIS calls its server a demo with no availability guarantee, and Open Topo Data's public API is a free shared instance. The research found no statement on commercial use for either, so neither a ban nor a licence is confirmed. The issue asks for terms that "allow our usage". Apex is a free community site with low volume, which is the use these servers are open to, and the exit below is the answer if that changes. OpenRouteService's card-free sign-up could not be confirmed, so it was ruled out on the missing motorcycle profile alone.

These fit v2 volumes, where planning and upload are Member actions. To stay inside them the adapter:

- looks up at most 200 sampled points per route, then interpolates along the line. A 5000-point route costs 2 requests, not 50;
- spaces the batches of one elevation lookup at least 1.1 s apart. Separate requests are not coordinated, so two Members planning at the same moment can exceed 1 request per second and be throttled. That surfaces as the "try again" error, which is acceptable at v2 volumes;
- allows 25 waypoints per plan;
- requires sign-in to plan.

## When a provider fails

The request fails with 502 and a "try again" message. Nothing is saved, and no elevation is ever guessed or defaulted to zero.

## What this rules out, and when to revisit

- Neither service promises uptime or a commercial licence. If Apex outgrows the limits or either service blocks us, the exit is to self-host Valhalla (it reads the same request shape) and Open Topo Data (open source, same API), then change the two env vars. No code change.
- The 1000-a-day elevation cap is the first limit to hit. Each plan or elevation-less upload costs 1–2 calls.
