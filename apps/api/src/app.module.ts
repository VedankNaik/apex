import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { LoggerModule } from 'nestjs-pino';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    // Env config — loads .env automatically
    ConfigModule.forRoot({ isGlobal: true }),

    // Rate limiting — 100 requests/min per IP
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),

    // Domain events — emit without subscribers in v1; subscribers added in v2
    EventEmitterModule.forRoot(),

    // Structured JSON logging with pino
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
        // Attach requestId to every log line for the duration of the request
        genReqId: (req) =>
          (req.headers['x-request-id'] as string) ?? crypto.randomUUID(),
        customProps: (req) => ({ requestId: req.id }),
        autoLogging: true,
      },
    }),

    HealthModule,
  ],
  providers: [
    // Map all unhandled exceptions → { error: { code, message } } envelope
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
