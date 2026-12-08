import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAccountRequest } from './account-api';
import { competitionStagePoints } from '../shared/game/competitionRanking';
import { ALL_UNIQUE_CARDS, PLAYERS } from '../shared/game/gameData';

// ── A minimal D1 over node:sqlite (same SQLite engine D1 runs) ──
// Loaded through require: Vite's resolver does not know the node:sqlite builtin yet.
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
  runSync() { this.db.prepare(this.sql).run(...this.params); }
}

class FakeD1 {
  constructor(readonly db: DatabaseSync) {}
  prepare(sql: string) { return new FakeStatement(this.db, sql); }
  async batch(statements: FakeStatement[]) {
    this.db.exec('BEGIN');
    try {
      for (const statement of statements) statement.runSync();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return [];
  }
}

const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
const migrationFiles = readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort();

function database(upTo?: string) {
  const db = new DatabaseSync(':memory:');
  for (const file of migrationFiles) {
    if (upTo && file > upTo) break;
    db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  return db;
}

function api(db: DatabaseSync) {
  const env = { DB: new FakeD1(db) as unknown as D1Database };
  const call = async (path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) => {
    const response = await handleAccountRequest(new Request(`http://localhost${path}`, {
      method: init.method ?? 'GET',
      headers: { 'content-type': 'application/json', ...(init.cookie ? { cookie: init.cookie } : {}) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }), env);
    if (!response) throw new Error(`no route for ${path}`);
    return { status: response.status, body: await response.json() as any, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '' };
  };
  const register = async (username: string) => {
    const created = await call('/api/auth/register', { method: 'POST', body: { username, password: 'senha-segura-123' } });
    expect(created.status).toBeLessThan(300);
    const session = await call('/api/auth/login', { method: 'POST', body: { username, password: 'senha-segura-123' } });
    expect(session.status).toBe(200);
    return session.cookie;
  };
  return { call, register };
}

const soloHistory = (difficultyId: string, extra: Record<string, unknown> = {}) => ({
  mode: 'solo',
  difficultyId,
  formatId: 'league_knockout',
  teamName: 'Time Teste',
  report: { version: 1, games: 10, wins: 6, draws: 2, losses: 2, goals: 20 },
  ...extra,
});

describe('ranked difficulties', () => {
  it('scores every difficulty from the stage on the server, ignoring forged points', async () => {
    const { call, register } = api(database());
    const cookie = await register('jogador1');

    const goldTitle = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', { champion: true, finishStage: 'champion' }) });
    expect(goldTitle.status).toBe(201);
    // A forged total never counts: the stage and the difficulty decide.
    await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('bronze', { finishStage: 'roundOf16', competitionPoints: 100 }) });
    // An older client only sends the full-table points; they still identify the stage.
    await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('immortal', { competitionPoints: 60 }) });

    const invalid = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('impossible', { finishStage: 'champion' }) });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe('invalid_difficulty');

    const history = await call('/api/account/history?page=1', { cookie });
    const byDifficulty = Object.fromEntries(history.body.history.map((row: any) => [row.difficulty_id, row]));
    expect(byDifficulty.gold).toMatchObject({ finish_stage: 'champion', competition_points: 45 });
    expect(byDifficulty.bronze).toMatchObject({ finish_stage: 'roundOf16', competition_points: competitionStagePoints('roundOf16', 'bronze') });
    expect(byDifficulty.immortal).toMatchObject({ finish_stage: 'semifinalist', competition_points: 60 });

    const overall = await call('/api/leaderboards/score');
    expect(overall.body.ranking[0]).toMatchObject({ username: 'jogador1', points: 45 + 3 + 60, titles: 1 });
    const goldOnly = await call('/api/leaderboards/score?difficulty=gold');
    expect(goldOnly.body.ranking[0]).toMatchObject({ points: 45, titles: 1 });
    expect((await call('/api/leaderboards/score?difficulty=legendary')).body.ranking).toEqual([]);
    expect((await call('/api/leaderboards/score?difficulty=nope')).status).toBe(400);

    const position = await call('/api/account/leaderboards/score-position?difficulty=bronze', { cookie });
    expect(position.body).toMatchObject({ position: 1, points: 3, status: 'ranked', difficulty: 'bronze' });

    const me = await call('/api/auth/me', { cookie });
    expect(me.body.account.stats.finishCounts).toMatchObject({ champion: 1, roundOf16: 1, semifinal: 1 });
    expect(me.body.account.stats.finishCountsByDifficulty).toMatchObject({
      gold: { champion: 1 },
      bronze: { roundOf16: 1 },
      immortal: { semifinal: 1 },
    });

