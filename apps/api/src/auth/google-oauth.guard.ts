import { Injectable, type ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { GOOGLE_STRATEGY } from './auth.constants';
import { returnPath } from './return-path';

/**
 * Drives the Google side of the handshake: on `/auth/google` it redirects to
 * the consent screen, and on `/auth/google/callback` it exchanges the code and
 * leaves the resolved profile on `req.user`.
 */
@Injectable()
export class GoogleOAuthGuard extends AuthGuard(GOOGLE_STRATEGY) {
  /**
   * Hands `?returnTo` to Google as the OAuth `state`, which Google echoes back
   * to the callback. The strategy keeps no state store, so passport passes the
   * value through untouched rather than checking it against a session.
   */
  getAuthenticateOptions(context: ExecutionContext) {
    const { returnTo } = context.switchToHttp().getRequest<Request>().query;
    return returnTo === undefined ? undefined : { state: returnPath(returnTo) };
  }
}
