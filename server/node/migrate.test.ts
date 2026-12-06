import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { PgD1Database, applySchema } from '../db/pg-d1';
import { pgliteDriver } from '../db/pglite-test-db';
import { BASELINE_MIGRATION, migrationFiles, migrationToPostgres, runPendingMigrations, splitStatements } from './migrate';

// Vite não resolve `node:sqlite` por import; require direto.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
const ROOT = join(import.meta.dirname, '..', '..');
const MIGRATIONS = join(ROOT, 'migrations');
const OVERRIDES = join(ROOT, 'aws', 'migrations-pg');
const sqlFile = (name: string) => readFileSync(join(ROOT, 'aws', name), 'utf8');
const migrationText = (name: string) => readFileSync(join(MIGRATIONS, name), 'utf8');
const BASELINE_FILES = migrationFiles(MIGRATIONS).filter(name => name <= BASELINE_MIGRATION);

async function database(files: string[]) {
  const pglite = new PGlite({ parsers: { 20: (v: string) => Number(v), 1700: (v: string) => Number(v) } });
  const db = new PgD1Database(pgliteDriver(pglite));
  await applySchema(db, files.map(sqlFile));
  return { db, pglite };
}

/** Colunas e tipos de cada tabela, para comparar dois bancos. */
async function columnsOf(pglite: PGlite): Promise<string[]> {
  const rows = await pglite.query<{ line: string }>(`SELECT table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || COALESCE(column_default, '') AS line
    FROM information_schema.columns WHERE table_schema = 'public' AND table_name <> 'aws_migrations' ORDER BY 1`);
  return rows.rows.map(row => row.line);
}

/**
 * Banco no estado do RDS antes das migrações novas: as migrações de 0001 até a linha de base rodam num SQLite
 * e o resultado é convertido como o gerador do esquema faz. Devolve o SQLite junto, para comparar dados.
 */
async function baselineDatabases() {
  const old = await database(['compat.pg.sql', 'runtime.pg.sql']);
  const sqlite = new DatabaseSync(':memory:');
  for (const name of BASELINE_FILES) sqlite.exec(migrationText(name));
  const objects = sqlite.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND type IN ('table','index') ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END, rowid").all() as { sql: string }[];
  const convert = (sql: string) => sql.replace(/\bINTEGER\b/g, 'BIGINT').replace(/\bREAL\b/g, 'DOUBLE PRECISION').replace(/\bBLOB\b/g, 'BYTEA').replace(/\)\s*WITHOUT ROWID/g, ')');
  // Tabelas com chave estrangeira para tabelas criadas depois: tenta de novo até estabilizar.
  let pending = objects.map(object => convert(object.sql));
  for (let round = 0; round < 10 && pending.length > 0; round++) {
    const failed: string[] = [];
    for (const sql of pending) await old.pglite.exec(sql).catch(() => failed.push(sql));
    pending = failed;
  }
  expect(pending).toEqual([]);
  old.db.resetSchema();
  return { ...old, sqlite };
}

describe('splitStatements', () => {
  it('separa por ponto e vírgula e ignora comentários e texto entre aspas', () => {
    const parts = splitStatements("-- comentário; com ponto e vírgula\nINSERT INTO t VALUES ('a;b', 'it''s');\n\nDELETE FROM t -- fim;\nWHERE x = 1;");
    expect(parts).toEqual(["INSERT INTO t VALUES ('a;b', 'it''s')", 'DELETE FROM t \nWHERE x = 1']);
  });
});

