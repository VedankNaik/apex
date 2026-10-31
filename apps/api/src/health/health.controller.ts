/* eslint-disable no-restricted-syntax -- a platform probe for Render, not part of the ts-rest contract riders' clients use. */
import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  HealthIndicatorResult,
} from '@nestjs/terminus';
import { InjectConnection } from '@api/database/database.module';
import type { Pool } from 'pg';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    @InjectConnection() private pool: Pool,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([() => this.pingDatabase()]);
  }

  private async pingDatabase(): Promise<HealthIndicatorResult> {
    try {
      const client = await this.pool.connect();
      await client.query('SELECT 1');
      client.release();
      return { database: { status: 'up' } };
    } catch {
      return { database: { status: 'down' } };
    }
  }
}
