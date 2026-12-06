import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS_VERSION, CAREER_ACCUMULATOR_VERSION, evaluateAchievements } from '../shared/game/achievements.js';
import { evaluateGameEvent, type GameEvent } from '../shared/game/events.js';
import { achievementRarity, ensureAchievementsCurrent, loadAchievements, loadCareer, loadCareerInWindow, syncAchievements } from './achievements.js';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;
type Param = string | number | null;
const toParam = (value: unknown): Param => value == null ? null : typeof value === 'number' || typeof value === 'string' ? value : String(value);

class FakeStatement {
  constructor(private readonly db: DatabaseSync, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params.map(toParam)); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
}

class FakeD1 {
  constructor(readonly db: DatabaseSync) {}
  readonly queries: string[] = [];
  failNextBatch = false;
  private batchQueue: Promise<void> = Promise.resolve();
  prepare(sql: string) { this.queries.push(sql); return new FakeStatement(this.db, sql); }
  async batch(statements: FakeStatement[]) {
    const turn = this.batchQueue;
    let release!: () => void;
    this.batchQueue = new Promise(resolve => { release = resolve; });
    await turn;
    if (this.failNextBatch) {
      this.failNextBatch = false;
      release();
      throw new Error('Injected achievement batch failure');
    }
    this.db.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      this.db.exec('COMMIT');
      return results;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    } finally {
      release();
    }
  }
}

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE profile_stats (user_id TEXT PRIMARY KEY, achievements_version INTEGER NOT NULL DEFAULT 0, achievements_processed_count INTEGER NOT NULL DEFAULT 0, competitions_completed INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE user_achievements (
      user_id TEXT NOT NULL, achievement_id TEXT NOT NULL, level INTEGER NOT NULL, progress INTEGER NOT NULL,
      detail TEXT, unlocked_at INTEGER, updated_at INTEGER, PRIMARY KEY (user_id, achievement_id)
    );
    CREATE TABLE user_playtime (user_id TEXT PRIMARY KEY, total_seconds INTEGER NOT NULL);
    CREATE TABLE competition_history (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, format_id TEXT NOT NULL, difficulty_id TEXT NOT NULL, mode TEXT NOT NULL,
      finish_stage TEXT, champion INTEGER NOT NULL, coach_id TEXT, crest_id TEXT, completed_at INTEGER NOT NULL,
      competition_points INTEGER NOT NULL, report_json TEXT NOT NULL
    );
    CREATE INDEX idx_competition_history_user_date ON competition_history(user_id, completed_at DESC);
    CREATE TABLE competition_records (competition_id TEXT NOT NULL, category TEXT NOT NULL, value INTEGER NOT NULL);
    CREATE INDEX idx_competition_records_comp_category_value ON competition_records(competition_id, category, value);
    CREATE TABLE user_achievement_career_projection (
      user_id TEXT PRIMARY KEY, algorithm_version INTEGER NOT NULL, processed_count INTEGER NOT NULL,
      cursor_completed_at INTEGER, cursor_id TEXT, state_json TEXT NOT NULL, updated_at INTEGER NOT NULL
    );
    INSERT INTO profile_stats (user_id, achievements_version, competitions_completed) VALUES ('u1', 0, 0);`);
  return db;
}

function addCompetition(db: DatabaseSync, input: {
  id: string; at: number; difficulty?: string; stage?: string; champion?: boolean; mode?: 'solo' | 'online'; coach?: string; crest?: string;
  wins?: number; losses?: number; goals?: number; points?: number; topGoals?: number;
}) {
  const {
    id, at, difficulty = 'gold', stage = 'leaguePhase', champion = false, mode = 'solo', coach = 'coach-a', crest = 'crest-a',
    wins = 8, losses = 1, goals = 30, points = 12, topGoals = 15,
  } = input;
  const career = {
    version: 1, knockoutLosses: 0, knockoutMatches: 3, shootoutWins: 0, finalWinMargin: champion ? 3 : 0,
    finalCleanSheetWin: champion, hatTricks: 1, bigWins: 2, cleanSheets: 3, assists: 8, leagueMatches: 8,
    leagueLosses: 0, leaguePosition: 1, ownTopScorer: true, finalChemistry: 110, finalPlainXI: true, finalMaxSameNation: 8,
    finalCredits: 100, missionsCompleted: 1, betsWon: 1, exactBets: 0, humanWins: mode === 'online' ? 2 : 0,
    winsBy5: 1, bestWinStreak: 5, bestUnbeatenStreak: 7, comebackWins: 1, threeGoalComebackWins: 0,
    threeScorerMatches: 2, tripleAssistMatches: 0, lateWinningMatches: 1, fiveGoalMatches: 2,
    setPieceGoals: 1, longRangeGoals: 1, headerGoals: 1, counterAttackGoals: 1, inMatchPenaltyGoals: 0,
    noRedCards: true, noReinforcements: true,
  };
  db.prepare(`INSERT INTO competition_history
    (id, user_id, format_id, difficulty_id, mode, finish_stage, champion, coach_id, crest_id, completed_at, competition_points, report_json)
    VALUES (?, 'u1', 'league_knockout', ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, difficulty, mode, stage, champion ? 1 : 0, coach, crest, at, points,
      JSON.stringify({ wins, draws: 2, losses, games: 11, goals, goalsAgainst: 10, humanPlayers: mode === 'online' ? 4 : null, career }));
  db.prepare('INSERT INTO competition_records (competition_id, category, value) VALUES (?, ?, ?)').run(id, 'goals', topGoals);
  db.prepare('UPDATE profile_stats SET competitions_completed = competitions_completed + 1 WHERE user_id = ?').run('u1');
}

