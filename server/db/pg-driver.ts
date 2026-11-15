import pg from 'pg';
import type { PgDriver, PgQuery } from './pg-d1.js';

/** int8 (COUNT, BIGINT) e numeric (SUM) voltam como número, como no SQLite. */
export const pgTypes = {
  getTypeParser: (oid: number, format?: 'text' | 'binary') =>
    oid === 20 || oid === 1700 ? (value: string) => Number(value) : pg.types.getTypeParser(oid, format as 'text'),
};

export function createPgPool(config: pg.PoolConfig = {}): pg.Pool {
  return new pg.Pool({ ...config, types: pgTypes });
}

export function pgPoolDriver(pool: pg.Pool): PgDriver {
  const wrap = (client: pg.Pool | pg.PoolClient): PgQuery => async (sql, params) => {
    const r = await client.query(sql, params as unknown[]);
    return { rows: r.rows as Record<string, unknown>[], rowCount: r.rowCount ?? 0 };
  };
  return {
    query: wrap(pool),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrap(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
