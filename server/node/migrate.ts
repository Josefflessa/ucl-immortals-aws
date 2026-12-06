/**
 * Migrações do banco na AWS. O esquema inicial (`aws/schema.pg.sql`) só é aplicado em banco vazio, então toda
 * migração nova do jogo (`migrations/*.sql`, dialeto SQLite do D1) precisa chegar a um RDS que já existe.
 * Este executor roda, em ordem e uma vez cada, as migrações ainda não aplicadas, traduzidas para PostgreSQL,
 * e anota o que já rodou em `aws_migrations`. Cada migração roda numa transação: ou entra inteira, ou nada.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PgD1Database } from '../db/pg-d1.js';
import type { SchemaMeta } from '../db/sql-translate.js';

/** Última migração que o RDS implantado antes deste executor já tinha. Só vale para bancos sem `aws_migrations`. */
export const BASELINE_MIGRATION = '0059_user_reactions.sql';

/** Divide o script em instruções, sem tocar em `;` dentro de texto ou de comentário. */
export function splitStatements(script: string): string[] {
  const statements: string[] = [];
  let current = '';
  for (let i = 0; i < script.length; i++) {
    const ch = script[i];
    if (ch === "'") {
      let j = i + 1;
      while (j < script.length && !(script[j] === "'" && script[j + 1] !== "'")) j += script[j] === "'" ? 2 : 1;
      current += script.slice(i, j + 1);
      i = j;
    } else if (ch === '-' && script[i + 1] === '-') {
      while (i < script.length && script[i] !== '\n') i++;
      current += '\n';
    } else if (ch === ';') {
      if (current.trim()) statements.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

/** Mesmos tipos que `aws/scripts/build-pg-schema.mjs` usa no esquema inicial. */
function ddlToPostgres(sql: string): string {
  return sql
    .replace(/\bINTEGER\b/g, 'BIGINT')
    .replace(/\bREAL\b/g, 'DOUBLE PRECISION')
    .replace(/\bBLOB\b/g, 'BYTEA')
    .replace(/\)\s*WITHOUT ROWID/g, ')');
}

const isDml = (sql: string) => /^(INSERT|UPDATE|DELETE|SELECT|WITH)\b/i.test(sql);

/** Instruções PostgreSQL de uma migração: dados passam pelo tradutor de SQL, esquema só troca os tipos. */
export function migrationToPostgres(db: PgD1Database, schema: SchemaMeta, script: string): string[] {
  return splitStatements(script).map(statement => (isDml(statement) ? db.translate(statement, schema) : ddlToPostgres(statement)));
}

export function migrationFiles(dir: string): string[] {
  return readdirSync(dir).filter(name => /^\d+_.+\.sql$/.test(name)).sort();
}

/**
 * Aplica as migrações pendentes. Devolve os nomes aplicados agora.
 * `overrideDir`: versão PostgreSQL de uma migração que o tradutor não consegue converter; vale no lugar da original.
 */
export async function runPendingMigrations(db: PgD1Database, dir: string, options: { freshDatabase: boolean; overrideDir?: string }): Promise<string[]> {
  const files = migrationFiles(dir);
  const applied = new Set((await db.driver.query('SELECT name FROM aws_migrations', [])).rows.map(row => String(row.name)));
  const now = Date.now();
  const record = (name: string) => db.driver.query('INSERT INTO aws_migrations (name, applied_at) VALUES ($1, $2) ON CONFLICT DO NOTHING', [name, now]);
  // Banco criado agora já tem o esquema final. Banco anterior a este executor está na linha de base.
  if (applied.size === 0) {
    const done = options.freshDatabase ? files : files.filter(name => name <= BASELINE_MIGRATION);
    for (const name of done) await record(name);
    done.forEach(name => applied.add(name));
  }
  const ran: string[] = [];
  for (const name of files.filter(file => !applied.has(file))) {
    const override = options.overrideDir ? join(options.overrideDir, name) : null;
    // Esquema lido antes da transação: dentro dela a consulta usaria outra conexão.
    const statements = migrationToPostgres(db, await db.schema(), readFileSync(override && existsSync(override) ? override : join(dir, name), 'utf8'));
    await db.driver.transaction(async query => {
      for (const sql of statements) await query(sql, []);
      await query('INSERT INTO aws_migrations (name, applied_at) VALUES ($1, $2)', [name, now]);
    });
    db.resetSchema();
    ran.push(name);
  }
  return ran;
}
