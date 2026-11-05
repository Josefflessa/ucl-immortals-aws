import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { recordPlaytimeHeartbeat } from './playtime';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

class FakeStatement {
  constructor(private readonly db: SqliteDatabase, readonly sql: string, readonly params: unknown[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
}

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE user_playtime (
    user_id TEXT PRIMARY KEY,
    total_seconds INTEGER NOT NULL DEFAULT 0,
    heartbeat_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`);
  return db;
}

describe('recordPlaytimeHeartbeat', () => {
  it('counts valid time with one UPSERT ... RETURNING round trip', async () => {
    const db = database();
    const d1 = { prepare: (sql: string) => new FakeStatement(db, sql) } as unknown as D1Database;

    expect(await recordPlaytimeHeartbeat(d1, 'u1', 1_000_000)).toBe(0);
    expect(await recordPlaytimeHeartbeat(d1, 'u1', 1_060_000)).toBe(60);
    expect(await recordPlaytimeHeartbeat(d1, 'u1', 1_120_000)).toBe(120);
    expect(db.prepare('SELECT COUNT(*) AS count FROM user_playtime').get()).toEqual({ count: 1 });
    db.close();
  });

  it('does not credit inactive or stale gaps and resumes from the latest heartbeat', async () => {
    const db = database();
    const d1 = { prepare: (sql: string) => new FakeStatement(db, sql) } as unknown as D1Database;

    expect(await recordPlaytimeHeartbeat(d1, 'u1', 2_000_000)).toBe(0);
    expect(await recordPlaytimeHeartbeat(d1, 'u1', 2_060_000, false)).toBe(0);
    expect(await recordPlaytimeHeartbeat(d1, 'u1', 2_200_001)).toBe(0);
    expect(await recordPlaytimeHeartbeat(d1, 'u1', 2_260_001)).toBe(60);
    db.close();
  });
});