describe('migrações do jogo no PostgreSQL', () => {
  it('banco no estado da linha de base chega ao esquema final só com as migrações novas', async () => {
    const fresh = await database(['schema.pg.sql', 'compat.pg.sql', 'runtime.pg.sql']);
    const { db, pglite } = await baselineDatabases();
    const ran = await runPendingMigrations(db, MIGRATIONS, { freshDatabase: false, overrideDir: OVERRIDES });
    expect(ran).toEqual(migrationFiles(MIGRATIONS).filter(name => name > BASELINE_MIGRATION));
    expect(await columnsOf(pglite)).toEqual(await columnsOf(fresh.pglite));
    // Segunda execução não faz nada.
    expect(await runPendingMigrations(db, MIGRATIONS, { freshDatabase: false, overrideDir: OVERRIDES })).toEqual([]);
  }, 120_000);

  it('banco novo já nasce com todas as migrações marcadas como aplicadas', async () => {
    const { db } = await database(['schema.pg.sql', 'compat.pg.sql', 'runtime.pg.sql']);
    expect(await runPendingMigrations(db, MIGRATIONS, { freshDatabase: true })).toEqual([]);
    const count = await db.driver.query('SELECT COUNT(*) AS n FROM aws_migrations', []);
    expect(Number(count.rows[0].n)).toBe(migrationFiles(MIGRATIONS).length);
  }, 60_000);

  it('migrações 0060 e 0068 deixam os dados iguais no PostgreSQL e no SQLite', async () => {
    const { db, pglite, sqlite } = await baselineDatabases();
    const seed = `
      INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1','u1@x',1,1,1),('u2','u2@x',1,1,1),('u3','u3@x',1,1,1),('u4','u4@x',1,1,1);
      INSERT INTO profiles (user_id, username, display_name, created_at, updated_at) VALUES ('u1','u1','U1',1,1),('u2','u2','U2',1,1),('u3','u3','U3',1,1),('u4','u4','U4',1,1);
      INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES
        ('u1','consumable:gols',2,10),('u1','consumable:vitorias',1,30),('u1','consumable:competicao',3,20),('u1','consumable:progresso',5,5),('u1','outro',4,1),
        ('u2','consumable:gols',1,7),('u3','outro',2,1);
      INSERT INTO user_inventory_seen (user_id, seen_at, quantities) VALUES
        ('u1',1,'{"consumable:gols":2,"consumable:vitorias":1,"consumable:progresso":5,"outro":1}'),
        ('u2',1,'{"consumable:competicao":2}'), ('u3',1,'{}'), ('u4',1,'não é json');
      INSERT INTO user_stickers (user_id, card_id, first_at, updated_at) VALUES
        ('u1','brasileirao_78081551',1,1),('u1','brasileirao_14242680',1,1),('u1','outra_carta',1,1),('u2','brasileirao_76038736',1,1);
      INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) VALUES ('f1','u1','u2','accepted',1,1),('f2','u1','u3','accepted',1,1),('f3','u2','u3','accepted',1,1);
      INSERT INTO album_friend_trades (id, friendship_id, requester_id, addressee_id, status, requester_ready, created_at, updated_at, expires_at) VALUES
        ('t1','f1','u1','u2','pending',1,1,1,99),('t2','f2','u1','u3','pending',0,1,1,99),('t3','f3','u2','u3','accepted',0,1,1,99);
      INSERT INTO album_friend_trade_items (trade_id, side, card_id, quantity) VALUES
        ('t1','requester','brasileirao_78081551',1),('t2','requester','outra_carta',1),('t3','requester','brasileirao_78081551',1);`;
    // O amuleto aplicado (coluna da migração 0064) entra à mão nos dois bancos, para a 0068 ter o que converter.
    const armedColumn = 'ALTER TABLE profiles ADD COLUMN armed_amulets TEXT';
    const armed = `UPDATE profiles SET armed_amulets = CASE user_id WHEN 'u1' THEN '["gols","vitorias"]' WHEN 'u2' THEN '["competicao","outro"]' WHEN 'u4' THEN '{"a":1}' END`;
    for (const sql of [seed, armedColumn, armed]) sqlite.exec(sql);
    for (const sql of [seed, armedColumn, armed]) await pglite.exec(sql);
    db.resetSchema();
    const pgText: Record<string, string> = {
      '0060_remove_portraitless_cards.sql': migrationText('0060_remove_portraitless_cards.sql'),
      '0068_unify_progress_amulets.sql': readFileSync(join(OVERRIDES, '0068_unify_progress_amulets.sql'), 'utf8'),
    };
    for (const [name, text] of Object.entries(pgText)) {
      sqlite.exec(migrationText(name));
      for (const sql of migrationToPostgres(db, await db.schema(), text)) await pglite.query(sql);
    }

    const queries: Record<string, string> = {
      inventory: 'SELECT user_id, item_key, quantity, updated_at FROM user_inventory ORDER BY user_id, item_key',
      armed: 'SELECT user_id, armed_amulets AS value FROM profiles ORDER BY user_id',
      seen: 'SELECT user_id, quantities AS value FROM user_inventory_seen ORDER BY user_id',
      stickers: 'SELECT user_id, card_id FROM user_stickers ORDER BY user_id, card_id',
      trades: 'SELECT id, status, requester_ready, revision FROM album_friend_trades ORDER BY id',
    };
    // JSON compara como valor (a ordem das chaves não importa); o resto, linha a linha.
    const normalize = (rows: Record<string, unknown>[]) => rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => {
      if (key !== 'value' || typeof value !== 'string') return [key, typeof value === 'bigint' ? Number(value) : value];
      try { return [key, JSON.parse(value)]; } catch { return [key, value]; }
    })));
    for (const [name, sql] of Object.entries(queries)) {
      const expected = normalize(sqlite.prepare(sql).all() as Record<string, unknown>[]);
      const actual = normalize((await pglite.query<Record<string, unknown>>(sql)).rows);
      expect(actual, name).toEqual(expected);
    }
    // Conferência direta de pontos que importam: soma única, aplicados convertidos, trade pendente cancelada.
    const inventory = await pglite.query<{ quantity: number }>("SELECT quantity FROM user_inventory WHERE user_id = 'u1' AND item_key = 'consumable:progresso'");
    expect(inventory.rows[0].quantity).toBe(11);
    const trades = await pglite.query<{ id: string; status: string }>('SELECT id, status FROM album_friend_trades ORDER BY id');
    expect(trades.rows).toEqual([{ id: 't1', status: 'cancelled' }, { id: 't2', status: 'pending' }, { id: 't3', status: 'accepted' }]);
  }, 120_000);
});
