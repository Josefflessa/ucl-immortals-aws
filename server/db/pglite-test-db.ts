/** Banco PostgreSQL em memória (PGlite) para testes, sem Docker. Só usado em testes. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PgD1Database, applySchema, type PgDriver, type PgQuery } from './pg-d1.js';

const AWS_DIR = join(import.meta.dirname, '..', '..', 'aws');
export const SCHEMA_FILES = ['schema.pg.sql', 'compat.pg.sql', 'triggers.pg.sql'];

function wrap(target: Pick<PGlite, 'query'>): PgQuery {
  return async (sql, params) => {
    const r = params.length === 0 && /;\s*\S/.test(sql)
      ? (await (target as PGlite).exec(sql)).pop() ?? { rows: [], affectedRows: 0 }
      : await target.query<Record<string, unknown>>(sql, params as unknown[]);
    return { rows: r.rows as Record<string, unknown>[], rowCount: r.affectedRows ?? r.rows.length };
  };
}

export function pgliteDriver(db: PGlite): PgDriver {
  return {
    query: wrap(db),
    transaction: fn => db.transaction(tx => fn(wrap(tx as unknown as PGlite))),
  };
}

/** Cria um banco novo com o esquema do jogo. */
export async function createTestDatabase(): Promise<{ db: PgD1Database; pglite: PGlite }> {
  const pglite = new PGlite({ parsers: { 20: (v: string) => Number(v), 1700: (v: string) => Number(v) } });
  const db = new PgD1Database(pgliteDriver(pglite));
  await applySchema(db, SCHEMA_FILES.map(file => readFileSync(join(AWS_DIR, file), 'utf8')));
  return { db, pglite };
}
