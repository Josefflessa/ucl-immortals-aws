import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { handleAccountRequest } from './account-api';

// ── A minimal D1 over node:sqlite (as in album.test.ts); batch = transaction with rollback ──
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;
type Param = string | number | null;
const toParam = (value: unknown): Param => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' || typeof value === 'string') return value;
  return String(value);
};
class FakeStatement {
  constructor(private readonly db: DatabaseSync, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params.map(toParam)); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
  runSync() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
}
class FakeD1 {
  constructor(readonly db: DatabaseSync) {}
  prepare(sql: string) { return new FakeStatement(this.db, sql); }
  async batch(statements: FakeStatement[]) {
    this.db.exec('BEGIN');
    try {
      const results = statements.map(statement => statement.runSync());
      this.db.exec('COMMIT');
      return results;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}
const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
function database(until?: string) {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) {
    if (until && file > until) break;
    db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  return db;
}
async function call(env: { DB: D1Database }, path: string, body: unknown, headers: Record<string, string> = {}) {
  const response = await handleAccountRequest(new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }), env);
  return { status: response!.status, body: await response!.json() as any };
}

describe('endurecimento de cadastro e corpo', () => {
  const setupEnv = () => ({ DB: new FakeD1(database()) as unknown as D1Database });

  it('recusa senha acima de 128 caracteres', async () => {
    const result = await call(setupEnv(), '/api/auth/register', { username: 'ana', password: 'x'.repeat(129) });
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('invalid_password');
  });

  it('trata corpo acima do teto como inválido', async () => {
    const result = await call(setupEnv(), '/api/auth/register', JSON.stringify({ username: 'ana', password: 'x'.repeat(300_000) }));
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('invalid_username');
  });

  it('limita cadastros por IP e não limita sem IP (dev local)', async () => {
    const env = setupEnv();
    const ip = { 'CF-Connecting-IP': '203.0.113.9' };
    for (let index = 0; index < 10; index += 1) {
      const ok = await call(env, '/api/auth/register', { username: `jogador${index}`, password: 'senha-segura-123' }, ip);
      expect(ok.status).toBe(201);
    }
    const blocked = await call(env, '/api/auth/register', { username: 'jogador10', password: 'senha-segura-123' }, ip);
    expect(blocked.status).toBe(429);
    const other = await call(env, '/api/auth/register', { username: 'jogador11', password: 'senha-segura-123' }, { 'CF-Connecting-IP': '203.0.113.10' });
    expect(other.status).toBe(201);
    const local = await call(env, '/api/auth/register', { username: 'jogador12', password: 'senha-segura-123' });
    expect(local.status).toBe(201);
  });
});
