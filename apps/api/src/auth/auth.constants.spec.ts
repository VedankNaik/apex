import {
  clearedSessionCookieOptions,
  sessionCookieOptions,
} from './auth.constants';

/**
 * `Secure` is the one cookie attribute ADR-0008 requires that the integration
 * suite can't observe: it is off on localhost by design, and supertest never
 * runs the app with `NODE_ENV=production`. Asserted here instead.
 */
describe('session cookie options', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('is httpOnly and SameSite=Strict, and carries the given lifetime', () => {
    expect(sessionCookieOptions(604_800_000)).toEqual({
      httpOnly: true,
      sameSite: 'strict',
      secure: false,
      path: '/',
      maxAge: 604_800_000,
    });
  });

  it('sets Secure in production', () => {
    process.env.NODE_ENV = 'production';

    expect(sessionCookieOptions(1_000).secure).toBe(true);
    expect(clearedSessionCookieOptions().secure).toBe(true);
  });

  it('drops Secure outside production, so localhost over plain HTTP still works', () => {
    process.env.NODE_ENV = 'development';

    expect(sessionCookieOptions(1_000).secure).toBe(false);
  });

  /** `clearCookie` only removes a cookie whose attributes match the ones it was set with. */
  it('clears with the same attributes it set, minus the lifetime', () => {
    const { maxAge, ...set } = sessionCookieOptions(1_000);

    expect(clearedSessionCookieOptions()).toEqual(set);
    expect(maxAge).toBe(1_000);
  });
});