    const profile = await call('/api/account/profile', { cookie });
    expect(profile.body.account.stats.finishCounts).toMatchObject({ champion: 1, roundOf16: 1, semifinal: 1 });
  });

  it('keeps the card of a record holder sold before the end of the competition', async () => {
    const { call, register } = api(database());
    const cookie = await register('vendido');
    const [onRoster, sold] = [PLAYERS[0]!, PLAYERS[1]!];
    const body = soloHistory('gold', {
      sourceKey: 'solo:sold-record',
      records: [{ category: 'goals', playerId: sold.id, playerName: sold.shortName, value: 9 }],
      report: {
        version: 1, games: 10, goals: 20,
        historySnapshot: { playerTeam: { players: [onRoster] }, recordCards: [sold] },
      },
    });
    expect((await call('/api/account/history', { method: 'POST', cookie, body })).status).toBe(201);
    const record = (await call('/api/account/records', { cookie })).body.records.find((entry: any) => entry.category === 'goals');
    expect(record.player_card).toMatchObject({ id: sold.id, shortName: sold.shortName });
  });

  it('ranks personal records within their own difficulty', async () => {
    const { call, register } = api(database());
    const first = await register('artilheiro');
    const second = await register('rival');
    const record = (value: number) => [{ category: 'goals', playerId: 'p1', playerName: 'Craque', value }];

    await call('/api/account/history', { method: 'POST', cookie: first, body: soloHistory('immortal', { finishStage: 'leaguePhase', records: record(10) }) });
    await call('/api/account/history', { method: 'POST', cookie: first, body: soloHistory('bronze', { finishStage: 'leaguePhase', records: record(30) }) });
    await call('/api/account/history', { method: 'POST', cookie: second, body: soloHistory('immortal', { finishStage: 'leaguePhase', records: record(12) }) });

    const records = (await call('/api/account/records', { cookie: first })).body.records;
    const goals = Object.fromEntries(records.filter((r: any) => r.category === 'goals').map((r: any) => [r.difficulty_id, r]));
    // 30 on Bronze is #1 there; it must not hide the Imortal record or outrank the rival.
    expect(goals.bronze).toMatchObject({ value: 30, rank_position: 1 });
    expect(goals.immortal).toMatchObject({ value: 10, rank_position: 2 });

    const publicImmortal = (await call('/api/records?category=goals&difficulty=immortal')).body.records;
    expect(publicImmortal.map((r: any) => r.value)).toEqual([12, 10]);
    expect((await call('/api/records?difficulty=nope')).status).toBe(400);
  });

  it('keeps global rank ordering for personal records, including equal values and timestamps', async () => {
    const db = database();
    const { call, register } = api(db);
    const owner = await register('rankowner');
    const rival = await register('rankrival');
    const save = async (cookie: string, difficultyId: string, value: number) => {
      const result = await call('/api/account/history', {
        method: 'POST', cookie,
        body: soloHistory(difficultyId, { records: [{ category: 'goals', playerId: 'p1', playerName: 'Craque', value }] }),
      });
      expect(result.status).toBe(201);
      return String(result.body.id);
    };
    const setRecord = (competitionId: string, id: string, createdAt: number, verified = 1) => {
      db.prepare('UPDATE competition_records SET id = ?, created_at = ?, verified = ? WHERE competition_id = ?')
        .run(id, createdAt, verified, competitionId);
    };

    const ownerBest = await save(owner, 'gold', 10);
    const ownerLower = await save(owner, 'gold', 8);
    const higher = await save(rival, 'gold', 12);
    const earlierTie = await save(rival, 'gold', 10);
    const sameTimeTie = await save(rival, 'gold', 10);
    const laterTie = await save(rival, 'gold', 10);
    const otherDifficulty = await save(rival, 'bronze', 99);
    const unverified = await save(rival, 'gold', 999);

    setRecord(higher, 'record-better', 100);
    setRecord(earlierTie, 'record-earlier', 150);
    setRecord(sameTimeTie, 'a-record-same-time', 200);
    setRecord(ownerBest, 'z-record-owner', 200);
    setRecord(laterTie, 'record-later', 300);
    setRecord(otherDifficulty, 'record-other-difficulty', 200);
    setRecord(unverified, 'record-unverified', 200, 0);
    setRecord(ownerLower, 'record-owner-lower', 50);

    const records = (await call('/api/account/records', { cookie: owner })).body.records;
    const personalGoal = records.find((record: any) => record.difficulty_id === 'gold' && record.category === 'goals');
    expect(personalGoal).toMatchObject({ value: 10, rank_position: 4 });
  });

  it('migrates existing campaigns: stage backfilled, points weighted, Imortal untouched', () => {
    const db = database('0011_backfill_online_competition_points.sql');
    db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
    const insert = db.prepare(`INSERT INTO competition_history
      (id, user_id, mode, difficulty_id, format_id, team_name, champion, competition_points, report_json, completed_at)
      VALUES (?, 'u1', 'online', ?, 'league_knockout', 'T', ?, ?, '{}', 0)`);
    insert.run('imm', 'immortal', 1, 100);
    insert.run('gold-semi', 'gold', 0, 60);
    insert.run('legend-playoff', 'legendary', 0, 15);
    insert.run('bronze-league', 'bronze', 0, 5);
    insert.run('odd', 'normal', 0, 40);
    insert.run('unscored', 'immortal', 0, 0);

    db.exec(readFileSync(join(MIGRATIONS_DIR, '0012_ranked_difficulties.sql'), 'utf8'));
    const rows = Object.fromEntries((db.prepare('SELECT id, finish_stage, competition_points FROM competition_history').all() as any[])
      .map(row => [row.id, row]));
    expect(rows.imm).toMatchObject({ finish_stage: 'champion', competition_points: 100 });
    expect(rows['gold-semi']).toMatchObject({ finish_stage: 'semifinalist', competition_points: competitionStagePoints('semifinalist', 'gold') });
    expect(rows['legend-playoff']).toMatchObject({ finish_stage: 'playoff', competition_points: competitionStagePoints('playoff', 'legendary') });
    expect(rows['bronze-league']).toMatchObject({ finish_stage: 'leaguePhase', competition_points: 1 });
    // Unknown difficulty keeps its points; a row without a stage keeps 0.
    expect(rows.odd).toMatchObject({ finish_stage: 'quarterfinalist', competition_points: 40 });
    expect(rows.unscored).toMatchObject({ finish_stage: null, competition_points: 0 });
  });
});

