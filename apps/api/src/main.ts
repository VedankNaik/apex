// The monorepo keeps a single .env at the root; shell-exported vars still win.
// Loaded before any import, since `@apex/db` opens its pool from DATABASE_URL.
try {
  process.loadEnvFile(`${__dirname}/../../../.env`);
} catch {
  // No .env — production sets the environment directly.
}

import * as Sentry from '@sentry/nestjs';

// Sentry must be initialized before any other imports
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV ?? 'development',
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
});

import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Use structured pino logger
  app.useLogger(app.get(Logger));

  // Prefix, security headers, compression, cookies, CORS, validation
  configureApp(app);

  // Graceful shutdown — drains in-flight requests on SIGTERM/SIGINT
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
}

bootstrap();
