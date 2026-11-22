/**
 * Environment reads shared across modules. Auth-only settings live in
 * `auth/auth.config.ts`; what lands here is what more than one module reads, so
 * the fallbacks can't drift apart between the CORS allowlist and the OAuth
 * redirect.
 */

/** Origin the PWA is served from — the only origin CORS lets send credentials. */
export function frontendUrl(): string {
  return process.env.FRONTEND_URL ?? 'http://localhost:5173';
}

/**
 * Names Apex to outside data providers. Nominatim refuses the stock User-Agent
 * an HTTP library sends, and Overpass asks apps to identify themselves
 * (ADR-0012).
 */
export function providerUserAgent(): string {
  return `Apex (+${frontendUrl()})`;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * Reads a required secret. A local machine or the test harness may fall back to
 * a placeholder so a fresh clone can run `pnpm test` without real Google
 * credentials. Anywhere else — production, staging, a preview deploy, or a
 * container that forgot to set `NODE_ENV` — a missing value is a
 * misconfiguration worth crashing the boot for, because the alternative is
 * signing real sessions with a constant that is committed to this repo.
 */
export function requireEnv(name: string, developmentFallback: string): string {
  const value = process.env[name];
  if (value) return value;

  if (!allowsPlaceholderSecrets()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return developmentFallback;
}

function allowsPlaceholderSecrets(): boolean {
  return (
    process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'
  );
}
