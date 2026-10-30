# Deploying Apex

Where v1 runs (ADR-0001):

| Part        | Host                     | Config                           |
| ----------- | ------------------------ | -------------------------------- |
| Web app     | Vercel                   | `apps/web/vercel.json`           |
| API         | Render, free web service | `render.yaml`                    |
| Database    | Neon, free Postgres      | `DATABASE_URL` on Render         |
| GPX storage | Cloudflare R2            | `STORAGE_*` on Render (ADR-0007) |

The browser only ever talks to Vercel. Vercel proxies `/api/*` to Render (ADR-0010).

Commands below are for PowerShell, run from the repo root.

## 1. Database: Neon

1. Create a Neon project in the **AWS Asia Pacific (Singapore)** region. Singapore is also where Render runs the API.
2. Copy the **direct** connection string (not the pooled one). Change its query string to `?sslmode=verify-full`, which makes `pg` check the server's certificate.
3. Apply the migrations. The first one runs `CREATE EXTENSION postgis`.

   ```powershell
   $env:DATABASE_URL = 'postgresql://…neon.tech/neondb?sslmode=verify-full'
   pnpm --filter @apex/db db:migrate
   ```

Re-run step 3 after every release that adds a migration.

## 2. GPX storage: R2

1. Create the bucket `apex-gpx`, and turn on public access (its `r2.dev` domain or a custom one). The public domain is `STORAGE_PUBLIC_URL`.
2. Add a CORS rule so the web app can fetch GPX files. The service worker can only keep a downloaded file for offline use if this rule allows it (ADR-0006, ADR-0007):

   ```json
   [{ "AllowedOrigins": ["https://<app>.vercel.app"], "AllowedMethods": ["GET"] }]
   ```

3. Create an R2 API token with read and write access to the bucket. Its key pair goes in `STORAGE_ACCESS_KEY` and `STORAGE_SECRET_KEY`. The S3 endpoint `https://<account-id>.r2.cloudflarestorage.com` goes in `STORAGE_ENDPOINT`.

## 3. Seed routes

Seeding writes the tag taxonomy and the seed routes, and uploads their GPX files to R2. It is safe to re-run.

```powershell
$env:DATABASE_URL = 'postgresql://…neon.tech/neondb?sslmode=verify-full'
$env:STORAGE_ENDPOINT = 'https://<account-id>.r2.cloudflarestorage.com'
$env:STORAGE_ACCESS_KEY = '…'
$env:STORAGE_SECRET_KEY = '…'
$env:STORAGE_BUCKET = 'apex-gpx'
$env:STORAGE_PUBLIC_URL = 'https://pub-….r2.dev'
pnpm seed
```

## 4. API: Render

1. In Render, go to **New → Blueprint** and pick this repo. Render reads `render.yaml`.
2. Fill in the values the Blueprint asks for:
   - `DATABASE_URL`: from step 1.
   - `STORAGE_*`: from step 2.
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
