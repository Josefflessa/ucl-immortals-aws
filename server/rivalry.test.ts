import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { MatchResult } from '../shared/game/gameEngine';
import { loadRivalry, recordOnlineRivalries } from './rivalry';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type Param = string | number | null;
class FakeStmt {
  constructor(private readonly db: SqliteDatabase, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStmt(this.db, this.sql, params.map(v => (v == null ? null : typeof v === 'boolean' ? (v ? 1 : 0) : (v as Param)))); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { return { meta: { changes: Number(this.db.prepare(this.sql).run(...this.params).changes) } }; }
  runSync() { return { meta: { changes: Number(this.db.prepare(this.sql).run(...this.params).changes) } }; }
}
class FakeD1 {
  constructor(readonly db: SqliteDatabase) {}
  prepare(sql: string) { return new FakeStmt(this.db, sql); }
  async batch(stmts: FakeStmt[]) {
    this.db.exec('BEGIN');
    try { const res = stmts.map(s => s.runSync()); this.db.exec('COMMIT'); return res; }
    catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
}

function makeDb() {
  const db = new DatabaseSync(':memory:');
  const dir = join(__dirname, '..', 'migrations');
  for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(join(dir, file), 'utf8'));
  }
  const now = Date.now();
  for (const id of ['u_ana', 'u_bob']) {
    db.prepare('INSERT INTO users (id, email, password_hash, created_at, updated_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, `${id}@local.invalid`, 'hash', now, now, now);
  }
  return new FakeD1(db) as unknown as D1Database;
}

describe('rivalry head-to-head', () => {
  it('separa padrão de personalizada, espelha a perspectiva e é idempotente', async () => {
    const db = makeDb();
    const participants = [
      { accountId: 'u_ana', teamId: 't_ana' },
      { accountId: 'u_bob', teamId: 't_bob' },
    ];
    const standardResults = [
      { homeTeamId: 't_ana', awayTeamId: 't_bob', homeGoals: 3, awayGoals: 1, winner: 't_ana' },
      { homeTeamId: 't_bob', awayTeamId: 't_ana', homeGoals: 2, awayGoals: 2, winner: null },
    ] as MatchResult[];
    const customResults = [
      { homeTeamId: 't_bob', awayTeamId: 't_ana', homeGoals: 4, awayGoals: 1, winner: 't_bob' },
    ] as MatchResult[];

    await recordOnlineRivalries(db, 'online:ABCD:1', 'standard', participants, standardResults, 't_ana', 1000);
    await recordOnlineRivalries(db, 'online:ABCD:1', 'standard', participants, standardResults, 't_ana', 1001);
    await recordOnlineRivalries(db, 'online:WXYZ:1', 'custom', participants, customResults, 't_bob', 2000);

    const ana = await loadRivalry(db, 'u_ana', 'u_bob');
    expect(ana?.standard).toMatchObject({
      matches: 2, myWins: 1, theirWins: 0, draws: 1,
      myGoals: 5, theirGoals: 3, competitionsTogether: 1, myTitles: 1, theirTitles: 0,
    });
    expect(ana?.custom).toMatchObject({
      matches: 1, myWins: 0, theirWins: 1, draws: 0,
      myGoals: 1, theirGoals: 4, competitionsTogether: 1, myTitles: 0, theirTitles: 1,
    });

    const bob = await loadRivalry(db, 'u_bob', 'u_ana');
    expect(bob?.standard?.theirWins).toBe(1);
    expect(bob?.custom?.myWins).toBe(1);
  });
});
