import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { claimPassLevel, loadSeasonPassState, purchasePassPremium } from './season-pass';
import { seasonBounds } from '../shared/game/seasons';
import { SEASON_PASSES, type SeasonPass } from '../shared/game/seasonPass';

// ── A minimal D1 over node:sqlite (as in album.test.ts) ──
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
function database() {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
  return db;
}


const START = seasonBounds(1).start;
const END = seasonBounds(1).end;
/** One level per 30 XP (a daily mission), four levels. */
const PASS: SeasonPass = {
  season: 1, premiumPrice: 500, levelXp: 30, levels: 4, mainLevels: 3, fillerCoins: 10,
  free: { 1: { kind: 'coins', amount: 100 }, 2: { kind: 'pack', tier: 'gold' } },
  premium: { 1: { kind: 'cosmetic', cosmetic: 'name-style', key: 'valhalla-ouro' }, 2: { kind: 'envelope', tier: 'silver' } },
};

function setup(coins = 1000) {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
  db.exec(`INSERT INTO user_album (user_id, coins, created_at, updated_at) VALUES ('u1', ${coins}, 0, 0)`);
  let seq = 0;
  /** An online Imortal title, which completes most daily missions. */
  const compete = (at: number) => db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, finish_stage, competition_points, report_json, completed_at)
    VALUES (?, 'u1', 'online', 'immortal', 'league_knockout', 'T', 1, 'champion', 100, '{}', ?)`).run(`c${++seq}`, at);
  return { db, d1: new FakeD1(db) as unknown as D1Database, compete };
}
const coinsOf = (db: DatabaseSync) => (db.prepare(`SELECT coins FROM user_album WHERE user_id = 'u1'`).get() as { coins: number }).coins;

describe('passe da temporada no servidor', () => {
  it('não existe para a Temporada 0 nem antes de a temporada começar', async () => {
    const { d1 } = setup();
    expect(await loadSeasonPassState(d1, 'u1', 0, START + 1000)).toBeNull();
    expect(await loadSeasonPassState(d1, 'u1', 1, START - 1)).toBeNull();
  });

  it('deriva o XP do histórico, mostra o quadro de missões e libera níveis', async () => {
    const { d1, compete } = setup();
    const now = START + 10 * 3_600_000;
    const original = SEASON_PASSES[1];
    SEASON_PASSES[1] = PASS;
    try {
      const empty = await loadSeasonPassState(d1, 'u1', 1, now);
      expect(empty).toMatchObject({ xp: 0, level: 0, premium: false, claims: [] });
      expect(empty?.board.daily.missions).toHaveLength(3);
      expect(empty?.board.weekly.missions).toHaveLength(3);
      compete(START + 1000);
      compete(START + 2000);
      compete(START + 3000);
      const played = await loadSeasonPassState(d1, 'u1', 1, now);
      expect(played!.xp).toBeGreaterThanOrEqual(90);
      expect(played!.level).toBeGreaterThanOrEqual(3);
      expect(played!.level).toBeLessThanOrEqual(PASS.levels);
      expect(played!.board.daily.missions.every(mission => mission.done)).toBe(true);
      expect(await loadSeasonPassState(d1, 'u1', 1, START - 1)).toBeNull();
    } finally {
      if (original) SEASON_PASSES[1] = original; else delete SEASON_PASSES[1];
    }
  });

  it('cobra o premium uma vez, só com saldo e só durante a temporada', async () => {
    const poor = setup(100);
    expect(await purchasePassPremium(poor.d1, 'u1', 1, START + 1000, PASS)).toEqual({ ok: false, error: 'not_enough_coins' });
    expect(coinsOf(poor.db)).toBe(100);
    const { d1, db } = setup(1000);
    expect(await purchasePassPremium(d1, 'u1', 1, START + 1000, PASS)).toEqual({ ok: true, value: { price: 500 } });
    expect(coinsOf(db)).toBe(500);
    expect(await purchasePassPremium(d1, 'u1', 1, START + 2000, PASS)).toEqual({ ok: false, error: 'already_owned' });
    expect(coinsOf(db)).toBe(500);
    const late = setup(1000);
    expect(await purchasePassPremium(late.d1, 'u1', 1, END, PASS)).toEqual({ ok: false, error: 'season_over' });
    expect(await purchasePassPremium(late.d1, 'u1', 1, START - 1, PASS)).toEqual({ ok: false, error: 'season_not_started' });
    expect(await purchasePassPremium(late.d1, 'u1', 2, START + 1000, null)).toEqual({ ok: false, error: 'no_pass' });
  });

  it('entrega cada nível uma única vez e respeita o nível e o premium', async () => {
    const { d1, db, compete } = setup(0);
    const now = START + 6 * 3_600_000;
    expect(await claimPassLevel(d1, 'u1', 1, 'free', 1, now, PASS)).toEqual({ ok: false, error: 'level_locked' });
    compete(START + 1000);
    compete(START + 2000);
    expect(await claimPassLevel(d1, 'u1', 1, 'free', 1, now, PASS)).toMatchObject({ ok: true });
    expect(coinsOf(db)).toBe(100);
    expect(await claimPassLevel(d1, 'u1', 1, 'free', 1, now, PASS)).toEqual({ ok: false, error: 'already_claimed' });
    expect(coinsOf(db)).toBe(100);
    expect(await claimPassLevel(d1, 'u1', 1, 'premium', 1, now, PASS)).toEqual({ ok: false, error: 'premium_required' });
    expect(await claimPassLevel(d1, 'u1', 1, 'free', 2, now, PASS)).toMatchObject({ ok: true });
    expect(db.prepare(`SELECT quantity FROM user_inventory WHERE user_id = 'u1' AND item_key = 'pack:gold'`).get()).toEqual({ quantity: 1 });
    expect(await claimPassLevel(d1, 'u1', 1, 'free', 9, now, PASS)).toEqual({ ok: false, error: 'invalid_claim' });
    expect(await claimPassLevel(d1, 'u1', 1, 'gold', 1, now, PASS)).toEqual({ ok: false, error: 'invalid_claim' });
    expect(await claimPassLevel(d1, 'u1', 1, 'free', 1.5, now, PASS)).toEqual({ ok: false, error: 'invalid_claim' });
  });

  it('o premium entrega cosméticos e envelopes, e os níveis continuam resgatáveis depois do fim', async () => {
    const { d1, db, compete } = setup(1000);
    compete(START + 1000);
    compete(START + 2000);
    await purchasePassPremium(d1, 'u1', 1, START + 5000, PASS);
    const after = END + 5 * 86_400_000;
    expect(await claimPassLevel(d1, 'u1', 1, 'premium', 1, after, PASS)).toMatchObject({ ok: true });
    expect(db.prepare(`SELECT style_key, event_id FROM user_name_styles WHERE user_id = 'u1'`).all()).toEqual([{ style_key: 'valhalla-ouro', event_id: 'season-1-pass' }]);
    expect(await claimPassLevel(d1, 'u1', 1, 'premium', 2, after, PASS)).toMatchObject({ ok: true });
    expect(db.prepare(`SELECT quantity FROM user_inventory WHERE user_id = 'u1' AND item_key = 'envelope:silver'`).get()).toEqual({ quantity: 1 });
  });

  it('a skin da tela de gol vai para a conta que a ganhou no passe', async () => {
    const { d1, db, compete } = setup(1000);
    compete(START + 1000);
    compete(START + 2000);
    compete(START + 3000);
    const pass: SeasonPass = { ...PASS, premium: { ...PASS.premium, 3: { kind: 'cosmetic', cosmetic: 'goal-skin', key: 'valhalla-salao' } } };
    await purchasePassPremium(d1, 'u1', 1, START + 5000, pass);
    expect(await claimPassLevel(d1, 'u1', 1, 'premium', 3, START + 6000, pass)).toMatchObject({ ok: true });
    expect(db.prepare(`SELECT skin_key, event_id FROM user_goal_skins WHERE user_id = 'u1'`).all()).toEqual([{ skin_key: 'valhalla-salao', event_id: 'season-1-pass' }]);
  });

  it('a skin da abertura da partida vai para a conta que a ganhou no passe', async () => {
    const { d1, db, compete } = setup(1000);
    compete(START + 1000);
    compete(START + 2000);
    compete(START + 3000);
    const pass: SeasonPass = { ...PASS, premium: { ...PASS.premium, 3: { kind: 'cosmetic', cosmetic: 'clash-skin', key: 'valhalla' } } };
    await purchasePassPremium(d1, 'u1', 1, START + 5000, pass);
    expect(await claimPassLevel(d1, 'u1', 1, 'premium', 3, START + 6000, pass)).toMatchObject({ ok: true });
    expect(db.prepare(`SELECT skin_key, event_id FROM user_clash_skins WHERE user_id = 'u1'`).all()).toEqual([{ skin_key: 'valhalla', event_id: 'season-1-pass' }]);
  });

  it('duas solicitações ao mesmo tempo não duplicam a recompensa', async () => {
    const { d1, db, compete } = setup(0);
    compete(START + 1000);
    compete(START + 2000);
    const results = await Promise.all([1, 2, 3].map(() => claimPassLevel(d1, 'u1', 1, 'free', 1, START + 6 * 3_600_000, PASS)));
    expect(results.filter(result => result.ok)).toHaveLength(1);
    expect(coinsOf(db)).toBe(100);
  });
});
