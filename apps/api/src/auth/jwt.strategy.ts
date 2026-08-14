import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { JWT_STRATEGY, SESSION_COOKIE_NAME } from './auth.constants';
import { jwtSecret } from './auth.config';
import { AuthService } from './auth.service';
import type { AuthenticatedUser, JwtPayload } from './auth.types';

/** Pulls the JWT out of the httpOnly cookie — never an `Authorization` header (ADR-0008). */
function fromSessionCookie(req: Request): string | null {
  const cookies = req.cookies as Record<string, string> | undefined;
  return cookies?.[SESSION_COOKIE_NAME] ?? null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, JWT_STRATEGY) {
  constructor(private readonly authService: AuthService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromSessionCookie]),
      ignoreExpiration: false,
      secretOrKey: jwtSecret(),
    });
  }

  /**
   * Re-reads the rider on every request rather than trusting claims baked into
   * the token, so a renamed or deleted account takes effect immediately.
   */
  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.authService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('Session no longer valid');
    }
    return user;
  }
}
