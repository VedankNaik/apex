# ADR-0012: Points of Interest, Weather and Geocoding Providers

**Status:** Accepted

## Decision

- **Non-commercial-only providers are acceptable** while Apex earns nothing: no ads, subscriptions, paid features or sponsorship.
- **Points of interest:** OpenStreetMap through the public Overpass API instance (`overpass-api.de`).
- **Weather:** Open-Meteo's forecast API.
- **Geocoding:** the OpenStreetMap Foundation's public Nominatim instance.

Each sits behind an abstract class in the API, `PointsOfInterestProvider`, `WeatherProvider` and `GeocodingProvider`, chosen by one class and one base-URL env var (`POINTS_OF_INTEREST_URL`, `WEATHER_URL`, `GEOCODING_URL`), as in ADR-0011. API e2e tests swap each for a fake, so no test touches the network.

## Non-commercial providers

Open-Meteo's free API is for "non-commercial purposes" only. Its terms list "private or non-profit websites or apps that do not have subscriptions or advertising" as non-commercial, and "websites or apps that have subscriptions or display advertisements" as commercial. Apex is a free, private site with no ads, subscriptions or revenue, so it fits the non-commercial side.

That makes non-commercial-only providers acceptable for Apex as it is. Before Apex takes any revenue (ads, a paid tier, sponsorship) or is run by a company, recheck every provider here and in ADR-0011. For weather the swap is MET Norway, which allows commercial use but forecasts 9 days, so `FORECAST_DAYS` drops from 16 to 9. The other option is a paid Open-Meteo plan, which needs a card.

This removes the reason ADR-0011 gave for ruling out Open-Meteo elevation. Open Topo Data stays the elevation provider: it works, and switching gains nothing.

## Options considered

### Points of interest

| Option                              | Free, no card  | Notes                                                            | Verdict                               |
| ----------------------------------- | -------------- | ---------------------------------------------------------------- | ------------------------------------- |
| **Overpass, `overpass-api.de`**     | Yes: no key    | Answered every query shape in 36–51 s, with some 502s in between | **Chosen**                            |
| Overpass, `overpass.kumi.systems`   | Yes: no key    | Answered once in 9 s, then timed out at 60 s                     | Out: unreliable; reachable by env var |
| Overpass, `overpass.private.coffee` | Yes: no key    | Timed out at 60 s on every query                                 | Out                                   |
| Self-hosted Overpass                | Needs a server | Apex has no server for it                                        | The exit, not now                     |
| Google Places                       | No             | Needs a billing account with a card                              | Out                                   |

### Weather

| Option                      | Free, no card                       | Forecast range | Notes                                                                                                                    | Verdict                        |
| --------------------------- | ----------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| **Open-Meteo**              | Yes: no key; non-commercial only    | 16 days        | Daily min/max temperature, rain chance, rain and wind for many points in one request                                     | **Chosen**                     |
| MET Norway Locationforecast | Yes: no key; commercial use allowed | 9 days         | Hourly series only, so the adapter would build daily values; needs an identifying User-Agent and `Expires`-based caching | The swap if Apex takes revenue |

### Geocoding

| Option               | Free, no card | Notes                                                                                                      | Verdict                                         |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Nominatim (OSMF)** | Yes: no key   | Clear, strict policy (below)                                                                               | **Chosen**                                      |
| Photon (komoot)      | Yes: no key   | Allows type-ahead, but publishes no limits: "extensive usage will be throttled", no availability guarantee | Fallback; a class change, since its API differs |

## Checked live

On 2026-11-22, through the adapters themselves:

- **Nominatim:** "Lonavala" returned Lonavala, Mawal, Pune, Maharashtra (18.7549, 73.4017). "Panaji" returned Panaji, North Goa (15.4990, 73.8282). A made-up name returned no place. Three searches sent at once were answered 1.5 s and 2.0 s apart.
- **Open-Meteo:** a forecast for 2026-11-25 at the start, middle and end of Amboli Ghat. At the start: 22.5–34.8 °C, 12% chance of rain, 0 mm, wind up to 13.6 km/h. The range ran from 2026-11-22 to 2026-12-07 (16 days). Every field had a value on all 16 days, and a date beyond answered 400.
- **Overpass:** 13 Points of interest within 2 km of Amboli Ghat (5 fuel, 3 food, 1 stay, 4 viewpoints) in 37.6 s. A 3-point line through Varandha Ghat returned 14, in 36–51 s.

## Usage terms and limits

- **Overpass public instance:** about 10,000 requests and 1 GB a day, 2 concurrent requests per IP, no availability guarantee. Its docs warn against apps relying on the public instances as their backend. Data is ODbL.
- **Open-Meteo free API:** under 10,000 calls a day, 5,000 an hour and 600 a minute; non-commercial only; no uptime guarantee. Data is CC BY 4.0, so the forecast must credit Open-Meteo.
- **Nominatim public instance:** at most 1 request a second; a User-Agent that identifies the app, not a library default; cache results; no autocomplete, no bulk or systematic queries; display attribution; no availability guarantee. Data is ODbL.

The adapters stay inside these:

- Nominatim calls run one at a time, at least 1.1 s apart. The API is one process, so this holds across riders. Near me must search when the rider submits a city, never as they type, and cache results per normalised name.
- All three send the User-Agent `Apex (+<FRONTEND_URL>)`.
- One Overpass query fetches a Route's Points of interest, and the Points of interest feature must cache them per Route. The line is thinned to at most 200 points. The query gets 60 s, not the usual 15 s, because the public instance is slow.
- An Overpass answer with a `remark` (the query ran out of time or memory and returned what it had so far) counts as a failure, so a partial list is never cached.
- One Open-Meteo request covers every point of a forecast.
- The map already credits OpenStreetMap. The weather UI must credit Open-Meteo.

## When a provider fails

The adapter throws `ProviderError`. The Points of interest and weather endpoints turn that into an error the web shows as a short message, and the rest of the Route page still works. Weather is never made up: a point with no forecast fails the whole request.

## What this rules out, and when to revisit

- None of the three promises uptime. If one blocks Apex or becomes too slow, the exit is to self-host (all three are open source) and change the env var.
- Taking revenue: see Non-commercial providers above.
