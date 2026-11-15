import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { claimSeasonReward } from './seasons';
import { albumLevelForCard } from '../shared/game/album';
import { SEASON_THEMES } from '../shared/game/seasons';

// A minimal D1 over node:sqlite (as in album.test.ts).
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type Param = string | number | null;
class FakeStatement {
  constructor(private readonly db: SqliteDatabase, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params.map(value => (value === undefined || value === null ? null : typeof value === 'number' || typeof value === 'string' ? value : String(value)))); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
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

describe('resgate do prêmio da temporada', () => {
  it('a Única do 1º lugar chega como figurinha com a primeira cópia aplicada (★1), como nos eventos', async () => {
    const raw = new DatabaseSync(':memory:');
    const dir = join(__dirname, '..', 'migrations');
    for (const file of readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) raw.exec(readFileSync(join(dir, file), 'utf8'));
    raw.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
    raw.exec(`INSERT INTO season_finalizations (season, finalized_at) VALUES (0, 1)`);
    raw.exec(`INSERT INTO season_rewards (season, user_id, position, points, coins, granted_at) VALUES (0, 'u1', 1, 10, 3000, 1)`);
    const db = new FakeD1(raw) as unknown as D1Database;
    const now = Date.UTC(2026, 10, 20);

    await claimSeasonReward(db, 'u1', 0, now);
    const cardId = SEASON_THEMES[0].cardId;
    const sticker = raw.prepare('SELECT copies, spare FROM user_stickers WHERE user_id = ? AND card_id = ?').get('u1', cardId) as { copies: number; spare: number } | undefined;
    expect(sticker).toEqual({ copies: 1, spare: 0 });
    expect(albumLevelForCard(cardId, 1, 0)).toBe(1);
    expect(raw.prepare('SELECT 1 AS ok FROM user_event_cards WHERE user_id = ? AND card_id = ?').get('u1', cardId)).toEqual({ ok: 1 });

    // Resgatar de novo não duplica nada.
    await claimSeasonReward(db, 'u1', 0, now);
    expect(raw.prepare('SELECT copies, spare FROM user_stickers WHERE user_id = ? AND card_id = ?').get('u1', cardId)).toEqual({ copies: 1, spare: 0 });
  });
});
