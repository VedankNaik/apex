import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, type Profile } from 'passport-google-oauth20';
import { GOOGLE_STRATEGY } from './auth.constants';
import {
  googleCallbackUrl,
  googleClientId,
  googleClientSecret,
} from './auth.config';
import type { GoogleProfile } from './auth.types';

@Injectable()
export class GoogleStrategy extends PassportStrategy(
  Strategy,
  GOOGLE_STRATEGY,
) {
  constructor() {
    super({
      clientID: googleClientId(),
      clientSecret: googleClientSecret(),
      callbackURL: googleCallbackUrl(),
      // Apex only ever needs an identity — no Drive, Calendar or offline access.
      scope: ['email', 'profile'],
    });
  }

  /** Reduces Google's profile to the four fields `users` stores. */
  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): GoogleProfile {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      throw new UnauthorizedException('Google account has no email address');
    }

    return {
      googleId: profile.id,
      name: profile.displayName,
      email,
      avatarUrl: profile.photos?.[0]?.value ?? null,
    };
  }
}
