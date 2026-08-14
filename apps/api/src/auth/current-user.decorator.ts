import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser, GoogleProfile } from './auth.types';

/**
 * The rider the guard resolved. Only meaningful behind `JwtAuthGuard` — without
 * it there is nothing on the request to read.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.user as AuthenticatedUser;
  },
);

/**
 * The Google profile `GoogleOAuthGuard` resolved. Distinct from `CurrentUser`
 * because at this point in the flow there is no Apex account yet — only what
 * Google told us about the rider.
 */
export const CurrentGoogleProfile = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): GoogleProfile => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.user as unknown as GoogleProfile;
  },
);
