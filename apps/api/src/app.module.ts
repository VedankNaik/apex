import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { LoggerModule } from 'nestjs-pino';
import { APP_FILTER } from '@nestjs/core';
import { TsRestModule } from '@ts-rest/nest';
import { AuthModule } from './auth/auth.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ContributorsModule } from './contributors/contributors.module';
import { DatabaseModule } from './database/database.module';
import { GeocodingModule } from './geocoding/geocoding.module';
import { HealthModule } from './health/health.module';
import { PointsOfInterestModule } from './points-of-interest/points-of-interest.module';
import { ReviewsModule } from './reviews/reviews.module';
import { RideReportsModule } from './ride-reports/ride-reports.module';
import { RidesModule } from './rides/rides.module';
import { RoutesModule } from './routes/routes.module';
import { SavedRoutesModule } from './saved-routes/saved-routes.module';
import { TagsModule } from './tags/tags.module';
import { TripsModule } from './trips/trips.module';
import { WeatherModule } from './weather/weather.module';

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
        // Only in development — the pretty transport spawns a worker thread,
        // which keeps the integration suite's process alive after teardown.
        transport:
          process.env.NODE_ENV === 'development'
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
        // Attach requestId to every log line for the duration of the request
        genReqId: (req) =>
          (req.headers['x-request-id'] as string) ?? crypto.randomUUID(),
        customProps: (req) => ({ requestId: req.id }),
        autoLogging: true,
      },
    }),

    // Handlers are bound to the shared contract (ADR-0005). Responses are
    // checked against it too, so a handler can't drift from what clients expect.
    TsRestModule.register({ isGlobal: true, validateResponses: true }),

    DatabaseModule,
    AuthModule,
    HealthModule,
    ContributorsModule,
    GeocodingModule,
    PointsOfInterestModule,
    ReviewsModule,
    RidesModule,
    RideReportsModule,
    RoutesModule,
    SavedRoutesModule,
    TagsModule,
    TripsModule,
    WeatherModule,
  ],
  providers: [
    // Map all unhandled exceptions → { error: { code, message } } envelope
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
