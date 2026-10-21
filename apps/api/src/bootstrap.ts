import { ValidationPipe, type INestApplication } from '@nestjs/common';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import type { Application } from 'express';
import helmet from 'helmet';
import { frontendUrl } from './config/env';

/**
 * Everything `main.ts` does to a freshly created app, minus `listen`. The
 * integration suite calls this too, so tests exercise the same prefix, pipes
 * and cookie parsing the deployed API runs with.
 */
export function configureApp<T extends INestApplication>(app: T): T {
  // Express 5 defaults to the `simple` parser, which leaves `?tags[]=a` (and the
  // ts-rest client's `?tags[0]=a`) under a bracketed key the contract never reads.
  const express = app.getHttpAdapter().getInstance() as Application;
  express.set('query parser', 'extended');

  // Security headers
  app.use(helmet());

  // Response compression
  app.use(compression());

  // Populates `req.cookies` — the JWT arrives that way (ADR-0008)
  app.use(cookieParser());

  // CORS — credentials required for httpOnly cookie auth
  app.enableCors({ origin: frontendUrl(), credentials: true });

  // All routes under /api/v1
  app.setGlobalPrefix('api/v1');

  // Auto-validate + transform request bodies/params via class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  return app;
}
