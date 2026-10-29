import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { currentUser, failedSignInLanding, signInUrl } from '@/lib/auth';

const ANAYA = {
  id: '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f',
  name: 'Anaya Deshpande',
  email: 'anaya@example.com',
  avatarUrl: 'https://lh3.googleusercontent.com/a/anaya',
};

const headers = new Headers();

describe('currentUser', () => {
  it('is the signed-in rider when the session is valid', () => {
    expect(currentUser({ status: 200, body: { data: ANAYA }, headers })).toEqual(ANAYA);
  });

  it('is null for a rider who is not signed in', () => {
    const body = { error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } };
    expect(currentUser({ status: 401, body, headers })).toBeNull();
  });

  it('throws when the API fails', () => {
    expect(() => currentUser({ status: 500, body: null, headers })).toThrow(ApiError);
  });
});

describe('signInUrl', () => {
  it('starts the Google sign-in, asking to come back to the given page', () => {
    expect(signInUrl('/routes/4b0c?from=map')).toBe(
      'http://localhost:3000/api/v1/auth/google?returnTo=%2Froutes%2F4b0c%3Ffrom%3Dmap',
    );
  });
});

describe('failedSignInLanding', () => {
  it('is the page to show, minus the failure flag, when sign-in failed', () => {
    expect(failedSignInLanding('http://localhost:5173/?auth_error=google&lat=15.5#top')).toBe(
      '/?lat=15.5#top',
    );
  });

  it('is null for any other page load', () => {
    expect(failedSignInLanding('http://localhost:5173/upload?lat=15.5')).toBeNull();
  });
});
