import { Inject, Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { pool } from '@apex/db';

export const PG_POOL = 'PG_POOL';
export const InjectConnection = () => Inject(PG_POOL);

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [{ provide: PG_POOL, useValue: pool }],
})
export class HealthModule {}