async function expectSameAsFullHistory(d1: FakeD1) {
  const history = await loadCareer(d1 as unknown as D1Database, 'u1');
  const expected = evaluateAchievements(history);
  const actual = await loadAchievements(d1 as unknown as D1Database, 'u1');
  expect(actual.map(({ id, level, progress, detail }) => ({ id, level, progress, detail }))).toEqual(expected);
}

const historyQueries = (queries: string[]) => queries.filter(sql => sql.includes('FROM competition_history'));

describe('achievement career projection', () => {
  it('keeps event progress unchanged while looking up only record categories used by event objectives', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    addCompetition(db, { id: 'event-match', at: 1500, topGoals: 20 });
    db.prepare('INSERT INTO competition_records (competition_id, category, value) VALUES (?, ?, ?)').run('event-match', 'assists', 12);
    db.prepare('INSERT INTO competition_records (competition_id, category, value) VALUES (?, ?, ?)').run('event-match', 'saves', 30);
    db.prepare('INSERT INTO competition_records (competition_id, category, value) VALUES (?, ?, ?)').run('event-match', 'effective_overall', 99);

    const fullCareer = await loadCareer(d1 as unknown as D1Database, 'u1');
    const eventCareer = await loadCareerInWindow(d1 as unknown as D1Database, 'u1', 1000, 2000);
    const event: GameEvent = {
      id: 'test-event', name: 'Test event', description: '', startsAt: 1000, endsAt: 2000,
      objectives: [
        { id: 'goals', label: 'Goals', target: 1, counts: competition => competition.topPlayerGoals >= 18 },
        { id: 'assists', label: 'Assists', target: 1, counts: competition => competition.topPlayerAssists >= 10 },
      ],
    };

    expect(eventCareer).toHaveLength(1);
    expect(eventCareer[0].topPlayerGoals).toBe(20);
    expect(eventCareer[0].topPlayerAssists).toBe(12);
    expect(eventCareer[0].topKeeperSaves).toBe(0);
    expect(eventCareer[0].topPlayerOverall).toBe(0);
    expect(evaluateGameEvent(event, eventCareer)).toEqual(evaluateGameEvent(event, fullCareer));
    expect(d1.queries.at(-1)).toContain("r.category IN ('goals', 'assists')");

    const plan = db.prepare(`EXPLAIN QUERY PLAN SELECT h.id, MAX(r.value)
      FROM competition_history h
      LEFT JOIN competition_records r ON r.competition_id = h.id AND r.category IN ('goals', 'assists')
      WHERE h.user_id = ? AND h.completed_at >= ? AND h.completed_at < ?
      GROUP BY h.id`).all('u1', 1000, 2000) as { detail: string }[];
    expect(plan.map(row => row.detail).join(' ')).toContain('idx_competition_records_comp_category_value');
    db.close();
  });

  it('backfills once, then reads only rows after the ordered cursor and repairs out-of-order history', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    addCompetition(db, { id: 'a', at: 1000, difficulty: 'bronze', stage: 'champion', champion: true, coach: 'one', crest: 'red' });
    addCompetition(db, { id: 'b', at: 2000, difficulty: 'legendary', stage: 'runnerUp', coach: 'two', crest: 'blue', mode: 'online' });

    await syncAchievements(d1 as unknown as D1Database, 'u1', 10);
    expect(historyQueries(d1.queries)).toHaveLength(1);
    await expectSameAsFullHistory(d1);
    const projection = db.prepare('SELECT processed_count, cursor_completed_at, cursor_id FROM user_achievement_career_projection').get();
    expect(projection).toEqual({ processed_count: 2, cursor_completed_at: 2000, cursor_id: 'b' });

    d1.queries.length = 0;
    addCompetition(db, { id: 'c', at: 3000, difficulty: 'immortal', stage: 'champion', champion: true, coach: 'one', crest: 'red' });
    await syncAchievements(d1 as unknown as D1Database, 'u1', 20);
    const incremental = historyQueries(d1.queries);
    expect(incremental).toHaveLength(1);
    expect(incremental[0]).toMatch(/h\.completed_at > \? OR \(h\.completed_at = \? AND h\.id > \?\)/);
    expect(incremental[0]).toMatch(/LIMIT \?/);
    const plan = db.prepare(`EXPLAIN QUERY PLAN SELECT h.id FROM competition_history h
      WHERE h.user_id = ? AND (h.completed_at > ? OR (h.completed_at = ? AND h.id > ?))
      ORDER BY h.completed_at ASC, h.id ASC LIMIT ?`).all('u1', 2000, 2000, 'b', 1) as { detail: string }[];
    expect(plan.map(row => row.detail).join(' ')).toContain('idx_competition_history_user_date');
    const eventPlan = db.prepare(`EXPLAIN QUERY PLAN SELECT h.id FROM competition_history h
      WHERE h.user_id = ? AND h.completed_at >= ? AND h.completed_at < ?
      ORDER BY h.completed_at ASC, h.id ASC`).all('u1', 1000, 3000) as { detail: string }[];
    expect(eventPlan.map(row => row.detail).join(' ')).toContain('idx_competition_history_user_date');
    await expectSameAsFullHistory(d1);

    d1.queries.length = 0;
    await syncAchievements(d1 as unknown as D1Database, 'u1', 30);
    expect(historyQueries(d1.queries)).toHaveLength(0);

    d1.queries.length = 0;
    addCompetition(db, { id: '0', at: 1500, difficulty: 'gold', stage: 'champion', champion: true, coach: 'two', crest: 'red' });
    await syncAchievements(d1 as unknown as D1Database, 'u1', 40);
    expect(historyQueries(d1.queries).some(sql => !sql.includes('h.completed_at > ? OR'))).toBe(true);
    await expectSameAsFullHistory(d1);
    db.close();
  });

  it('uses compare-and-set under concurrent synchronization without duplicating competitions', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    addCompetition(db, { id: 'a', at: 1000, stage: 'champion', champion: true });
    await syncAchievements(d1 as unknown as D1Database, 'u1', 10);
    addCompetition(db, { id: 'b', at: 2000, stage: 'champion', champion: true });
    await Promise.all([
      syncAchievements(d1 as unknown as D1Database, 'u1', 20),
      syncAchievements(d1 as unknown as D1Database, 'u1', 21),
    ]);
    expect(db.prepare('SELECT processed_count FROM user_achievement_career_projection').get()).toEqual({ processed_count: 2 });
    await expectSameAsFullHistory(d1);
    expect(await syncAchievements(d1 as unknown as D1Database, 'u1', 30)).toEqual([]);
    db.close();
  });

  it('reconciles a competition whose post-save achievement sync failed on the next account access', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    addCompetition(db, { id: 'a', at: 1000 });
    await syncAchievements(d1 as unknown as D1Database, 'u1', 10);
    addCompetition(db, { id: 'b', at: 2000, stage: 'champion', champion: true });
    d1.queries.length = 0;

    await ensureAchievementsCurrent(d1 as unknown as D1Database, 'u1');

    expect(historyQueries(d1.queries)).toHaveLength(1);
    expect(historyQueries(d1.queries)[0]).toMatch(/h\.completed_at > \?/);
    expect(db.prepare('SELECT processed_count FROM user_achievement_career_projection').get()).toEqual({ processed_count: 2 });
    await expectSameAsFullHistory(d1);
    db.close();
  });

  it('retries achievement persistence if projection save succeeded but the achievement batch failed', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    addCompetition(db, { id: 'a', at: 1000 });
    await syncAchievements(d1 as unknown as D1Database, 'u1', 10);
    addCompetition(db, { id: 'b', at: 2000, stage: 'champion', champion: true });

    d1.failNextBatch = true;
    await expect(syncAchievements(d1 as unknown as D1Database, 'u1', 20)).rejects.toThrow('Injected achievement batch failure');
    expect(db.prepare('SELECT competitions_completed, achievements_processed_count FROM profile_stats').get())
      .toEqual({ competitions_completed: 2, achievements_processed_count: 1 });
    expect(db.prepare('SELECT processed_count FROM user_achievement_career_projection').get()).toEqual({ processed_count: 2 });

    d1.queries.length = 0;
    await ensureAchievementsCurrent(d1 as unknown as D1Database, 'u1');

    expect(historyQueries(d1.queries)).toHaveLength(0);
    expect(db.prepare('SELECT competitions_completed, achievements_processed_count FROM profile_stats').get())
      .toEqual({ competitions_completed: 2, achievements_processed_count: 2 });
    await expectSameAsFullHistory(d1);
    db.close();
  });

  it('rebuilds an absent or invalid projection without changing achievement results', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    addCompetition(db, { id: 'a', at: 1000, difficulty: 'silver', stage: 'semifinalist' });
    await syncAchievements(d1 as unknown as D1Database, 'u1', 10);
    db.prepare(`UPDATE user_achievement_career_projection SET algorithm_version = 0 WHERE user_id = 'u1'`).run();
    d1.queries.length = 0;
    await syncAchievements(d1 as unknown as D1Database, 'u1', 15);
    expect(historyQueries(d1.queries).some(sql => !sql.includes('h.completed_at > ? OR'))).toBe(true);
    db.prepare(`UPDATE user_achievement_career_projection SET state_json = '{bad json' WHERE user_id = 'u1'`).run();
    d1.queries.length = 0;
    await syncAchievements(d1 as unknown as D1Database, 'u1', 20);
    expect(historyQueries(d1.queries).some(sql => !sql.includes('h.completed_at > ? OR'))).toBe(true);
    expect(db.prepare('SELECT algorithm_version FROM user_achievement_career_projection').get()).toEqual({ algorithm_version: CAREER_ACCUMULATOR_VERSION });
    expect(db.prepare('SELECT achievements_version FROM profile_stats').get()).toEqual({ achievements_version: ACHIEVEMENTS_VERSION });
    await expectSameAsFullHistory(d1);
    db.close();
  });
});

describe('achievement rarity cache', () => {
  it('reads every account once per window and recomputes after it', async () => {
    const db = database();
    const d1 = new FakeD1(db);
    db.prepare('INSERT OR REPLACE INTO profile_stats (user_id, achievements_version, competitions_completed) VALUES (?, ?, 1)').run('u1', ACHIEVEMENTS_VERSION);
    const handle = d1 as unknown as D1Database;
    const first = await achievementRarity(handle, 1_000);
    const reads = d1.queries.length;
    expect(reads).toBeGreaterThan(0);
    expect(first.players).toBe(1);
    db.prepare('INSERT INTO profile_stats (user_id, achievements_version, competitions_completed) VALUES (?, ?, 1)').run('u2', ACHIEVEMENTS_VERSION);
    expect((await achievementRarity(handle, 1_000 + 60_000)).players).toBe(1);
    expect(d1.queries.length).toBe(reads);
    expect((await achievementRarity(handle, 1_000 + 31 * 60_000)).players).toBe(2);
    db.close();
  });
});
