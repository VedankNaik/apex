import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { User } from '@apex/contracts';
import { frontendUrl } from '@api/config/env';
import { sessionTtlMs } from './auth.config';
import {
  clearedSessionCookieOptions,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from './auth.constants';
import { AuthService } from './auth.service';
import { CurrentGoogleProfile, CurrentUser } from './current-user.decorator';
import { GoogleOAuthGuard } from './google-oauth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OAuthFailureFilter } from './oauth-failure.filter';
import type { GoogleProfile } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * The guard hijacks this request and redirects to Google's consent screen, so
   * the handler body never runs.
   */
  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  google(): void {}

  /**
   * Answers with a redirect rather than a body: the rider's browser is sitting
   * on this URL, so the session cookie is set on the way back to the frontend.
   */
  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  @UseFilters(OAuthFailureFilter)
  async googleCallback(
    @CurrentGoogleProfile() profile: GoogleProfile,
    @Res() res: Response,
  ): Promise<void> {
    const user = await this.authService.upsertFromGoogle(profile);
    const token = this.authService.issueSessionToken(user);

    res.cookie(
      SESSION_COOKIE_NAME,
      token,
      sessionCookieOptions(sessionTtlMs()),
    );
    res.redirect(new URL('/', frontendUrl()).toString());
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: User): { data: User } {
    return { data: user };
  }

  /**
   * Unguarded on purpose — an expired or already-cleared session should still
   * leave the browser with no cookie rather than a 401 the frontend must handle.
   */
  @Post('logout')
  // Nest answers POST with 201 by default; the contract declares 200.
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response): {
    data: { success: true };
  } {
    res.clearCookie(SESSION_COOKIE_NAME, clearedSessionCookieOptions());
    return { data: { success: true } };
  }
}
