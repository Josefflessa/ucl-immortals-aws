import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ensureAlbum, syncCampaignGrants } from './album';
import { claimAchievementRewards, loadAchievementRewardClaims } from './achievements';
import { syncEventRewards } from './events';
import { signatureOf } from './sync-checkpoint';
import { ACHIEVEMENTS } from '../shared/game/achievements';
import { GAME_EVENT_BY_ID } from '../shared/game/events';

// ── A minimal D1 over node:sqlite that also records every statement (as in events.test.ts) ──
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
  constructor(private readonly d1: FakeD1, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.d1, this.sql, params.map(toParam)); }
  async first<T>() { this.d1.queries.push(this.sql); return (this.d1.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { this.d1.queries.push(this.sql); return { results: this.d1.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { this.d1.queries.push(this.sql); return this.runSync(); }
  runSync() { const result = this.d1.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
}
class FakeD1 {
  queries: string[] = [];
  constructor(readonly db: DatabaseSync) {}
  prepare(sql: string) { return new FakeStatement(this, sql); }
  async batch(statements: FakeStatement[]) {
    this.db.exec('BEGIN');
    try {
      const results = statements.map(statement => { this.queries.push(statement.sql); return statement.runSync(); });
      this.db.exec('COMMIT');
      return results;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  /** Statements that touch `table` since the last reset. */
  touching(table: string) { return this.queries.filter(sql => sql.includes(table)); }
  reset() { this.queries = []; }
}
const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
function setup() {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
  return { db, fake: new FakeD1(db), d1: undefined as unknown as D1Database };
}
function account() {
  const t = setup();
  t.d1 = t.fake as unknown as D1Database;
  return t;
}

let seq = 0;
/** Saves a competition the way the API does: history row plus the counter bumped with it. */
function saveCompetition(db: DatabaseSync, at: number, report: Record<string, unknown> = {}, difficulty = 'legendary') {
  db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
    VALUES (?, 'u1', 'online', ?, 'league_knockout', 'T', 0, ?, ?)`).run(`c${++seq}`, difficulty, JSON.stringify(report), at);
  db.prepare(`INSERT INTO profile_stats (user_id, competitions_completed, updated_at) VALUES ('u1', 1, ?)
    ON CONFLICT(user_id) DO UPDATE SET competitions_completed = competitions_completed + 1`).run(at);
}

describe('signatureOf', () => {
  it('is stable, order-sensitive and sees function bodies', () => {
    expect(signatureOf([1, 'a'])).toBe(signatureOf([1, 'a']));
    expect(signatureOf([1, 'a'])).not.toBe(signatureOf(['a', 1]));
    expect(signatureOf({ counts: (n: number) => n > 1 })).not.toBe(signatureOf({ counts: (n: number) => n > 2 }));
  });
});

describe('event rewards checkpoint', () => {
  const halloween = GAME_EVENT_BY_ID.get('gramado-halloween-2026')!;
  const now = halloween.startsAt + 60_000;
  const progress = (states: Awaited<ReturnType<typeof syncEventRewards>>['states']) => states.find(state => state.id === halloween.id)!;

  it('does not read the competition history again while nothing changed, and returns the same states', async () => {
    const { db, fake, d1 } = account();
    saveCompetition(db, now, { career: { version: 1, winsBy5: 6 } });
    const first = await syncEventRewards(d1, 'u1', now);
    expect(fake.touching('FROM competition_history').length).toBeGreaterThan(0);

    fake.reset();
    const second = await syncEventRewards(d1, 'u1', now);
    expect(fake.touching('FROM competition_history')).toEqual([]);
    expect(second.states).toEqual(first.states);
    expect(progress(second.states)).toMatchObject({ completed: false });
    expect(progress(second.states).objectives[0].progress).toBe(6);
  });

  it('evaluates again and grants once a new competition is saved', async () => {
    const { db, fake, d1 } = account();
    saveCompetition(db, now, { career: { version: 1, winsBy5: 6 } });
    await syncEventRewards(d1, 'u1', now);
    await syncEventRewards(d1, 'u1', now);

    saveCompetition(db, now, { career: { version: 1, winsBy5: 14 } });
    fake.reset();
    const done = await syncEventRewards(d1, 'u1', now);
    expect(fake.touching('FROM competition_history').length).toBeGreaterThan(0);
    expect(done.pitchesUnlocked.filter(pitch => pitch.eventId === halloween.id)).toEqual([{ pitchKey: 'halloween', eventId: halloween.id }]);

    fake.reset();
    const again = await syncEventRewards(d1, 'u1', now);
    expect(fake.touching('FROM competition_history')).toEqual([]);
    expect(again.pitchesUnlocked).toEqual([]);
    expect(progress(again.states)).toMatchObject({ completed: true, pitchUnlocked: true });
  });

  it('keeps showing live status from the clock even when the evaluation is reused', async () => {
    const { db, d1 } = account();
    saveCompetition(db, now, { career: { version: 1, winsBy5: 6 } });
    await syncEventRewards(d1, 'u1', now);
    const later = await syncEventRewards(d1, 'u1', halloween.endsAt + 1);
    expect(progress(later.states).status).toBe('ended');
  });

  it('falls back to a full evaluation when the stored payload is damaged', async () => {
    const { db, fake, d1 } = account();
    saveCompetition(db, now, { career: { version: 1, winsBy5: 6 } });
    await syncEventRewards(d1, 'u1', now);
    db.prepare(`UPDATE user_sync_checkpoints SET payload = '{"broken":' WHERE user_id = 'u1' AND kind = 'events'`).run();

    fake.reset();
    const result = await syncEventRewards(d1, 'u1', now);
    expect(fake.touching('FROM competition_history').length).toBeGreaterThan(0);
    expect(progress(result.states).objectives[0].progress).toBe(6);
    const stored = db.prepare(`SELECT payload FROM user_sync_checkpoints WHERE user_id = 'u1' AND kind = 'events'`).get() as { payload: string };
    expect(() => JSON.parse(stored.payload)).not.toThrow();
  });

  it('never trusts a checkpoint for an account without a stats row', async () => {
    const { db, fake, d1 } = account();
    db.prepare(`INSERT INTO competition_history
      (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
      VALUES ('x1', 'u1', 'online', 'legendary', 'league_knockout', 'T', 0, ?, ?)`).run(JSON.stringify({ career: { version: 1, winsBy5: 6 } }), now);
    await syncEventRewards(d1, 'u1', now);
    fake.reset();
    await syncEventRewards(d1, 'u1', now);
    expect(fake.touching('FROM competition_history').length).toBeGreaterThan(0);
  });
});

describe('campaign grants checkpoint', () => {
  it('skips the history scan until a new competition is saved, then claims it exactly once', async () => {
    const { db, fake, d1 } = account();
    const albumAt = await ensureAlbum(d1, 'u1', 1_000);
    saveCompetition(db, 2_000, {}, 'gold');
    const first = await syncCampaignGrants(d1, 'u1', albumAt, 3_000);
    expect(first.length).toBeGreaterThan(0);

    fake.reset();
    expect(await syncCampaignGrants(d1, 'u1', albumAt, 3_500)).toEqual([]);
    expect(fake.touching('FROM competition_history')).toEqual([]);

    saveCompetition(db, 4_000, {}, 'gold');
    fake.reset();
    const next = await syncCampaignGrants(d1, 'u1', albumAt, 5_000);
    expect(fake.touching('FROM competition_history').length).toBeGreaterThan(0);
    expect(next.length).toBeGreaterThan(0);
    expect((db.prepare('SELECT COUNT(*) AS n FROM album_competition_grants').get() as { n: number }).n).toBe(2);
  });

  it('keeps working while the checkpoint table is missing (migration not applied yet)', async () => {
    const { db, d1 } = account();
    const albumAt = await ensureAlbum(d1, 'u1', 1_000);
    saveCompetition(db, 2_000, {}, 'gold');
    db.exec('DROP TABLE user_sync_checkpoints');
    expect((await syncCampaignGrants(d1, 'u1', albumAt, 3_000)).length).toBeGreaterThan(0);
  });
});

describe('achievement pack rewards (collected on the achievements screen)', () => {
  const inventory = (db: DatabaseSync) => db.prepare(`SELECT item_key, quantity FROM user_inventory WHERE user_id = 'u1' ORDER BY item_key`).all();
  const setLevel = (db: DatabaseSync, id: string, level: number) => db.prepare(`INSERT INTO user_achievements (user_id, achievement_id, level, progress, detail, unlocked_at, updated_at)
    VALUES ('u1', ?, ?, 1, NULL, 1, 1) ON CONFLICT(user_id, achievement_id) DO UPDATE SET level = excluded.level`).run(id, level);

  it('reaching a level grants nothing until it is collected, then pays each level once', async () => {
    const { db, d1 } = account();
    const id = ACHIEVEMENTS[0].id;
    setLevel(db, id, 2);
    expect(inventory(db)).toEqual([]);
    expect(await loadAchievementRewardClaims(d1, 'u1')).toEqual([]);

    expect(await claimAchievementRewards(d1, 'u1', [{ id, level: 1 }], 10)).toEqual([{ id, level: 1 }]);
    expect(inventory(db)).toEqual([{ item_key: 'pack:bronze', quantity: 1 }]);
    // A repeated or double tap adds nothing.
    expect(await claimAchievementRewards(d1, 'u1', [{ id, level: 1 }], 11)).toEqual([]);
    expect(await claimAchievementRewards(d1, 'u1', 'all', 12)).toEqual([{ id, level: 2 }]);
    expect(await claimAchievementRewards(d1, 'u1', 'all', 13)).toEqual([]);
    expect(inventory(db)).toEqual([{ item_key: 'pack:bronze', quantity: 1 }, { item_key: 'pack:silver', quantity: 1 }]);
  });

  it('two concurrent claims of the same level deliver one pack', async () => {
    const { db, d1 } = account();
    const id = ACHIEVEMENTS[0].id;
    setLevel(db, id, 1);
    const results = await Promise.all([claimAchievementRewards(d1, 'u1', 'all', 10), claimAchievementRewards(d1, 'u1', 'all', 10)]);
    expect(results.flat()).toHaveLength(1);
    expect(inventory(db)).toEqual([{ item_key: 'pack:bronze', quantity: 1 }]);
  });

  it('ignores levels the account has not reached and unknown levels', async () => {
    const { db, d1 } = account();
    const id = ACHIEVEMENTS[0].id;
    setLevel(db, id, 1);
    expect(await claimAchievementRewards(d1, 'u1', [{ id, level: 3 }, { id, level: 0 }, { id: 'nope', level: 1 }], 10)).toEqual([]);
    expect(inventory(db)).toEqual([]);
  });

  it('an old account keeps what it was already given and can collect only the rest', async () => {
    const { db, d1 } = account();
    const id = ACHIEVEMENTS[0].id;
    setLevel(db, id, 3);
    // Rows written by the old automatic delivery: no token, pack already in the inventory.
    db.prepare(`INSERT INTO user_achievement_pack_rewards (user_id, achievement_id, level, granted_at) VALUES ('u1', ?, 1, 5), ('u1', ?, 2, 5)`).run(id, id);
    db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES ('u1', 'pack:bronze', 1, 5), ('u1', 'pack:silver', 1, 5)`).run();
    expect(await loadAchievementRewardClaims(d1, 'u1')).toEqual([{ id, level: 1 }, { id, level: 2 }]);
    expect(await claimAchievementRewards(d1, 'u1', 'all', 10)).toEqual([{ id, level: 3 }]);
    expect(inventory(db)).toEqual([
      { item_key: 'pack:bronze', quantity: 1 }, { item_key: 'pack:gold', quantity: 1 }, { item_key: 'pack:silver', quantity: 1 },
    ]);
  });
});

describe('ensureAlbum', () => {
  it('does not rewrite an existing album row and still moves created_at back when asked with an earlier time', async () => {
    const { fake, d1 } = account();
    expect(await ensureAlbum(d1, 'u1', 5_000)).toBe(5_000);
    fake.reset();
    expect(await ensureAlbum(d1, 'u1', 9_000)).toBe(5_000);
    expect(fake.touching('INSERT INTO user_album')).toEqual([]);
    expect(await ensureAlbum(d1, 'u1', 2_000)).toBe(2_000);
  });
});
