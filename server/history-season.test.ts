import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { handleAccountRequest } from './account-api';

// A minimal D1 over node:sqlite (as in album.test.ts).
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type Param = string | number | null;
class FakeStatement {
  constructor(private readonly db: SqliteDatabase, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params.map(value => (value === undefined || value === null ? null : typeof value === 'boolean' ? (value ? 1 : 0) : typeof value === 'number' || typeof value === 'string' ? value : String(value)))); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
  runSync() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
}
class FakeD1 {
  constructor(readonly db: SqliteDatabase) {}
  prepare(sql: string) { return new FakeStatement(this.db, sql); }
  async batch(statements: FakeStatement[]) {
    this.db.exec('BEGIN');
    try { const results = statements.map(statement => statement.runSync()); this.db.exec('COMMIT'); return results; } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
}

describe('histórico de competições por temporada', () => {
  it('?season=N lista só as competições concluídas dentro da temporada, e sem o filtro lista todas', async () => {
    const raw = new DatabaseSync(':memory:');
    const dir = join(__dirname, '..', 'migrations');
    for (const file of readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) raw.exec(readFileSync(join(dir, file), 'utf8'));
    const env = { DB: new FakeD1(raw) as unknown as D1Database };
    const call = async (path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) => {
      const response = await handleAccountRequest(new Request(`http://localhost${path}`, {
        method: init.method ?? 'GET',
        headers: { 'content-type': 'application/json', ...(init.cookie ? { cookie: init.cookie } : {}) },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      }), env);
      if (!response) throw new Error(`no route for ${path}`);
      return { status: response.status, body: await response.json() as any, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '' };
    };
    await call('/api/auth/register', { method: 'POST', body: { username: 'historico', password: 'senha-segura-123' } });
    const session = await call('/api/auth/login', { method: 'POST', body: { username: 'historico', password: 'senha-segura-123' } });
    const { user_id: userId } = raw.prepare('SELECT user_id FROM profiles WHERE username = ?').get('historico') as { user_id: string };

    // Temporada 0 termina em 15/11/2026 00:00 de São Paulo (03:00 UTC). Uma competição antes e duas depois.
    const insert = raw.prepare(`INSERT INTO competition_history (id, user_id, mode, difficulty_id, format_id, team_name, champion, placement, report_json, completed_at)
      VALUES (?, ?, 'solo', 'gold', 'league_knockout', 'Time', 0, 5, '{}', ?)`);
    insert.run('antes', userId, Date.UTC(2026, 10, 14, 12));
    insert.run('depois-1', userId, Date.UTC(2026, 10, 16, 12));
    insert.run('depois-2', userId, Date.UTC(2026, 10, 20, 12));

    const all = await call('/api/account/history', { cookie: session.cookie });
    expect(all.body.total).toBe(3);
    const season0 = await call('/api/account/history?season=0', { cookie: session.cookie });
    expect(season0.body.total).toBe(1);
    expect(season0.body.history.map((row: { id: string }) => row.id)).toEqual(['antes']);
    const season1 = await call('/api/account/history?season=1', { cookie: session.cookie });
    expect(season1.body.history.map((row: { id: string }) => row.id)).toEqual(['depois-2', 'depois-1']);
    // Temporada inválida (futura demais) volta a listar tudo, sem erro.
    const invalid = await call('/api/account/history?season=999', { cookie: session.cookie });
    expect(invalid.status).toBe(200);
    expect(invalid.body.total).toBe(3);
    raw.prepare("UPDATE competition_history SET mode = 'online' WHERE id = 'antes'").run();
    const favorite = await call('/api/account/history/antes/favorite', { method: 'PUT', cookie: session.cookie, body: { favorite: true } });
    expect(favorite.status).toBe(200);
    const filtered = await call('/api/account/history?mode=online&outcome=favorite', { cookie: session.cookie });
    expect(filtered.body.history.map((row: { id: string }) => row.id)).toEqual(['antes']);
    expect(filtered.body.history[0].favorite).toBe(1);
    const oldest = await call('/api/account/history?sort=oldest', { cookie: session.cookie });
    expect(oldest.body.history.map((row: { id: string }) => row.id)).toEqual(['antes', 'depois-1', 'depois-2']);
    expect((await call('/api/account/history/nao-existe/favorite', { method: 'PUT', cookie: session.cookie, body: { favorite: true } })).status).toBe(404);
    expect((await call('/api/account/history/antes/favorite', { method: 'PUT', cookie: session.cookie, body: { favorite: 'sim' } })).status).toBe(400);
    await call('/api/auth/register', { method: 'POST', body: { username: 'outro-historico', password: 'senha-segura-123' } });
    const other = await call('/api/auth/login', { method: 'POST', body: { username: 'outro-historico', password: 'senha-segura-123' } });
    expect((await call('/api/account/history/antes/favorite', { method: 'PUT', cookie: other.cookie, body: { favorite: false } })).status).toBe(404);
    expect((raw.prepare("SELECT favorite FROM competition_history WHERE id = 'antes'").get() as { favorite: number }).favorite).toBe(1);
  });
});
