import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'An unexpected error occurred';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = HttpStatus[status] ?? 'HTTP_ERROR';
      const body = exception.getResponse();

      if (typeof body === 'object' && body !== null && 'message' in body) {
        const msg = (body as { message: string | string[] }).message;
        message = Array.isArray(msg) ? msg.join(', ') : String(msg);
      } else if (typeof body === 'string') {
        message = body;
      }
      // Anything else keeps the generic message — stringifying it would leak
      // '[object Object]' into the response envelope.
    } else if (exception instanceof Error) {
      message = exception.message;
      Sentry.captureException(exception);
      this.logger.error(
        { err: exception, path: request.url, method: request.method },
        `Unhandled exception: ${message}`,
      );
    }

    response.status(status).json({
      error: { code, message },
    });
  }
}
