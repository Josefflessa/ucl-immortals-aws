import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { GALA_MAIN_EVENT, mainEventRotations } from '../shared/game/mainEvents';
import { GALA_ENDS_AT, GALA_STARTS_AT, drawMainEventCard, getMainEventState, purchaseMainEventItem, syncMainEventCompetitionCredits } from './main-events';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;
type Param = string | number | null;
const toParam = (value: unknown): Param => value === undefined || value === null ? null
  : typeof value === 'boolean' ? (value ? 1 : 0)
    : typeof value === 'number' || typeof value === 'string' ? value : String(value);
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
function history(db: DatabaseSync, values: { id: string; mode?: string; difficulty?: string; goals: number; completedAt?: number; partial?: boolean }) {
  db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
    VALUES (?, 'u1', ?, ?, 'league', 'T', 0, ?, ?)`)
    .run(values.id, values.mode ?? 'online', values.difficulty ?? 'legendary',
      JSON.stringify({ goals: values.goals, ...(values.partial ? { partial: true } : {}) }),
      values.completedAt ?? GALA_STARTS_AT + 60_000);
}

describe('evento principal da Gala no servidor', () => {
  const now = GALA_STARTS_AT + 60_000;

  it('credita gols uma vez só de competições solo e online completas no Lendário ou acima e dentro da janela', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'c1', goals: 7 });
    history(db, { id: 'c2', goals: 5, difficulty: 'immortal' });
    history(db, { id: 'partial', goals: 50, partial: true });
    history(db, { id: 'gold', goals: 40, difficulty: 'gold' });
    history(db, { id: 'solo', goals: 60, mode: 'solo' });
    history(db, { id: 'before', goals: 30, completedAt: GALA_STARTS_AT - 1 });
    history(db, { id: 'after', goals: 80, completedAt: GALA_ENDS_AT });

    await syncMainEventCompetitionCredits(d1, 'u1', now);
    await syncMainEventCompetitionCredits(d1, 'u1', now);

    const state = await getMainEventState(d1, 'u1', now);
    expect(state.balance).toBe(72);
    expect(state.activity).toEqual({ goalsCredited: 72, pointsCredited: 72, competitionsCredited: 3 });
  });

  it('compra cosmético com saldo de evento e repete o mesmo requestId sem cobrar de novo', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'rich', goals: 400 });

    const purchase = await purchaseMainEventItem(d1, 'u1', 'bodoni-name', 'purchase-0001', now);
    const retry = await purchaseMainEventItem(d1, 'u1', 'bodoni-name', 'purchase-0001', now);
    const lateRetry = await purchaseMainEventItem(d1, 'u1', 'bodoni-name', 'purchase-0001', GALA_ENDS_AT + 1);
    expect(purchase).toEqual({ balance: 160, ownedItems: ['bodoni-name'] });
    expect(retry).toEqual(purchase);
    expect(lateRetry).toEqual(purchase);
    expect(db.prepare(`SELECT style_key FROM user_name_styles WHERE user_id = 'u1'`).get()).toEqual({ style_key: 'gala-bodoni' });
    expect(db.prepare(`SELECT COUNT(*) AS total FROM main_event_ledger WHERE kind = 'purchase'`).get()).toEqual({ total: 1 });
  });

  it('nega compra quando falta saldo e mantém o saldo intacto', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'poor', goals: 30 });

    expect(await purchaseMainEventItem(d1, 'u1', 'gala-avatar-frame', 'purchase-0002', now)).toEqual({ error: 'insufficient_balance' });
    expect((await getMainEventState(d1, 'u1', now)).balance).toBe(30);
  });

  it('dá a garantia do Kane na tentativa 40, grava a carta no Álbum e torna o sorteio idempotente', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'draw-balance', goals: 800 });
    const rand = () => 0;
    for (let index = 1; index < 40; index += 1) {
      const result = await drawMainEventCard(d1, 'u1', `draw-${String(index).padStart(5, '0')}`, now, rand);
      expect('error' in result).toBe(false);
    }

    const guaranteed = await drawMainEventCard(d1, 'u1', 'draw-00040', now, rand);
    expect(guaranteed).toMatchObject({
      balance: 0,
      banner: { drawsSinceFeaturedCard: 0, totalDraws: 40, price: 20, pityLimit: 40 },
      result: { cardId: 'kane_ballon_dor_2026_unico', isFeaturedCard: true, duplicate: false, albumLevel: 1 },
    });
    expect(db.prepare(`SELECT copies, spare FROM user_stickers WHERE user_id = 'u1' AND card_id = 'kane_ballon_dor_2026_unico'`).get())
      .toEqual({ copies: 1, spare: 0 });
    expect(db.prepare(`SELECT event_id FROM user_event_cards WHERE user_id = 'u1' AND card_id = 'kane_ballon_dor_2026_unico'`).get())
      .toEqual({ event_id: 'gala-ballon-dor-2026' });

    const retry = await drawMainEventCard(d1, 'u1', 'draw-00040', now, () => 0.99);
    expect(retry).toMatchObject({ balance: 0, banner: { totalDraws: 40 }, result: { cardId: 'kane_ballon_dor_2026_unico' } });
    expect(db.prepare(`SELECT COUNT(*) AS total FROM main_event_ledger WHERE kind = 'draw'`).get()).toEqual({ total: 40 });
  });

  it('sorteia Lendária e Imortal só entre as quatro cartas do dia e informa o banner de hoje e o de amanhã', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'rotation-balance', goals: 400 });
    const today = mainEventRotations(GALA_MAIN_EVENT, now).current;
    // Each draw reads two numbers: the rarity roll (90 = Lendária, 96 = Imortal) and the pick inside the pool.
    const picks = [0, 0.3, 0.6, 0.99, 0.1, 0.45, 0.8, 0.999, 0.2, 0.7];
    const rolls = picks.flatMap((pick, index) => [index % 2 === 0 ? 0.9 : 0.96, pick]);
    let cursor = 0;
    const rand = () => rolls[cursor++ % rolls.length];

    const batch = await drawMainEventCard(d1, 'u1', 'rotation-0001', now, rand, undefined, 10);
    if ('error' in batch) throw new Error(batch.error);
    expect(batch.results).toHaveLength(10);
    for (const draw of batch.results) {
      expect(['legendary', 'immortal']).toContain(draw.rarity);
      const lineup = draw.rarity === 'legendary' ? today.cards.legendary : today.cards.immortal;
      expect(lineup).toContain(draw.cardId);
    }
    // The pick spreads over the four cards of the day, not only the first or the last.
    const legendary = new Set(batch.results.filter(draw => draw.rarity === 'legendary').map(draw => draw.cardId));
    expect(legendary.size).toBeGreaterThan(1);

    // The state tells the client what is on today and tomorrow, from the same rule the draw used.
    const { banner } = await getMainEventState(d1, 'u1', now);
    expect(banner.rotation.current.cards).toEqual(today.cards);
    expect(banner.rotation.next).not.toBeNull();
    expect(banner.rotation.next!.cards.legendary).not.toEqual(today.cards.legendary);
    expect(banner.rotation.next!.startsAt).toBe(banner.rotation.current.endsAt);
    // The same banner answers the draw itself, so the client keeps both after drawing.
    expect(batch.banner.rotation.current.cards).toEqual(today.cards);
  });

  it('no dia seguinte o sorteio passa a usar o grupo seguinte', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'rotation-next-balance', goals: 100 });
    const tomorrowAt = now + 24 * 60 * 60 * 1000;
    const tomorrow = mainEventRotations(GALA_MAIN_EVENT, tomorrowAt).current;
    const today = mainEventRotations(GALA_MAIN_EVENT, now).current;
    expect(tomorrow.cards.legendary).not.toEqual(today.cards.legendary);
    const rolls = [0.9, 0, 0.9, 0.99];
    let cursor = 0;
    const batch = await drawMainEventCard(d1, 'u1', 'rotation-0002', tomorrowAt, () => rolls[cursor++ % rolls.length], undefined, 2);
    if ('error' in batch) throw new Error(batch.error);
    for (const draw of batch.results) expect(tomorrow.cards.legendary).toContain(draw.cardId);
  });
});
