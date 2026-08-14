import { Global, Inject, Module } from '@nestjs/common';
import { db, pool } from '@apex/db';

/** Drizzle client — the only handle a module should need to read or write rows. */
export const DRIZZLE = 'DRIZZLE';

/** Raw `pg` pool, for the health check's `SELECT 1` and anything Drizzle can't express. */
export const PG_POOL = 'PG_POOL';

export const InjectDatabase = () => Inject(DRIZZLE);
export const InjectConnection = () => Inject(PG_POOL);

/**
 * Global so no module has to import it, and so the integration suite can swap
 * both providers for a test database in one `overrideProvider` call.
 */
@Global()
@Module({
  providers: [
    { provide: DRIZZLE, useValue: db },
    { provide: PG_POOL, useValue: pool },
  ],
  exports: [DRIZZLE, PG_POOL],
})
export class DatabaseModule {}
