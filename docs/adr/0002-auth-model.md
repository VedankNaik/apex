# ADR-0002: Auth Model

**Status:** Accepted

## Decision

- **Browsing routes:** no account required
- **Uploading routes:** Google OAuth login required
- **Provider:** Google — riders already have Google accounts, no password friction

## Rationale

Maximum discovery surface (anonymous browsing) lowers the barrier to first value. Requiring login only at the contribution step protects against spam while keeping the read path frictionless. Google OAuth is the lowest-friction option for the target audience (Indian riders, predominantly Android users with Google accounts).

## What this rules out

- Email/password auth (more friction, more maintenance)
- Requiring login to browse (harms growth)
- Open anonymous uploads (spam risk)
