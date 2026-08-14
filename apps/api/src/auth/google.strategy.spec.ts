import { UnauthorizedException } from '@nestjs/common';
import type { Profile } from 'passport-google-oauth20';
import { GoogleStrategy } from './google.strategy';

/**
 * The integration suite stubs `GoogleOAuthGuard`, because no offline test can
 * perform the token exchange with Google. That leaves this mapping — the one
 * piece of the exchange Apex actually owns — with nothing covering it, so it is
 * tested directly.
 */
describe('GoogleStrategy.validate', () => {
  const strategy = new GoogleStrategy();

  function profile(overrides: Partial<Profile> = {}): Profile {
    return {
      id: '108134',
      displayName: 'Anaya Deshpande',
      emails: [{ value: 'anaya@example.com', verified: 'true' }],
      photos: [{ value: 'https://lh3.googleusercontent.com/a/anaya' }],
      ...overrides,
    } as Profile;
  }

  it('reduces a Google profile to the fields `users` stores', () => {
    expect(
      strategy.validate('access-token', 'refresh-token', profile()),
    ).toEqual({
      googleId: '108134',
      name: 'Anaya Deshpande',
      email: 'anaya@example.com',
      avatarUrl: 'https://lh3.googleusercontent.com/a/anaya',
    });
  });

  it('treats a missing photo as no avatar rather than undefined', () => {
    const result = strategy.validate(
      'access-token',
      'refresh-token',
      profile({ photos: [] }),
    );

    expect(result.avatarUrl).toBeNull();
  });

  it('refuses a Google account with no email address', () => {
    expect(() =>
      strategy.validate(
        'access-token',
        'refresh-token',
        profile({ emails: [] }),
      ),
    ).toThrow(UnauthorizedException);
  });
});
