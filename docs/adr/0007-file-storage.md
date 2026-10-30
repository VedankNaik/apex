# ADR-0007: File Storage — Cloudflare R2 + MinIO

**Status:** Accepted

## Decision

- **Production:** Cloudflare R2 — S3-compatible, 10GB free tier, no egress fees
- **Development:** MinIO in Docker Compose — S3-compatible, identical API to R2

Backend uses the AWS S3 SDK pointed at R2 (prod) or MinIO (dev) via environment variable. Zero code change between environments.

## Docker Compose (dev)

```yaml
services:
  db:
    image: postgis/postgis:16-3.4
    environment:
      POSTGRES_DB: apex
      POSTGRES_USER: apex
      POSTGRES_PASSWORD: apex
    ports:
      - '5432:5432'

  storage:
    image: minio/minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports:
      - '9000:9000'
      - '9001:9001'
```

## Rationale

GPX files are small (tens of KB each). R2's 10GB free tier covers thousands of files. S3-compatible API means the storage interface is abstracted — swap to AWS S3 later with only an env var change. MinIO in Docker gives identical local dev behaviour without needing a cloud account during development.

## What this rules out

- Supabase Storage (1GB free, less headroom)
- Local filesystem on Railway (not persistent across deploys)
- AWS S3 directly (requires AWS account; R2 is cheaper and egress-free)

## Amendments

- 2026-10-30: The web app fetches GPX files from storage so the service worker can cache them (ADR-0006). That is a cross-origin read, so the R2 bucket needs a CORS rule allowing `GET` from the app's origin. MinIO allows all origins by default. Without the rule, the download falls back to a plain link and isn't kept for offline use.
- 2026-10-30: Production storage is Neon Object Storage, not R2. R2 needs a card on file even for its free tier, and Neon's free plan includes 5 GB of S3-compatible storage in the same project as the database, with no card. It is S3-compatible, path-style only (which the client already uses), and serves a `public_read` bucket at `<endpoint>/<bucket>/<key>`, so no code changed. CORS and `Content-Disposition` work as above. Costs: no CDN, and downloads count toward the project's 5 GB monthly egress, shared with the database. GPX files are a few KB each, so that's ample for v1. Setup is in `docs/deploy.md`.
