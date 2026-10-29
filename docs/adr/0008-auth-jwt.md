# ADR-0008: Auth — httpOnly Cookie JWT

**Status:** Accepted

## Decision

JWT issued as an `httpOnly`, `SameSite=Strict`, `Secure` cookie after Google OAuth callback.

## Flow

1. Frontend redirects to `GET /auth/google?returnTo=<page>`. NestJS sets a short-lived `apex_oauth_state` nonce cookie (`SameSite=Lax`, so it survives Google's cross-site redirect back) and sends Google the OAuth `state` `<nonce>.<returnTo>`.
2. NestJS Passport.js handles Google OAuth exchange. Before that, the callback refuses any `state` whose nonce doesn't match the cookie (login CSRF), and spends the cookie.
3. On success, NestJS sets httpOnly cookie containing JWT, redirects to `returnTo` on the frontend (only a path on the frontend's own origin; anything else lands on `/`)
4. All subsequent API requests send cookie automatically — no manual token management in JS
5. `GET /auth/me` returns current user (guarded by `JwtAuthGuard`)
6. Logout: `POST /auth/logout` clears the cookie server-side

## Rationale

PWA runs in the browser. httpOnly cookie is invisible to JavaScript — XSS cannot steal the token. `SameSite=Strict` blocks CSRF from cross-origin requests. Storing JWT in localStorage is an XSS risk with no upside for a browser-based PWA.

The frontend reaches the API on its own origin through a Vercel rewrite (ADR-0010), which is what lets a `SameSite=Strict` cookie work without a shared custom domain.

## What this rules out

- localStorage + Authorization header (XSS risk)
- SessionStorage (cleared on tab close, bad UX for a PWA)
- Refresh token rotation in v1 (add later if session length becomes a concern)
