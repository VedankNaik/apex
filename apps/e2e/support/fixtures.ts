import { randomUUID } from 'node:crypto';
import { test as base, expect, type BrowserContext } from '@playwright/test';
import { createDatabase, createPool, users } from '@apex/db';
import { sign } from 'jsonwebtoken';
import { E2E_DATABASE_URL, JWT_SECRET, STORAGE_ORIGIN, WEB_ORIGIN } from './env';

/** Name of the httpOnly session cookie (`SESSION_COOKIE_NAME` in `apps/api`). */
const SESSION_COOKIE_NAME = 'apex_session';

/** A transparent 1×1 PNG, standing in for every map tile. */
const BLANK_TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export interface Member {
  id: string;
  name: string;
}

interface Fixtures {
  /** Fakes the map tiles and fails the test on any request that leaves the app. */
  isolatedNetwork: void;
  /** A new contributor, already signed in: the browser holds their session cookie. */
  member: Member;
}

export const test = base.extend<Fixtures>({
  isolatedNetwork: [
    async ({ context }, use) => {
      const blocked: string[] = [];
      await context.route('**/*', async (route) => {
        const { origin, hostname } = new URL(route.request().url());
        if (origin === WEB_ORIGIN || origin === STORAGE_ORIGIN) return route.fallback();
        if (hostname === 'tile.openstreetmap.org') {
          return route.fulfill({
            contentType: 'image/png',
            headers: { 'access-control-allow-origin': '*' },
            body: BLANK_TILE,
          });
        }
        blocked.push(route.request().url());
        return route.abort();
      });

      await use();

      expect(blocked, 'requests to hosts outside the app').toEqual([]);
    },
    { auto: true },
  ],

  member: async ({ context }, use) => {
    await use(await signInNewMember(context));
  },
});

export { expect };

/**
 * Signs the browser in as a brand-new contributor, replacing whoever was
 * signed in: for a journey that needs a second rider after the `member`.
 */
export async function signInNewMember(context: BrowserContext): Promise<Member> {
  const member = await createMember();
  // Signed as the API signs it, with the secret it was started with; Google is never involved.
  const token = sign({ sub: member.id }, JWT_SECRET, { expiresIn: '1h' });
  await context.addCookies([
    {
      name: SESSION_COOKIE_NAME,
      value: token,
      url: WEB_ORIGIN,
      httpOnly: true,
      sameSite: 'Strict',
    },
  ]);
  return member;
}

/** Signs the browser out, as if the rider had never signed in. */
export async function signOut(context: BrowserContext): Promise<void> {
  await context.clearCookies({ name: SESSION_COOKIE_NAME });
}

/** Inserts a contributor straight into the database; each test gets their own. */
async function createMember(): Promise<Member> {
  const unique = randomUUID();
  const name = `Test Rider ${unique.slice(0, 8)}`;
  const pool = createPool(E2E_DATABASE_URL, { min: 0, max: 1 });
  try {
    const [{ id }] = await createDatabase(pool)
      .insert(users)
      .values({ googleId: `e2e-${unique}`, name, email: `${unique}@e2e.invalid` })
      .returning({ id: users.id });
    return { id, name };
  } finally {
    await pool.end();
  }
}
