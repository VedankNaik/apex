# Deploying Apex

Where v1 runs (ADR-0001):

| Part        | Host                     | Config                           |
| ----------- | ------------------------ | -------------------------------- |
| Web app     | Vercel                   | `apps/web/vercel.json`           |
| API         | Render, free web service | `render.yaml`                    |
| Database    | Neon, free Postgres      | `DATABASE_URL` on Render         |
| GPX storage | Neon Object Storage      | `STORAGE_*` on Render (ADR-0007) |

The browser only ever talks to Vercel. Vercel proxies `/api/*` to Render (ADR-0010).

Commands below are for PowerShell, run from the repo root.

## 1. Database: Neon

Production uses the Neon project `apex` (`sweet-math-21920384`) in your personal organisation, `vedankn01@gmail.com`.

1. Create a Neon project in the **AWS Asia Pacific (Singapore)** region. Singapore is also where Render runs the API, and Neon offers Object Storage there.
2. Copy the **direct** connection string (not the pooled one). Change its query string to `?sslmode=verify-full`, which makes `pg` check the server's certificate.
3. Apply the migrations. The first one runs `CREATE EXTENSION postgis`.

   ```powershell
   $env:DATABASE_URL = 'postgresql://…neon.tech/neondb?sslmode=verify-full'
   pnpm --filter @apex/db db:migrate
   ```

Re-run step 3 after every release that adds a migration.

## 2. GPX storage: Neon Object Storage

Neon Object Storage speaks S3 at a branch-scoped endpoint, path-style. Public objects are served at `<endpoint>/<bucket>/<key>`, which is the API's default public URL, so `STORAGE_PUBLIC_URL` stays unset. The CLI is `npx neonctl`.

1. Create a public-read bucket on the project's main branch:

   ```powershell
   npx neonctl buckets create apex-gpx --access-level public_read --project-id <project-id>
   ```

2. Create a credential for the API. It prints `token_id` (goes in `STORAGE_ACCESS_KEY`) and `s3_secret_access_key` (goes in `STORAGE_SECRET_KEY`) once, so store them straight away:

   ```powershell
   npx neonctl credentials create --project-id <project-id> --name apex-api-storage --scope storage:read --scope storage:write
   ```

3. Get the endpoint (`STORAGE_ENDPOINT`) and region (`STORAGE_REGION`) into a file outside the repo, so `.env` isn't touched:

   ```powershell
   npx neonctl env pull --project-id <project-id> -e AWS_ENDPOINT_URL_S3,AWS_REGION --file storage.env
   ```

4. Add a CORS rule so the web app can fetch GPX files. The service worker can only keep a downloaded file for offline use if this rule allows it (ADR-0006, ADR-0007). The CLI has no CORS command, so use the S3 API (`PutBucketCors`, via the AWS SDK or CLI against the endpoint):

   ```json
   [
     {
       "AllowedOrigins": ["https://<app>.vercel.app"],
       "AllowedMethods": ["GET"],
       "AllowedHeaders": ["*"]
     }
   ]
   ```

## 3. Seed routes

Seeding writes the tag taxonomy and the seed routes, and uploads their GPX files to the bucket. It is safe to re-run.

```powershell
$env:DATABASE_URL = 'postgresql://…neon.tech/neondb?sslmode=verify-full'
$env:STORAGE_ENDPOINT = 'https://<branch-id>.storage.c-2.ap-southeast-1.aws.neon.tech'
$env:STORAGE_REGION = 'ap-southeast-1'
$env:STORAGE_ACCESS_KEY = '<token_id>'
$env:STORAGE_SECRET_KEY = '<s3_secret_access_key>'
$env:STORAGE_BUCKET = 'apex-gpx'
pnpm seed
```

## 4. API: Render

1. In Render, go to **New → Blueprint** and pick this repo. Render reads `render.yaml`.
2. Fill in the values the Blueprint asks for:
   - `DATABASE_URL`: from step 1.
   - `STORAGE_ACCESS_KEY` and `STORAGE_SECRET_KEY`: from step 2. `render.yaml` already sets the endpoint, region and bucket.
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   - `GOOGLE_CALLBACK_URL`: `https://<app>.vercel.app/api/v1/auth/google/callback`.
   - `FRONTEND_URL`: `https://<app>.vercel.app`.
   - `SENTRY_DSN`: optional.

   Render generates `JWT_SECRET` itself.

3. Deploy. Check that `https://<service>.onrender.com/api/v1/health` reports the database `up`.
4. Under **Settings → Deploy Hook**, copy the hook URL. Save it as the GitHub secret `RENDER_DEPLOY_HOOK_URL`. The `Deploy` workflow uses it.

## 5. Web app: Vercel

1. In `apps/web/vercel.json`, set the `/api/:path*` rewrite's destination to `https://<service>.onrender.com/api/:path*`, and commit it.
2. Deploy with the `Deploy` workflow, or with Vercel's Git integration and `apps/web` as the root directory.

## 6. Google sign-in

In Google Cloud Console, open the OAuth client and add both of these:

- `https://<app>.vercel.app/api/v1/auth/google/callback` as an authorized redirect URI.
- `https://<app>.vercel.app` as an authorized JavaScript origin.

## 7. Check it

- `https://<app>.vercel.app/api/v1/health` answers through the proxy.
- Sign in, upload a route, and download a GPX.
- Install the app on Chrome Android. It opens without a browser bar.

## Free-tier limits

- **Render:** the API sleeps after 15 idle minutes, so the next request waits for it to start, which can take up to a minute. Stored routes and map tiles still show while it wakes.
- **Neon:** compute suspends after 5 idle minutes and wakes on the next connection. The free plan has a monthly compute-hour budget. If the project runs out, the database is suspended until the next month. Watch usage in the Neon dashboard.
- **Neon egress:** GPX downloads and database traffic share the project's 5 GB a month. Object Storage holds up to 5 GB free.