describe('achievements and showcase', () => {
  it('unlocks from the history, reports only new levels and never loses them', async () => {
    const { call, register } = api(database());
    const cookie = await register('campeao');
    const title = (difficultyId: string, extra: Record<string, unknown> = {}) => soloHistory(difficultyId, {
      champion: true, finishStage: 'champion',
      report: { version: 1, games: 14, wins: 12, draws: 2, losses: 0, goals: 46, goalsAgainst: 7 },
      ...extra,
    });

    const first = await call('/api/account/history', { method: 'POST', cookie, body: title('gold') });
    const unlocked = Object.fromEntries(first.body.achievementsUnlocked.map((u: any) => [u.id, u.level]));
    // One title is no longer enough for the repeated-title medals.
    expect(unlocked).toMatchObject({ firepower: 2 });
    expect(unlocked.trophy_collector).toBeUndefined();
    expect(unlocked.unbeaten).toBeUndefined();
    expect(unlocked.iron_wall).toBeUndefined();
    expect(unlocked.veteran).toBeUndefined();

    const second = await call('/api/account/history', { method: 'POST', cookie, body: title('immortal') });
    const secondUnlocks = Object.fromEntries(second.body.achievementsUnlocked.map((u: any) => [u.id, u.level]));
    // Only what this campaign added: it advances cumulative achievements and
    // unlocks the first Imortal achievements.
    expect(secondUnlocks).toMatchObject({ ladder: 2, immortal_legend: 1, explorer: 2, unbeaten: 1 });
    expect(secondUnlocks.trophy_collector).toBeUndefined();
    expect(secondUnlocks.immortal_challenge).toBeUndefined();

    const own = (await call('/api/account/achievements', { cookie })).body;
    const state = Object.fromEntries(own.achievements.map((a: any) => [a.id, a]));
    expect(state.trophy_collector).toMatchObject({ level: 0, progress: 2 });
    expect(own.rarity.players).toBe(1);
    expect(own.rarity.percentByAchievement.trophy_collector[0]).toBe(0);
    // Nothing chosen yet: the mural is filled automatically, best levels first.
    expect(own.showcase.automatic).toBe(true);
    const firstShowcaseItem = own.showcase.items[0];
    expect(firstShowcaseItem.type).toBe('achievement');
    expect(state[firstShowcaseItem.id].level).toBe(Math.max(...Object.values(state).map((achievement: any) => achievement.level)));
  });

  it('pins only owned items and shows the pick on the public profile', async () => {
    const { call, register } = api(database());
    const cookie = await register('colecionador');
    await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('legendary', {
      champion: true, finishStage: 'champion',
      report: { version: 1, games: 14, wins: 10, draws: 2, losses: 2, goals: 30, goalsAgainst: 15 },
      records: [{ category: 'goals', playerId: 'p1', playerName: 'Craque', value: 15 }],
    }) });
    for (let index = 0; index < 2; index += 1) {
      await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('legendary', { champion: true, finishStage: 'champion' }) });
    }

    const notOwned = await call('/api/account/showcase', { method: 'PUT', cookie, body: { items: [{ type: 'achievement', id: 'immortal_legend' }] } });
    expect(notOwned.status).toBe(400);
    expect(notOwned.body.error).toBe('showcase_item_not_owned');
    const wrongRecord = await call('/api/account/showcase', { method: 'PUT', cookie, body: { items: [{ type: 'record', difficultyId: 'immortal', category: 'goals' }] } });
    expect(wrongRecord.status).toBe(400);

    const pick = [{ type: 'record', difficultyId: 'legendary', category: 'goals' }, { type: 'achievement', id: 'trophy_collector' }];
    const saved = await call('/api/account/showcase', { method: 'PUT', cookie, body: { items: pick } });
    expect(saved.status).toBe(200);

    const visitor = await call('/api/users/colecionador');
    expect(visitor.body.achievements.showcase).toEqual({ items: pick, automatic: false });
    expect(visitor.body.achievements.achievements.find((a: any) => a.id === 'trophy_collector').level).toBe(1);

    // Clearing the pick goes back to the automatic mural.
    await call('/api/account/showcase', { method: 'PUT', cookie, body: { items: [] } });
    expect((await call('/api/account/achievements', { cookie })).body.showcase.automatic).toBe(true);
  });

  it('evaluates existing players retroactively on first access', async () => {
    const db = database();
    const { call, register } = api(db);
    const cookie = await register('antigo');
    await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('immortal', { champion: true, finishStage: 'champion' }) });
    // Simulate an account from before achievements existed.
    db.exec(`DELETE FROM user_achievements; UPDATE profile_stats SET achievements_version = 0;`);
    const own = (await call('/api/account/achievements', { cookie })).body;
    expect(own.achievements.find((a: any) => a.id === 'immortal_legend').level).toBe(1);
  });

  it('preserves earned levels while refreshing progress under new rules', async () => {
    const db = database();
    const { call, register } = api(db);
    const cookie = await register('regra-nova');
    await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('bronze', {
      champion: true, finishStage: 'champion',
      report: { version: 1, games: 14, wins: 12, draws: 2, losses: 0, goals: 41, goalsAgainst: 7 },
    }) });
    await call('/api/account/showcase', { method: 'PUT', cookie, body: { items: [{ type: 'achievement', id: 'firepower' }] } });
    // Levels stored under older rules remain permanent even when progress changes.
    db.prepare(`INSERT OR REPLACE INTO user_achievements (user_id, achievement_id, level, progress, detail, unlocked_at, updated_at)
      SELECT user_id, ?, 4, 0, NULL, 0, 0 FROM profile_stats`).run('immortal_legend');
    db.exec(`UPDATE user_achievements SET level = 4 WHERE achievement_id = 'firepower';
      UPDATE profile_stats SET achievements_version = 0;`);
    const own = (await call('/api/account/achievements', { cookie })).body;
    const level = (id: string) => own.achievements.find((a: any) => a.id === id).level;
    expect(level('firepower')).toBe(4);
    expect(level('immortal_legend')).toBe(4);
    expect(own.showcase.items).toContainEqual({ type: 'achievement', id: 'firepower' });
    const again = (await call('/api/account/achievements', { cookie })).body;
    expect(again.achievements.find((a: any) => a.id === 'firepower').level).toBe(4);
  });
});

