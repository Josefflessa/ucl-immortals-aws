import type { D1Database } from '@cloudflare/workers-types';
import { PgD1Database } from '../server/db/pg-d1.js';
import { createPgPool, pgPoolDriver } from '../server/db/pg-driver.js';

let cached: D1Database | undefined;

/** Banco da Lambda: pool reaproveitado entre invocações do mesmo contêiner (DATABASE_URL, PGSSL). */
export function lambdaDatabase(): D1Database {
  if (!cached) {
    const pool = createPgPool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : undefined,
      max: 2,
    });
    cached = new PgD1Database(pgPoolDriver(pool)) as unknown as D1Database;
  }
  return cached;
}
