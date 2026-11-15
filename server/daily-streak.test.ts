import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { claimDailyReward, dailyRewardsView } from './daily-streak';

// ── A minimal D1 over node:sqlite (as in season-pass.test.ts) ──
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
function setup() {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
  return { db, d1: new FakeD1(db) as unknown as D1Database };
}

const at = (date: string) => Date.parse(`${date}T15:00:00Z`);
const inventory = (db: DatabaseSync, key: string) => (db.prepare(`SELECT quantity FROM user_inventory WHERE user_id = 'u1' AND item_key = ?`).get(key) as { quantity: number } | undefined)?.quantity ?? 0;

describe('recompensa diária com sequência no servidor', () => {
  it('o resgate duplo e o concorrente pagam uma vez só', async () => {
    const { d1, db } = setup();
    const results = await Promise.all([1, 2, 3].map(() => claimDailyReward(d1, 'u1', at('2026-11-16'))));
    expect(results.filter(result => result.ok)).toHaveLength(1);
    expect(await claimDailyReward(d1, 'u1', at('2026-11-16'))).toEqual({ ok: false, error: 'already_claimed' });
    expect(inventory(db, 'pack:bronze')).toBe(1);
    expect(await dailyRewardsView(d1, 'u1', at('2026-11-16'))).toMatchObject({ claimedToday: true, streak: { current: 1, best: 1 } });
  });

  it('um pedido que perdeu a corrida pelo mesmo dia não paga nem anda a sequência', async () => {
    const { d1, db } = setup();
    // dois pedidos leem o mesmo estado vazio antes de qualquer gravação
    const first = claimDailyReward(d1, 'u1', at('2026-11-16'));
    const second = claimDailyReward(d1, 'u1', at('2026-11-16'));
    const [a, b] = await Promise.all([first, second]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect(inventory(db, 'pack:bronze')).toBe(1);
    expect((await dailyRewardsView(d1, 'u1', at('2026-11-16'))).streak.current).toBe(1);
  });

  it('sequência seguida multiplica o pacote na semana 2 e a folga cobre um dia perdido', async () => {
    const { d1, db } = setup();
    for (let day = 16; day <= 22; day++) await claimDailyReward(d1, 'u1', at(`2026-11-${day}`));
    expect(inventory(db, 'pack:bronze')).toBe(2);
    expect(inventory(db, 'pack:legendary')).toBe(1);
    expect((await dailyRewardsView(d1, 'u1', at('2026-11-22'))).streak.freezes).toBe(1);
    // pula o dia 23: a folga cobre e o dia 8 paga 2 pacotes bronze
    const view = await dailyRewardsView(d1, 'u1', at('2026-11-24'));
    expect(view).toMatchObject({ claimedToday: false, willFall: false, missedDays: 1, todayStreak: 8, reward: { itemKey: 'pack:bronze', quantity: 2 } });
    await claimDailyReward(d1, 'u1', at('2026-11-24'));
    expect(inventory(db, 'pack:bronze')).toBe(4);
    expect(await dailyRewardsView(d1, 'u1', at('2026-11-24'))).toMatchObject({ streak: { current: 8, best: 8, freezes: 0 }, week: 2 });
  });

  it('sem folga a sequência cai e o recorde fica', async () => {
    const { d1 } = setup();
    for (let day = 16; day <= 18; day++) await claimDailyReward(d1, 'u1', at(`2026-11-${day}`));
    const view = await dailyRewardsView(d1, 'u1', at('2026-11-25'));
    expect(view).toMatchObject({ willFall: true, todayStreak: 1 });
    await claimDailyReward(d1, 'u1', at('2026-11-25'));
    expect((await dailyRewardsView(d1, 'u1', at('2026-11-25'))).streak).toMatchObject({ current: 1, best: 3 });
  });

  it('avisa que a sequência está em risco só depois de ontem resgatado e antes de hoje', async () => {
    const { d1 } = setup();
    expect((await dailyRewardsView(d1, 'u1', at('2026-11-16'))).atRisk).toBe(false);
    await claimDailyReward(d1, 'u1', at('2026-11-16'));
    expect((await dailyRewardsView(d1, 'u1', at('2026-11-16'))).atRisk).toBe(false);
    expect((await dailyRewardsView(d1, 'u1', at('2026-11-17'))).atRisk).toBe(true);
  });
});