describe('achievements from records and loyalty', () => {
  it('reads campaign records and reports the coach that drives loyalty', async () => {
    const { call, register } = api(database());
    const cookie = await register('fiel');
    for (let index = 0; index < 5; index += 1) {
      await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', {
        finishStage: 'quarterfinalist', coachId: 'ancelotti', crestId: 'milan',
        report: { version: 1, games: 12, wins: 7, draws: 2, losses: 3, goals: 24, goalsAgainst: 14 },
        records: index === 0 ? [
          { category: 'goals', playerId: 'p9', playerName: 'Artilheiro', value: 16 },
          { category: 'saves', playerId: 'gk', playerName: 'Goleiro', value: 41 },
        ] : [],
      }) });
    }
    const state = Object.fromEntries((await call('/api/account/achievements', { cookie })).body.achievements.map((a: any) => [a.id, a]));
    expect(state.lasting_partnership).toMatchObject({ level: 0, progress: 5, detail: 'ancelotti' });
    expect(state.loyal_crest).toMatchObject({ level: 0, progress: 5, detail: 'milan' });
    expect(state.top_scorer).toMatchObject({ level: 2, progress: 16 });
    expect(state.brick_keeper).toMatchObject({ level: 3, progress: 0 });
    expect(state.qualified).toMatchObject({ level: 1, progress: 5 });
    expect(state.marathoner).toMatchObject({ level: 0, progress: 60 });
  });
});

