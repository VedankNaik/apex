import { Injectable, type ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import {
  GOOGLE_STRATEGY,
  OAUTH_STATE_COOKIE_NAME,
  oauthStateCookieOptions,
} from './auth.constants';
import { issueOAuthState } from './oauth-state';

/**
 * Drives the Google side of the handshake: on `/auth/google/callback` it
 * exchanges the code and leaves the resolved profile on `req.user`.
 */
@Injectable()
export class GoogleOAuthGuard extends AuthGuard(GOOGLE_STRATEGY) {}

/**
 * On `/auth/google`: redirects to Google's consent screen with an OAuth `state`
 * carrying a fresh nonce and `?returnTo`, and sets the same nonce as a cookie
 * for the callback to check. The strategy keeps no state store, so passport
 * hands the state to Google untouched.
 */
@Injectable()
export class GoogleConsentGuard extends GoogleOAuthGuard {
  getAuthenticateOptions(context: ExecutionContext) {
    const http = context.switchToHttp();
    const { nonce, state } = issueOAuthState(
      http.getRequest<Request>().query.returnTo,
    );
    http
      .getResponse<Response>()
      .cookie(OAUTH_STATE_COOKIE_NAME, nonce, oauthStateCookieOptions());
    return { state };
  }
}
