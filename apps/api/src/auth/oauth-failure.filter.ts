import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Response } from 'express';
import { AUTH_ERROR_PARAM } from '@apex/contracts';
import { frontendUrl } from '@api/config/env';

/**
 * Scoped to the OAuth callback. The rider's browser is sitting on that URL, so
 * the global filter's `{ error: { code, message } }` envelope would render as
 * raw JSON in the tab. Send them home with a flag the PWA can read instead.
 *
 * The flag is deliberately generic — Google's own `error` value is not echoed
 * back into a URL the frontend renders.
 */
@Catch()
export class OAuthFailureFilter implements ExceptionFilter {
  private readonly logger = new Logger(OAuthFailureFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    // A denied consent is an expected outcome; anything else is a real fault
    // that would otherwise vanish behind the redirect.
    if (exception instanceof Error && !(exception instanceof HttpException)) {
      Sentry.captureException(exception);
      this.logger.error(
        { err: exception },
        `OAuth callback failed: ${exception.message}`,
      );
    }

    const res = host.switchToHttp().getResponse<Response>();
    const target = new URL('/', frontendUrl());
    target.searchParams.set(AUTH_ERROR_PARAM, 'google');
    res.redirect(target.toString());
  }
}