describe('events and avatar frames', () => {
  afterEach(() => { vi.useRealTimers(); });
  const at = (iso: string) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(iso)); };
  const finish = (difficultyId: string, finishStage: string) => soloHistory(difficultyId, { champion: finishStage === 'champion', finishStage });

  it('unlocks the frame when every objective is done inside the window, and only owners can wear it', async () => {
    const { call, register } = api(database());
    at('2026-10-10T12:00:00-03:00');
    const cookie = await register('noturno');

    const before = (await call('/api/account/events', { cookie })).body;
    expect(before.events[0]).toMatchObject({ id: 'noite-dos-imortais-2026', status: 'active', completed: false, frameUnlocked: false });
    expect(before.frames).toEqual([]);
    // A frame the account does not own cannot be equipped.
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { avatarFrameKey: 'noite-dos-imortais' } })).status).toBe(403);

    const posts = [finish('bronze', 'leaguePhase'), finish('gold', 'semifinalist'), finish('gold', 'runnerUp'), finish('silver', 'playoff')];
    for (const body of posts) expect((await call('/api/account/history', { method: 'POST', cookie, body })).body.framesUnlocked).toEqual([]);
    const progress = Object.fromEntries((await call('/api/account/events', { cookie })).body.events[0].objectives.map((o: any) => [o.id, o.progress]));
    expect(progress).toEqual({ competitions: 4, semifinals: 2, title: 0 });

    // The 5th competition: a Lendário title closes all three objectives.
    const last = await call('/api/account/history', { method: 'POST', cookie, body: finish('legendary', 'champion') });
    expect(last.body.framesUnlocked).toEqual([{ frameKey: 'noite-dos-imortais', eventId: 'noite-dos-imortais-2026' }]);
    const after = (await call('/api/account/events', { cookie })).body;
    expect(after.events[0]).toMatchObject({ completed: true, frameUnlocked: true });
    expect(after.frames).toEqual(['noite-dos-imortais']);

    const equipped = await call('/api/account/profile', { method: 'PATCH', cookie, body: { avatarFrameKey: 'noite-dos-imortais' } });
    expect(equipped.body.account.avatarFrameKey).toBe('noite-dos-imortais');
    expect((await call('/api/users/noturno')).body.profile.avatarFrameKey).toBe('noite-dos-imortais');
    // Taking it off is always allowed.
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { avatarFrameKey: null } })).body.account.avatarFrameKey).toBeNull();
  });

  it('counts only competitions completed inside the event window', async () => {
    const { call, register } = api(database());
    at('2026-10-03T23:00:00-03:00');
    const cookie = await register('adiantado');
    // One hour before the start: does not count.
    await call('/api/account/history', { method: 'POST', cookie, body: finish('immortal', 'champion') });
    expect((await call('/api/account/events', { cookie })).body.events[0].status).toBe('upcoming');
    at('2026-10-04T00:30:00-03:00');
    await call('/api/account/history', { method: 'POST', cookie, body: finish('gold', 'semifinalist') });
    const progress = Object.fromEntries((await call('/api/account/events', { cookie })).body.events[0].objectives.map((o: any) => [o.id, o.progress]));
    expect(progress).toEqual({ competitions: 1, semifinals: 1, title: 0 });
  });
});

