# v1 test coverage

Which tests cover each of the 23 user stories in [spec-v1.md](spec-v1.md). Every story has at least one, and every story a rider sees has a browser journey.

- **Journeys** are Playwright tests in `apps/e2e/tests`, run on Chromium, WebKit and a phone viewport ([how to run them](../apps/e2e/README.md)). J1 open the map, J2 filter, J3 route to detail, J4 download, J5 install, J6 offline, J7 sign-in gate, J8 upload, J9 profile and delete, J10 upload failures, J16 offline upload queue.
- **API** tests are supertest in `apps/api/test`. **Web** tests are vitest in `apps/web/test`.

| #   | Story                                | Journeys                                        | Other tests                                                                                                                |
| --- | ------------------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | Open the map on a phone              | J1 (phone project)                              | `map-view.test.ts`                                                                                                         |
| 2   | Browse routes across India           | J1                                              | `seed-routes.e2e-spec.ts` (routes spread over ghats, coast, plains), `routes.e2e-spec.ts` (bbox)                           |
| 3   | Filter by scenery                    | J2                                              | `routes.e2e-spec.ts` (every requested tag), `routes-query.test.ts`                                                         |
| 4   | Filter by surface                    | J2                                              | as 3                                                                                                                       |
| 5   | Filter by traffic                    | J2                                              | as 3                                                                                                                       |
| 6   | Filter by difficulty                 | J2                                              | as 3                                                                                                                       |
| 7   | Filter by best season                | J2                                              | as 3                                                                                                                       |
| 8   | Filter by fuel availability          | J2                                              | as 3                                                                                                                       |
| 9   | See a route drawn when tapped        | J3                                              | `routes.e2e-spec.ts` (geometry in the listing)                                                                             |
| 10  | See distance and elevation profile   | J3                                              | `route-upload.e2e-spec.ts` (computed distance and elevation), `elevation-profile.test.ts`                                  |
| 11  | See all tags on the detail page      | J3                                              | `group-tags.test.ts`, `routes.e2e-spec.ts` (route detail with tags)                                                        |
| 12  | Download a route as GPX              | J4                                              | `download-gpx.test.ts`, `route-upload.e2e-spec.ts` (raw GPX stored, URL returned)                                          |
| 13  | Install Apex on the home screen      | J5                                              | `install-prompt.test.ts`                                                                                                   |
| 14  | Work on a slow connection            | J6                                              | `routes-collection.test.ts` (routes kept on the device), `tag-categories-collection.test.ts`                               |
| 15  | Sign in with Google                  | J7                                              | `auth.e2e-spec.ts` (consent redirect, callback, session), `auth.test.ts`                                                   |
| 16  | Upload a GPX file                    | J8, J10                                         | `route-upload.e2e-spec.ts` (valid and invalid files), `gpx-preview.test.ts`, `upload-route.test.ts`                        |
| 17  | Name and describe the route          | J8                                              | `route-upload.e2e-spec.ts` (name required)                                                                                 |
| 18  | Pick tags from each category         | J8                                              | `route-upload.e2e-spec.ts` (a missing or unknown tag is rejected), `tag-coverage.test.ts`                                  |
| 19  | Preview the route before publishing  | J8                                              | `gpx-preview.test.ts`                                                                                                      |
| 20  | See my uploaded routes on my profile | J9                                              | `contributor-routes.test.ts`, `routes.e2e-spec.ts` (`contributorId`)                                                       |
| 21  | Delete a route I uploaded            | J9                                              | `route-delete.e2e-spec.ts` (owner deletes; another contributor, unknown and anonymous are refused), `delete-route.test.ts` |
| 22  | Work on any modern mobile browser    | Every journey, on WebKit and the phone viewport | —                                                                                                                          |
| 23  | Routes load quickly on the map       | J1, J6                                          | `routes-query.test.ts` (viewport snapped so small pans reuse a cached response), `routes.e2e-spec.ts` (bbox)               |

Stories 14 and 23 are about speed, and no test times anything. They are covered by what makes the app fast: the shell, tiles and routes already seen are served from the device (J6), and the map asks the API only for the viewport.
