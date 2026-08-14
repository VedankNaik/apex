import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GOOGLE_STRATEGY } from './auth.constants';

/**
 * Drives the Google side of the handshake: on `/auth/google` it redirects to
 * the consent screen, and on `/auth/google/callback` it exchanges the code and
 * leaves the resolved profile on `req.user`.
 */
@Injectable()
export class GoogleOAuthGuard extends AuthGuard(GOOGLE_STRATEGY) {}