describe('choice events and event Únicas', () => {
  afterEach(() => { vi.useRealTimers(); });
  const at = (iso: string) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(iso)); };
  const event = (body: any) => body.events.find((e: any) => e.id === 'classicos-sp-2026');

  it('picks one club for good and unlocks only its card after its own challenges', async () => {
    const { call, register } = api(database());
    at('2026-10-11T12:00:00-03:00');
    const cookie = await register('alvinegro');
    // Before the start the clubs are shown but cannot be picked.
    expect(event((await call('/api/account/events', { cookie })).body)).toMatchObject({ status: 'upcoming', chosenKey: null });
    expect((await call('/api/account/events/classicos-sp-2026/choice', { method: 'POST', cookie, body: { choice: 'corinthians' } })).status).toBe(400);

    // The choice is only available while the event is active (Oct 12–Nov 1).
    at('2026-10-20T12:00:00-03:00');
    // Without a choice nothing is tracked, even with Corinthians campaigns.
    await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', { crestId: 'corinthians' }) });
    expect(event((await call('/api/account/events', { cookie })).body)).toMatchObject({ chosenKey: null, objectives: [], completed: false });

    expect((await call('/api/account/events/classicos-sp-2026/choice', { method: 'POST', cookie, body: { choice: 'time-qualquer' } })).status).toBe(400);
    const chosen = await call('/api/account/events/classicos-sp-2026/choice', { method: 'POST', cookie, body: { choice: 'corinthians' } });
    expect(chosen.status).toBe(200);
    expect(event(chosen.body)).toMatchObject({ chosenKey: 'corinthians', cardUnlocked: false });
    // The choice is for good.
    expect((await call('/api/account/events/classicos-sp-2026/choice', { method: 'POST', cookie, body: { choice: 'santos' } })).status).toBe(409);

    // The competition played before choosing already counts (it is inside the window).
    const posts = [
      soloHistory('gold', { crestId: 'corinthians', champion: false, finishStage: 'runnerUp' }),
      soloHistory('silver', { crestId: 'palmeiras', champion: true, finishStage: 'champion' }),
    ];
    for (const body of posts) expect((await call('/api/account/history', { method: 'POST', cookie, body })).body.eventCardsUnlocked).toEqual([]);
    const progress = Object.fromEntries(event((await call('/api/account/events', { cookie })).body).objectives.map((o: any) => [o.id, o.progress]));
    expect(progress).toEqual({ crest: 2, goals: 0, title: 0 });

    // A 42-goal Corinthians title on Ouro closes all three.
    const last = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', {
      crestId: 'corinthians', champion: true, finishStage: 'champion',
      report: { version: 1, games: 14, wins: 12, draws: 1, losses: 1, goals: 42, goalsAgainst: 9 },
    }) });
    expect(last.body.eventCardsUnlocked).toEqual([{ cardId: 'emerson_sheik_unico', eventId: 'classicos-sp-2026' }]);
    const after = (await call('/api/account/events', { cookie })).body;
    expect(event(after)).toMatchObject({ completed: true, cardUnlocked: true });
    expect(after.eventCards).toEqual(['emerson_sheik_unico']);
  });
});

