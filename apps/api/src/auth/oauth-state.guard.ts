import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  clearedOAuthStateCookieOptions,
  OAUTH_STATE_COOKIE_NAME,
} from './auth.constants';
import { stateMatchesNonce } from './oauth-state';

/**
 * Runs ahead of `GoogleOAuthGuard` on the callback, so a callback this browser
 * never started is refused before its code is exchanged with Google.
 */
@Injectable()
export class OAuthStateGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const cookies = req.cookies as Record<string, string> | undefined;

    // Single use, so it is spent whether or not it matches.
    http
      .getResponse<Response>()
      .clearCookie(OAUTH_STATE_COOKIE_NAME, clearedOAuthStateCookieOptions());

    if (
      !stateMatchesNonce(req.query.state, cookies?.[OAUTH_STATE_COOKIE_NAME])
    ) {
      throw new ForbiddenException(
        'OAuth state was not issued to this browser',
      );
    }
    return true;
  }
}
