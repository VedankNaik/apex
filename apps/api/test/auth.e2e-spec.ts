import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { users } from '@apex/db';
import type { User } from '@apex/contracts';
import { GoogleOAuthGuard } from '@api/auth/google-oauth.guard';
import type { GoogleProfile } from '@api/auth/auth.types';
import { GuardedFixtureModule } from './support/guarded-fixture.module';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** `expect.any(String)` typed so it can sit inside a strictly-typed literal. */
const ANY_STRING = expect.any(String) as unknown as string;

/** The profile the stubbed Google guard hands to the callback handler. */
const RIDER: GoogleProfile = {
  googleId: 'google-oauth2|108134',
  name: 'Anaya Deshpande',
  email: 'anaya@example.com',
  avatarUrl: 'https://lh3.googleusercontent.com/a/anaya',
};

describe('Auth', () => {
  let ctx: TestContext;
  /** What the stubbed Google guard resolves on the next callback. */
  let googleProfile: GoogleProfile = RIDER;
  /**
   * A second app whose Google guard is stubbed. The real guard performs the
   * token exchange with Google, which no offline test can do — so the seam is
   * "the guard resolved a profile", and everything after it is under test.
   */
  let oauthCtx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp({ imports: [GuardedFixtureModule] });
    oauthCtx = await createTestApp({
      customize: (builder) =>
        builder.overrideGuard(GoogleOAuthGuard).useValue({
          canActivate: (context: ExecutionContext) => {
            context.switchToHttp().getRequest<{ user?: GoogleProfile }>().user =
              googleProfile;
            return true;
          },
        }),
    });
  });

  afterAll(async () => {
    await ctx.close();
    await oauthCtx.close();
  });

  beforeEach(async () => {
    googleProfile = RIDER;
    await resetDatabase(ctx.db);
  });

  describe('GET /auth/google', () => {
    it('redirects to the Google consent screen', async () => {
      const response = await request(ctx.app.getHttpServer()).get(
        '/api/v1/auth/google',
      );

      expect(response.status).toBe(302);

      const target = new URL(response.headers.location);
      expect(target.origin + target.pathname).toBe(
        'https://accounts.google.com/o/oauth2/v2/auth',
      );
      expect(target.searchParams.get('response_type')).toBe('code');
      expect(target.searchParams.get('scope')).toBe('email profile');
      expect(target.searchParams.get('redirect_uri')).toBe(
        'http://localhost:3000/api/v1/auth/google/callback',
      );
      expect(target.searchParams.has('state')).toBe(false);
    });

    it('carries the page to return to through Google as the OAuth state', async () => {
      const response = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/google')
        .query({ returnTo: '/routes/4b0c?from=map' });

      const target = new URL(response.headers.location);
      expect(target.searchParams.get('state')).toBe('/routes/4b0c?from=map');
    });
  });

  describe('GET /auth/google/callback', () => {
    it('creates the rider, sets the session cookie and redirects to the frontend', async () => {
      const response = await request(oauthCtx.app.getHttpServer()).get(
        '/api/v1/auth/google/callback?code=valid-authorization-code',
      );

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('http://localhost:5173/');

      const cookie = sessionCookie(response);
      expect(cookie).toMatch(/^apex_session=[^;]+/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain('Path=/');

      const rows = await ctx.db
        .select()
        .from(users)
        .where(eq(users.googleId, RIDER.googleId));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        name: RIDER.name,
        email: RIDER.email,
        avatarUrl: RIDER.avatarUrl,
      });
    });

    it('signs a returning rider back into the same account', async () => {
      await signIn();
      const [before] = await ctx.db
        .select()
        .from(users)
        .where(eq(users.googleId, RIDER.googleId));

      googleProfile = { ...RIDER, name: 'Anaya D.', avatarUrl: null };
      await signIn();

      const rows = await ctx.db
        .select()
        .from(users)
        .where(eq(users.googleId, RIDER.googleId));
      expect(rows).toHaveLength(1);
      // Same row, so routes uploaded on the first visit stay attached.
      expect(rows[0].id).toBe(before.id);
      expect(rows[0]).toMatchObject({ name: 'Anaya D.', avatarUrl: null });
    });

    it('lands the rider back on the page they signed in from', async () => {
      const response = await request(oauthCtx.app.getHttpServer())
        .get('/api/v1/auth/google/callback')
        .query({ code: 'valid-authorization-code', state: '/upload?draft=1' });

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe(
        'http://localhost:5173/upload?draft=1',
      );
    });

    it.each([
      ['another origin', 'https://evil.example/upload'],
      ['a protocol-relative URL', '//evil.example/upload'],
      ['a backslashed host', '/\\evil.example/upload'],
      ['a relative path', 'upload'],
    ])('lands the rider on the map when the state is %s', async (_, state) => {
      const response = await request(oauthCtx.app.getHttpServer())
        .get('/api/v1/auth/google/callback')
        .query({ code: 'valid-authorization-code', state });

      expect(response.headers.location).toBe('http://localhost:5173/');
    });

    it('redirects back to the frontend when the rider denies consent', async () => {
      // The rider's browser is sitting on this URL, so an error envelope would
      // render as raw JSON in the tab. Failures come back as a query param.
      const response = await request(ctx.app.getHttpServer()).get(
        '/api/v1/auth/google/callback?error=access_denied',
      );

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe(
        'http://localhost:5173/?auth_error=google',
      );
      expect(sessionCookie(response)).toBeUndefined();
    });
  });

  describe('GET /auth/me', () => {
    it('returns the signed-in rider when the session cookie is valid', async () => {
      const cookie = await signIn();

      const response = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Cookie', cookie);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        data: {
          id: ANY_STRING,
          name: RIDER.name,
          email: RIDER.email,
          avatarUrl: RIDER.avatarUrl,
        },
      });
      // `google_id` is an internal join key — it must never reach a client.
      expect(bodyOf<{ data: User }>(response).data).not.toHaveProperty(
        'googleId',
      );
    });

    it('rejects a rider whose session cookie has expired', async () => {
      await signIn();
      const [rider] = await ctx.db
        .select()
        .from(users)
        .where(eq(users.googleId, RIDER.googleId));

      const expired = ctx.app
        .get(JwtService)
        .sign({ sub: rider.id }, { expiresIn: '-1s' });

      const response = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Cookie', `apex_session=${expired}`);

      expect(response.status).toBe(401);
    });

    it('rejects a rider with no session cookie', async () => {
      const response = await request(ctx.app.getHttpServer()).get(
        '/api/v1/auth/me',
      );

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: { code: 'UNAUTHORIZED', message: ANY_STRING },
      });
    });
  });

  describe('POST /auth/logout', () => {
    it('clears the session cookie', async () => {
      const cookie = await signIn();

      const response = await request(ctx.app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Cookie', cookie);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: { success: true } });

      const cleared = sessionCookie(response);
      expect(cleared).toMatch(/^apex_session=;/);
      expect(cleared).toContain('HttpOnly');

      // The cleared cookie is what the browser sends next — it must not authenticate.
      const after = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Cookie', 'apex_session=');
      expect(after.status).toBe(401);
    });
  });

  describe('JwtAuthGuard in another module', () => {
    it('protects a handler in a module that only imports AuthModule', async () => {
      const anonymous = await request(ctx.app.getHttpServer()).get(
        '/api/v1/fixture/contributor-only',
      );
      expect(anonymous.status).toBe(401);

      const cookie = await signIn();
      const contributor = await request(ctx.app.getHttpServer())
        .get('/api/v1/fixture/contributor-only')
        .set('Cookie', cookie);

      expect(contributor.status).toBe(200);
      expect(bodyOf<{ data: { id: string } }>(contributor).data.id).toEqual(
        ANY_STRING,
      );
    });
  });

  /** Runs the OAuth callback and returns the `Set-Cookie` value it issued. */
  async function signIn(): Promise<string> {
    const response = await request(oauthCtx.app.getHttpServer()).get(
      '/api/v1/auth/google/callback?code=valid-authorization-code',
    );
    const cookie = sessionCookie(response);
    if (!cookie) {
      throw new Error('OAuth callback issued no session cookie');
    }
    return cookie;
  }
});

/** The single `Set-Cookie` header a response carries, or `undefined` if it set none. */
function sessionCookie(response: request.Response): string | undefined {
  const header = response.headers['set-cookie'] as
    string | string[] | undefined;
  if (!header) return undefined;
  return Array.isArray(header) ? header[0] : header;
}

/** Supertest types `body` as `any`; this is where that stops. */
function bodyOf<T>(response: request.Response): T {
  return response.body as T;
}