describe('career statistics by exact card', () => {
  const knownCardIds = [...PLAYERS, ...ALL_UNIQUE_CARDS].map(card => card.id);
  const trackedCardId = knownCardIds[0];
  const otherVersionId = knownCardIds[1];
  const soldReserveId = knownCardIds[12];
  const roster = [trackedCardId, ...knownCardIds.slice(2, 12)];
  const matchStats = (cardId: string, values: Record<string, number> = {}) => ({
    cardId, matchesPlayed: 2, goals: 1, assists: 1, ratingSumCenti: 1_500,
    shots: 3, shotsOnTarget: 2, keyPasses: 2, tackles: 1, interceptions: 0,
    saves: 0, fouls: 1, yellowCards: 0, redCards: 0, ...values,
  });
  const historyWithCardStats = (difficultyId: string, sourceKey: string, stats: unknown[]) => soloHistory(difficultyId, {
    sourceKey,
    report: {
      version: 1,
      games: 2,
      cardCareerStats: stats,
      historySnapshot: { playerTeam: { players: roster.map(id => ({ id })) } },
    },
  });

  // Only cards already in the account's album count for career stats.
  const own = (db: DatabaseSync, ...cardIds: string[]) => {
    const user = db.prepare('SELECT id FROM users').get() as { id: string };
    for (const cardId of cardIds) db.prepare('INSERT INTO user_stickers (user_id, card_id, first_at, updated_at) VALUES (?, ?, 1, 1)').run(user.id, cardId);
  };

  it('keeps versions and difficulties separate, sums All, and does not double count retries', async () => {
    const db = database();
    const { call, register } = api(db);
    const cookie = await register('cartasstats');
    own(db, trackedCardId);
    const bronze = await call('/api/account/history', {
      method: 'POST', cookie, body: historyWithCardStats('bronze', 'solo:card-stats-1', [matchStats(trackedCardId)]),
    });
    expect(bronze.status).toBe(201);

    const duplicate = await call('/api/account/history', {
      method: 'POST', cookie, body: historyWithCardStats('bronze', 'solo:card-stats-1', [matchStats(trackedCardId)]),
    });
    expect(duplicate.body.duplicate).toBe(true);

    const silver = await call('/api/account/history', {
      method: 'POST', cookie, body: historyWithCardStats('silver', 'solo:card-stats-2', [matchStats(trackedCardId, {
        matchesPlayed: 1, goals: 0, assists: 1, ratingSumCenti: 700, shots: 1, shotsOnTarget: 0,
        keyPasses: 1, tackles: 0, fouls: 0,
      })]),
    });
    expect(silver.status).toBe(201);

    const all = await call(`/api/account/card-stats?cardId=${trackedCardId}&difficulty=all`, { cookie });
    expect(all.body.stats).toMatchObject({ matchesPlayed: 3, goals: 1, assists: 2, ratingAverage: 7.33, shots: 4, keyPasses: 3 });
    const bronzeOnly = await call(`/api/account/card-stats?cardId=${trackedCardId}&difficulty=bronze`, { cookie });
    expect(bronzeOnly.body.stats).toMatchObject({ matchesPlayed: 2, goals: 1, assists: 1, ratingAverage: 7.5 });

    const otherVersion = await call(`/api/account/card-stats?cardId=${otherVersionId}`, { cookie });
    expect(otherVersion.body.stats).toMatchObject({ matchesPlayed: 0, goals: 0, ratingAverage: null });
    const otherAccount = await register('outraconta');
    expect((await call(`/api/account/card-stats?cardId=${trackedCardId}`, { cookie: otherAccount })).body.stats.matchesPlayed).toBe(0);
    expect((await call(`/api/account/card-stats?cardId=${trackedCardId}`)).status).toBe(401);
  });

  it('lists every card that played in one read, summed over difficulties, only for its own account', async () => {
    const db = database();
    const { call, register } = api(db);
    const cookie = await register('cartaslote');
    const secondCardId = knownCardIds[2];
    own(db, trackedCardId, secondCardId);
    await call('/api/account/history', {
      method: 'POST', cookie,
      body: historyWithCardStats('bronze', 'solo:all-stats-1', [matchStats(trackedCardId), matchStats(secondCardId, { matchesPlayed: 4, goals: 6, assists: 0, ratingSumCenti: 3_000 })]),
    });
    await call('/api/account/history', {
      method: 'POST', cookie,
      body: historyWithCardStats('silver', 'solo:all-stats-2', [matchStats(trackedCardId, { matchesPlayed: 1, goals: 0, assists: 1, ratingSumCenti: 700 })]),
    });

    const all = await call('/api/account/card-stats/all', { cookie });
    expect(all.status).toBe(200);
    expect(all.body.stats[trackedCardId]).toMatchObject({ matchesPlayed: 3, goals: 1, assists: 2, ratingAverage: 7.33 });
    expect(all.body.stats[secondCardId]).toMatchObject({ matchesPlayed: 4, goals: 6, ratingAverage: 7.5 });
    // A card that never played is not listed: the client reads a missing id as zero.
    expect(Object.keys(all.body.stats).sort()).toEqual([trackedCardId, secondCardId].sort());
    // Same numbers as the one-card read.
    const single = await call(`/api/account/card-stats?cardId=${trackedCardId}`, { cookie });
    expect(all.body.stats[trackedCardId]).toEqual(single.body.stats);

    const otherAccount = await register('outracontalote');
    expect((await call('/api/account/card-stats/all', { cookie: otherAccount })).body.stats).toEqual({});
    expect((await call('/api/account/card-stats/all')).status).toBe(401);
  });

  it('keeps stats for a known reserve sold before the report and rejects unknown card IDs', async () => {
    const db = database();
    const { call, register } = api(db);
    const cookie = await register('cartainvalida');
    own(db, soldReserveId);
    const soldReserve = await call('/api/account/history', {
      method: 'POST', cookie,
      body: historyWithCardStats('gold', 'solo:sold-reserve-stats', [matchStats(soldReserveId)]),
    });
    expect(soldReserve.status).toBe(201);
    expect((await call(`/api/account/card-stats?cardId=${soldReserveId}&difficulty=gold`, { cookie })).body.stats.matchesPlayed).toBe(2);

    const response = await call('/api/account/history', {
      method: 'POST', cookie,
      body: historyWithCardStats('gold', 'solo:invalid-card-stats', [matchStats('not_in_squad')]),
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('invalid_card_stats');
    expect((await call('/api/account/card-stats?cardId=not_in_squad', { cookie })).body.stats.matchesPlayed).toBe(0);
  });

  it('ignores cards that are not in the album yet, even when they played', async () => {
    const db = database();
    const { call, register } = api(db);
    const cookie = await register('cartaforaalbum');
    own(db, trackedCardId);
    // An event card owned only through user_event_cards (no sticker row) still counts.
    const eventCardId = knownCardIds[3];
    const user = db.prepare('SELECT id FROM users').get() as { id: string };
    db.prepare("INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, 'teste', 1)").run(user.id, eventCardId);
    const response = await call('/api/account/history', {
      method: 'POST', cookie,
      body: historyWithCardStats('gold', 'solo:not-owned-stats', [matchStats(trackedCardId), matchStats(otherVersionId), matchStats(eventCardId)]),
    });
    expect(response.status).toBe(201);
    expect((await call(`/api/account/card-stats?cardId=${trackedCardId}`, { cookie })).body.stats.matchesPlayed).toBe(2);
    expect((await call(`/api/account/card-stats?cardId=${eventCardId}`, { cookie })).body.stats.matchesPlayed).toBe(2);
    expect((await call(`/api/account/card-stats?cardId=${otherVersionId}`, { cookie })).body.stats.matchesPlayed).toBe(0);
  });
});

describe('name style event', () => {
  afterEach(() => { vi.useRealTimers(); });
  const at = (iso: string) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(iso)); };
  const event = (body: any) => body.events.find((e: any) => e.id === 'estilo-de-craque-2026');
  const choose = (call: any, cookie: string, choice: string) => call('/api/account/events/estilo-de-craque-2026/choice', { method: 'POST', cookie, body: { choice } });

  it('picks one name style after the challenge, wears it and shows it to others', async () => {
    const { call, register } = api(database());
    at('2026-10-10T12:00:00-03:00');
    const cookie = await register('estiloso');
    expect(event((await call('/api/account/events', { cookie })).body)).toMatchObject({ status: 'active', chosenKey: null, rewardNameStyles: ['lendario', 'arcade', 'assombrado', 'neon', 'pirata'] });
    // Not before the challenge is done.
    expect((await choose(call, cookie, 'neon')).body.error).toBe('event_not_completed');
    // Nobody can wear a style they do not own.
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { nameStyleKey: 'neon' } })).status).toBe(403);

    for (let i = 0; i < 5; i += 1) await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('bronze') });
    expect(event((await call('/api/account/events', { cookie })).body)).toMatchObject({ completed: true, chosenKey: null });
    expect((await choose(call, cookie, 'fogo')).status).toBe(400);
    const picked = await choose(call, cookie, 'neon');
    expect(picked.status).toBe(200);
    expect(picked.body.nameStyles).toEqual(['neon']);
    expect(event(picked.body).chosenKey).toBe('neon');
    // One style per event.
    expect((await choose(call, cookie, 'pirata')).status).toBe(409);

    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { nameStyleKey: 'pirata' } })).status).toBe(403);
    const worn = await call('/api/account/profile', { method: 'PATCH', cookie, body: { nameStyleKey: 'neon' } });
    expect(worn.body.account.nameStyleKey).toBe('neon');
    expect((await call('/api/users/estiloso')).body.profile.nameStyleKey).toBe('neon');
    // Taking it off is always allowed.
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { nameStyleKey: null } })).body.account.nameStyleKey).toBeNull();
  });
});

