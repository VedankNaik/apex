# ADR-0010: Same-Origin API via Vercel Rewrite

**Status:** Accepted

## Decision

The web app calls the API on its own origin, at `/api/v1`. Something in front of the app forwards `/api/*` to the NestJS server:

- **Production:** a Vercel rewrite in `apps/web/vercel.json` proxies `/api/*` to the Railway service.
- **Development:** Vite's dev and preview proxy sends `/api` to `localhost:3000`.

There is no `VITE_API_URL`. The browser never talks to the Railway host directly.

`GOOGLE_CALLBACK_URL` in production is the Vercel origin (`https://<app>.vercel.app/api/v1/auth/google/callback`). That way the session cookie is set on the origin the app runs on.

## Rationale

Apex runs on free hosting with no custom domain. `*.vercel.app` and `*.up.railway.app` are on the Public Suffix List, so the web app and the API are different _sites_ to the browser. The `SameSite=Strict` session cookie (ADR-0008) would never be sent on the app's API calls, and sign-in would not stick.

Proxying through Vercel makes every API call same-origin. The cookie keeps `SameSite=Strict` and stays a first-party cookie, so third-party cookie blocking does not affect it. CORS stops mattering too.

## What this rules out

- `SameSite=None` cookies across sites: they lose CSRF protection and are blocked by Safari and by Chrome's third-party cookie restrictions.
- A custom domain shared by app and API (`apex.in` / `api.apex.in`). This would also work, and is the natural move once Apex has a domain.
- Calling the Railway URL directly from the browser.

## Cost

Every API request takes an extra hop through Vercel's edge, which adds a little latency.

## Amendments

- 2026-10-30: The API moved from Railway to Render (ADR-0001). The rewrite now points at the `*.onrender.com` service. Nothing else changes: the API's host is still a different site from `*.vercel.app`.
