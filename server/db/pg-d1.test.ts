import { beforeAll, describe, expect, it } from 'vitest';
import { translateSql, type SchemaMeta } from './sql-translate';
import { createTestDatabase } from './pglite-test-db';
import type { PgD1Database } from './pg-d1';

const schema: SchemaMeta = new Map([
  ['t', { columns: ['id', 'n', 'label'], primaryKey: ['id'] }],
]);

describe('sql-translate', () => {
  it('troca ? por $n sem mexer em literais', () => {
    expect(translateSql("SELECT '?' AS q, a FROM t WHERE x = ? AND y = ?", schema))
      .toBe("SELECT '?' AS q, a FROM t WHERE x = $1 AND y = $2");
  });
  it('INSERT OR IGNORE vira ON CONFLICT DO NOTHING (antes de RETURNING)', () => {
    expect(translateSql('INSERT OR IGNORE INTO t (id) VALUES (?)', schema)).toBe('INSERT INTO t (id) VALUES ($1) ON CONFLICT DO NOTHING');
    expect(translateSql('INSERT OR IGNORE INTO t (id) VALUES (?) RETURNING id', schema))
      .toBe('INSERT INTO t (id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id');
  });
  it('INSERT OR REPLACE vira upsert pela chave primária', () => {
    expect(translateSql('INSERT OR REPLACE INTO t (id, n) VALUES (?, ?)', schema))
      .toBe('INSERT INTO t (id, n) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET n = EXCLUDED.n');
  });
  it('qualifica colunas dentro de DO UPDATE', () => {
    expect(translateSql('INSERT INTO t (id, n) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET n = MIN(400, n + excluded.n)', schema))
      .toBe('INSERT INTO t (id, n) VALUES ($1, $2) ON CONFLICT(id) DO UPDATE SET n = LEAST(400, t.n + excluded.n)');
  });
  it('MIN/MAX de um argumento continuam agregados', () => {
    expect(translateSql('SELECT MAX(n), MAX(n, 3) FROM t', schema)).toBe('SELECT MAX(n), GREATEST(n, 3) FROM t');
  });
  it('GROUP_CONCAT, IFNULL, CAST e json_each', () => {
    const out = translateSql("SELECT GROUP_CONCAT(label), IFNULL(n, 0), CAST(n AS INTEGER) FROM json_each(?)", schema);
    expect(out).toContain("string_agg((label)::text, ',')");
    expect(out).toContain('COALESCE(n, 0)');
    expect(out).toContain('CAST(n AS BIGINT)');
    expect(out).toContain('json_each_compat($1)');
  });
  it('json_object/json_group_array viram texto só no nível externo', () => {
    const out = translateSql('SELECT json_group_array(json_array(a, b)) FROM t', schema);
    expect(out).toBe("SELECT COALESCE((json_agg(json_build_array(a, b)))::text, '[]') FROM t");
  });
});

describe('PgD1Database (PostgreSQL via PGlite)', () => {
  let db: PgD1Database;
  beforeAll(async () => {
    ({ db } = await createTestDatabase());
  });

  it('run/first/all e meta.changes', async () => {
    await db.prepare('INSERT INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 1, ?, 0)').bind('k', 123).run();
    const row = await db.prepare('SELECT failed_count, window_started_at FROM auth_rate_limits WHERE key = ?').bind('k').first<{ failed_count: number; window_started_at: number }>();
    expect(row).toEqual({ failed_count: 1, window_started_at: 123 });
    const upd = await db.prepare('UPDATE auth_rate_limits SET failed_count = failed_count + 1 WHERE key = ?').bind('k').run();
    expect(upd.meta.changes).toBe(1);
    const none = await db.prepare('UPDATE auth_rate_limits SET failed_count = 0 WHERE key = ?').bind('nada').run();
    expect(none.meta.changes).toBe(0);
    expect(await db.prepare('SELECT * FROM auth_rate_limits WHERE key = ?').bind('x').first()).toBeNull();
  });

  it('INSERT OR REPLACE e INSERT OR IGNORE funcionam na tabela real', async () => {
    await db.prepare('INSERT OR REPLACE INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 1, ?, 0)').bind('r', 1).run();
    await db.prepare('INSERT OR REPLACE INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 1, ?, 0)').bind('r', 2).run();
    expect((await db.prepare('SELECT window_started_at FROM auth_rate_limits WHERE key = ?').bind('r').first<{ window_started_at: number }>())?.window_started_at).toBe(2);
    await db.prepare('INSERT OR IGNORE INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 9, 9, 9)').bind('r').run();
    expect((await db.prepare('SELECT failed_count FROM auth_rate_limits WHERE key = ?').bind('r').first<{ failed_count: number }>())?.failed_count).toBe(1);
  });

  it('batch é atômico: erro desfaz tudo', async () => {
    await expect(db.batch([
      db.prepare('INSERT INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 0, 0, 0)').bind('b1'),
      db.prepare('INSERT INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES (?, 0, 0, 0)').bind('b1'),
    ])).rejects.toThrow();
    expect(await db.prepare('SELECT 1 FROM auth_rate_limits WHERE key = ?').bind('b1').first()).toBeNull();
  });

  it('funções JSON de compatibilidade', async () => {
    const doc = JSON.stringify({ wins: 3, partial: true, name: 'x', obj: { a: 1 }, ids: ['p1', 'p2'] });
    const row = await db.prepare(`SELECT json_valid(?) AS ok, json_extract(?, '$.wins') AS wins, json_extract(?, '$.name') AS name,
      json_extract(?, '$.obj') AS obj, json_type(?, '$.wins') AS t, COALESCE(json_extract(?, '$.partial'), 0) AS partial`)
      .bind(doc, doc, doc, doc, doc, doc).first<Record<string, unknown>>();
    expect(row).toMatchObject({ ok: true, wins: '3', name: 'x', obj: '{"a": 1}', t: 'integer' });
    const each = await db.prepare('SELECT value FROM json_each(?)').bind(JSON.stringify(['a', 'b'])).all<{ value: string }>();
    expect(each.results.map(r => r.value)).toEqual(['a', 'b']);
    expect((await db.prepare("SELECT json_valid('nao json') AS ok").first<{ ok: boolean }>())?.ok).toBe(false);
  });
});