describe('profile likes', () => {
  it('likes once, unlikes, never likes itself and respects private profiles', async () => {
    const db = database();
    const { call, register } = api(db);
    const fan = await register('torcedor');
    const star = await register('craque');

    const liked = await call('/api/users/craque/like', { method: 'PUT', cookie: fan });
    expect(liked.body).toEqual({ liked: true, likeCount: 1 });
    // Liking twice keeps a single like.
    expect((await call('/api/users/craque/like', { method: 'PUT', cookie: fan })).body.likeCount).toBe(1);
    const seen = (await call('/api/users/craque', { cookie: fan })).body;
    expect(seen.profile.likeCount).toBe(1);
    expect(seen.likedByViewer).toBe(true);
    expect((await call('/api/account/profile', { cookie: star })).body.account.likeCount).toBe(1);

    expect((await call('/api/users/craque/like', { method: 'DELETE', cookie: fan })).body).toEqual({ liked: false, likeCount: 0 });
    expect((await call('/api/users/craque/like', { method: 'PUT', cookie: star })).status).toBe(400);
    expect((await call('/api/users/craque/like', { method: 'PUT' })).status).toBe(401);

    db.exec("UPDATE profiles SET visibility = 'private' WHERE username = 'craque'");
    expect((await call('/api/users/craque/like', { method: 'PUT', cookie: fan })).status).toBe(403);
  });
});
