import { Controller, Res, UseFilters, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import type { Response } from 'express';
import { contract, type User } from '@apex/contracts';
import { frontendUrl } from '@api/config/env';
import { sessionTtlMs } from './auth.config';
import {
  clearedSessionCookieOptions,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from './auth.constants';
import { AuthService } from './auth.service';
import { CurrentGoogleProfile, CurrentUser } from './current-user.decorator';
import { GoogleConsentGuard, GoogleOAuthGuard } from './google-oauth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OAuthFailureFilter } from './oauth-failure.filter';
import { returnPathFromState } from './oauth-state';
import { OAuthStateGuard } from './oauth-state.guard';
import type { GoogleProfile } from './auth.types';

// Paths come from the contract, so the controller itself is unprefixed.
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * The guard hijacks this request and redirects to Google's consent screen, so
   * the handler body never runs.
   */
  @TsRestHandler(contract.auth.google)
  @UseGuards(GoogleConsentGuard)
  google() {
    return tsRestHandler(contract.auth.google, () => {
      throw new Error('GoogleOAuthGuard should have redirected');
    });
  }

  /**
   * Answers with a redirect rather than a body: the rider's browser is sitting
   * on this URL, so the session cookie is set on the way back to the frontend.
   */
  @TsRestHandler(contract.auth.googleCallback)
  @UseGuards(OAuthStateGuard, GoogleOAuthGuard)
  @UseFilters(OAuthFailureFilter)
  googleCallback(
    @CurrentGoogleProfile() profile: GoogleProfile,
    @Res({ passthrough: true }) res: Response,
  ) {
    return tsRestHandler(contract.auth.googleCallback, async ({ query }) => {
      const user = await this.authService.upsertFromGoogle(profile);
      const token = this.authService.issueSessionToken(user);

      res.cookie(
        SESSION_COOKIE_NAME,
        token,
        sessionCookieOptions(sessionTtlMs()),
      );
      res.location(
        new URL(returnPathFromState(query.state), frontendUrl()).toString(),
      );
      return { status: 302, body: undefined };
    });
  }

  @TsRestHandler(contract.auth.me)
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: User) {
    return tsRestHandler(contract.auth.me, () =>
      Promise.resolve({ status: 200, body: { data: user } }),
    );
  }

  /**
   * Unguarded on purpose — an expired or already-cleared session should still
   * leave the browser with no cookie rather than a 401 the frontend must handle.
   */
  @TsRestHandler(contract.auth.logout)
  logout(@Res({ passthrough: true }) res: Response) {
    return tsRestHandler(contract.auth.logout, () => {
      res.clearCookie(SESSION_COOKIE_NAME, clearedSessionCookieOptions());
      return Promise.resolve({
        status: 200,
        body: { data: { success: true } },
      });
    });
  }
}
