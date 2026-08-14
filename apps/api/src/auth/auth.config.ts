import { requireEnv } from '@api/config/env';

/**
 * Auth secrets, read lazily so a fresh clone can run `pnpm test` without Google
 * credentials while production still refuses to boot without them.
 */

export function jwtSecret(): string {
  return requireEnv('JWT_SECRET', 'apex-development-jwt-secret');
}

/**
 * Session lifetime in milliseconds. The token's `exp` and the cookie's `maxAge`
 * both come from here so a rider's cookie can't outlive the JWT inside it.
 */
export function sessionTtlMs(): number {
  return parseDuration(process.env.JWT_EXPIRES_IN ?? '7d');
}

/** The same lifetime in seconds, which is what `jsonwebtoken` wants for `expiresIn`. */
export function sessionTtlSeconds(): number {
  return Math.floor(sessionTtlMs() / 1000);
}

export function googleClientId(): string {
  return requireEnv('GOOGLE_CLIENT_ID', 'development-google-client-id');
}

export function googleClientSecret(): string {
  return requireEnv('GOOGLE_CLIENT_SECRET', 'development-google-client-secret');
}

export function googleCallbackUrl(): string {
  return (
    process.env.GOOGLE_CALLBACK_URL ??
    'http://localhost:3000/api/v1/auth/google/callback'
  );
}

const UNITS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/** Accepts the `jsonwebtoken` shorthand Apex uses (`7d`, `12h`, `900s`) and bare milliseconds. */
function parseDuration(value: string): number {
  const match = /^(\d+)([smhd])?$/.exec(value.trim());
  if (!match) {
    throw new Error(
      `JWT_EXPIRES_IN must look like "7d", "12h", "900s" or a millisecond count — got "${value}"`,
    );
  }
  const [, amount, unit] = match;
  return Number(amount) * (unit ? UNITS[unit] : 1);
}
