import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { PANTEAO_ENDS_AT, PANTEAO_ID, PANTEAO_STARTS_AT, PANTEAO_TIER_AMBROSIA } from '../shared/game/panteao';
import { PANTEAO_MAIN_EVENT, mainEventStoreItems } from '../shared/game/mainEvents';
import { choosePanteaoPatron, consecratePanteaoGod, syncPanteaoCredits } from './panteao';
import { drawMainEventCard, loadMainEventOwnedItems, purchaseMainEventItem } from './main-events';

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
function history(db: DatabaseSync, values: { id: string; difficulty?: string; champion?: boolean; goals?: number; goalsAgainst?: number; completedAt?: number; partial?: boolean; career?: Record<string, number>; amulets?: number }) {
  db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, coach_id, report_json, completed_at)
    VALUES (?, 'u1', 'online', ?, 'league', 'T', ?, 'coach-a', ?, ?)`)
    .run(values.id, values.difficulty ?? 'immortal', values.champion ? 1 : 0,
      JSON.stringify({ goals: values.goals ?? 100, goalsAgainst: values.goalsAgainst ?? 8, ...(values.partial ? { partial: true } : {}), career: values.career ?? {}, ...(values.amulets ? { amulets: { goals: values.amulets, wins: values.amulets, competitions: values.amulets } } : {}) }),
      values.completedAt ?? PANTEAO_STARTS_AT + 60_000);
}
const price = (itemId: string) => mainEventStoreItems(PANTEAO_MAIN_EVENT)[itemId].price;
const balance = (db: DatabaseSync) => (db.prepare('SELECT balance FROM main_event_wallets WHERE user_id = ? AND event_id = ?').get('u1', PANTEAO_ID) as { balance: number } | undefined)?.balance ?? 0;

describe('Panteão do Olimpo no servidor', () => {
  const now = PANTEAO_STARTS_AT + 60_000;

  it('paga a atividade das competições elegíveis uma vez só', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'a' });
    history(db, { id: 'b', champion: true });
    history(db, { id: 'gold', difficulty: 'gold', champion: true });
    history(db, { id: 'partial', partial: true });
    history(db, { id: 'before', completedAt: PANTEAO_STARTS_AT - 1 });
    history(db, { id: 'after', completedAt: PANTEAO_ENDS_AT });
    await syncPanteaoCredits(d1, 'u1', now);
    await syncPanteaoCredits(d1, 'u1', now);
    // Duas competições elegíveis no mesmo dia: 48 e 73 (título) mais um presente do dia de 25. Cada uma vale 15 mais 33 dos 100 gols.
    expect(balance(db)).toBe(48 + 73 + 25);
  });

  it('paga os níveis quando as metas batem e não duas vezes, e devolve selos e progresso', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    for (let index = 0; index < 9; index += 1) history(db, { id: `z${index}`, career: { longRangeGoals: 20 } });
    const first = await syncPanteaoCredits(d1, 'u1', now);
    expect(first.earned).toEqual([{ godId: 'zeus', tier: 'offering' }, { godId: 'zeus', tier: 'apex' }]);
    expect(first.seals).toBe(1);
    expect(first.progress.zeus.value).toBeGreaterThanOrEqual(170);
    expect(balance(db)).toBe(9 * 48 + 25 + PANTEAO_TIER_AMBROSIA.offering + PANTEAO_TIER_AMBROSIA.apex);
    await syncPanteaoCredits(d1, 'u1', now);
    expect(balance(db)).toBe(9 * 48 + 25 + PANTEAO_TIER_AMBROSIA.offering + PANTEAO_TIER_AMBROSIA.apex);
  });

  it('todos os deuses valem desde o primeiro dia', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    for (let index = 0; index < 22; index += 1) history(db, { id: `a${index}`, career: { winsBy5: 13 } });
    const state = await syncPanteaoCredits(d1, 'u1', now);
    expect(state.earned.find(item => item.godId === 'ares')?.tier).toBe('offering');
    expect(balance(db)).toBe(22 * 48 + 25 + PANTEAO_TIER_AMBROSIA.offering);
  });

  it('entrega o amuleto e a Única dos marcos uma vez só', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    // Ares (300 e 700), Poseidon e Afrodite dão Oferenda e Bênção: 6 selos, que liberam 100 Ambrosia (2), um amuleto (4).
    for (let index = 0; index < 60; index += 1) history(db, { id: `m${index}`, career: { winsBy5: 13, headerGoals: 25, threeScorerMatches: 6, hatTricks: 20, counterAttackGoals: 20 } });
    const state = await syncPanteaoCredits(d1, 'u1', now);
    expect(state.seals).toBeGreaterThanOrEqual(6);
    // 6 selos liberam o estilo de nome Mármore (uma linha só, mesmo repetindo a sincronização).
    const styles = () => (db.prepare("SELECT COUNT(*) AS n FROM user_name_styles WHERE user_id = 'u1' AND style_key = 'olimpo-marmore'").get() as { n: number }).n;
    expect(styles()).toBe(1);
    const owned = () => (db.prepare("SELECT quantity FROM user_inventory WHERE user_id = 'u1' AND item_key = 'consumable:titularidade'").get() as { quantity: number } | undefined)?.quantity ?? 0;
    expect(owned()).toBe(1);
    const before = balance(db);
    await syncPanteaoCredits(d1, 'u1', now);
    expect(owned()).toBe(1);
    expect(styles()).toBe(1);
    expect(balance(db)).toBe(before);
  });

  it('o patrono se escolhe uma vez só, entre os doze, com o evento aberto', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    expect(await choosePanteaoPatron(d1, 'u1', 'prometheus', now)).toEqual({ error: 'invalid_god' });
    expect(await choosePanteaoPatron(d1, 'u1', 'nao-existe', now)).toEqual({ error: 'invalid_god' });
    expect(await choosePanteaoPatron(d1, 'u1', 'zeus', PANTEAO_ENDS_AT + 1)).toEqual({ error: 'event_not_active' });
    expect(await choosePanteaoPatron(d1, 'u1', 'zeus', now)).toEqual({ patron: 'zeus', alreadyChosen: false });
    // A segunda escolha não troca o patrono: a resposta traz o que ficou.
    expect(await choosePanteaoPatron(d1, 'u1', 'ares', now)).toEqual({ patron: 'zeus', alreadyChosen: true });
    expect((await syncPanteaoCredits(d1, 'u1', now)).patron).toBe('zeus');
  });

  it('o patrono dá o dobro de Ambrosia nas provas do próprio deus', async () => {
    const ambrosia = async (patron: string | null) => {
      const db = database();
      const d1 = new FakeD1(db) as unknown as D1Database;
      if (patron) await choosePanteaoPatron(d1, 'u1', patron, now);
      // Zeus soma gols de fora da área: 300 cumpre a Oferenda.
      history(db, { id: 'm1', career: { longRangeGoals: 300 } });
      await syncPanteaoCredits(d1, 'u1', now);
      return (db.prepare("SELECT amount FROM main_event_ledger WHERE user_id = 'u1' AND entry_key = 'trial:zeus:offering'").get() as { amount: number } | undefined)?.amount ?? 0;
    };
    const base = await ambrosia(null);
    expect(base).toBeGreaterThan(0);
    expect(await ambrosia('zeus')).toBe(base * 2);
    expect(await ambrosia('ares')).toBe(base);
  });

  it('a loja vende o nome Raio com Ambrosia, uma vez só, e entrega na conta', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    // Um crédito de 300 Ambrosia (o livro-razão atualiza o saldo da carteira).
    await syncPanteaoCredits(d1, 'u1', now);
    db.prepare("INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES ('u1', ?, 0, 0)").run(PANTEAO_ID);
    db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES ('u1', ?, 'competition:teste', 'competition', 2000, 'teste', 0)").run(PANTEAO_ID);
    expect(balance(db)).toBe(2000);
    const bought = await purchaseMainEventItem(d1, 'u1', 'raio-name', '7d1c2f3a-1111-4a1b-8c1d-000000000001', now, PANTEAO_ID);
    expect(bought).toMatchObject({ balance: 2000 - price('raio-name') });
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_name_styles WHERE user_id = 'u1' AND style_key = 'olimpo-raio'").get() as { n: number }).n).toBe(1);
    // Comprar de novo não cobra nem entrega outra vez.
    const again = await purchaseMainEventItem(d1, 'u1', 'raio-name', '7d1c2f3a-1111-4a1b-8c1d-000000000002', now, PANTEAO_ID);
    expect(again).toMatchObject({ error: 'item_already_owned' });
    expect(balance(db)).toBe(2000 - price('raio-name'));
  });

  it('a loja vende o gramado, a capa e o amuleto extra, uma vez só os cosméticos', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    await syncPanteaoCredits(d1, 'u1', now);
    db.prepare("INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES ('u1', ?, 0, 0)").run(PANTEAO_ID);
    db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES ('u1', ?, 'competition:teste', 'competition', 6000, 'teste', 0)").run(PANTEAO_ID);
    const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
    expect(await purchaseMainEventItem(d1, 'u1', 'nuvens-pitch', '7d1c2f3a-1111-4a1b-8c1d-000000000011', now, PANTEAO_ID)).toMatchObject({ balance: 6000 - price('nuvens-pitch') });
    expect(count("SELECT COUNT(*) AS n FROM user_pitches WHERE user_id = 'u1' AND pitch_key = 'nuvens'")).toBe(1);
    expect(await purchaseMainEventItem(d1, 'u1', 'nuvens-pitch', '7d1c2f3a-1111-4a1b-8c1d-000000000012', now, PANTEAO_ID)).toMatchObject({ error: 'item_already_owned' });
    expect(await purchaseMainEventItem(d1, 'u1', 'forja-profile-cover', '7d1c2f3a-1111-4a1b-8c1d-000000000013', now, PANTEAO_ID)).toMatchObject({ balance: 6000 - price('nuvens-pitch') - price('forja-profile-cover') });
    // A reação vai para as reações da conta, uma vez só.
    expect(await purchaseMainEventItem(d1, 'u1', 'hermes-reaction', '7d1c2f3a-1111-4a1b-8c1d-000000000021', now, PANTEAO_ID)).toMatchObject({ balance: 6000 - price('nuvens-pitch') - price('forja-profile-cover') - price('hermes-reaction') });
    expect(count("SELECT COUNT(*) AS n FROM user_reactions WHERE user_id = 'u1' AND reaction_key = 'hermes'")).toBe(1);
    expect(await purchaseMainEventItem(d1, 'u1', 'hermes-reaction', '7d1c2f3a-1111-4a1b-8c1d-000000000022', now, PANTEAO_ID)).toMatchObject({ error: 'item_already_owned' });
    await purchaseMainEventItem(d1, 'u1', 'icaro-reaction', '7d1c2f3a-1111-4a1b-8c1d-000000000023', now, PANTEAO_ID);
    db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES ('u1', ?, 'competition:reforco', 'competition', 250, 'reforco', 0)").run(PANTEAO_ID);
    expect(count("SELECT COUNT(*) AS n FROM user_covers WHERE user_id = 'u1' AND cover_key = 'olimpo-forja'")).toBe(1);
    // O amuleto vai para o Inventário e pode ser comprado de novo.
    expect(await purchaseMainEventItem(d1, 'u1', 'recompensa-em-dobro', '7d1c2f3a-1111-4a1b-8c1d-000000000014', now, PANTEAO_ID)).toMatchObject({ balance: 6000 - price('nuvens-pitch') - price('forja-profile-cover') - price('hermes-reaction') - price('icaro-reaction') + 250 - price('recompensa-em-dobro') });
    expect(await purchaseMainEventItem(d1, 'u1', 'recompensa-em-dobro', '7d1c2f3a-1111-4a1b-8c1d-000000000015', now, PANTEAO_ID)).toMatchObject({ balance: 6000 - price('nuvens-pitch') - price('forja-profile-cover') - price('hermes-reaction') - price('icaro-reaction') + 250 - 2 * price('recompensa-em-dobro') });
    expect(count("SELECT quantity AS n FROM user_inventory WHERE user_id = 'u1' AND item_key = 'consumable:recompensa'")).toBe(2);
  });

  it('o Progresso em Dobro gravado no relatório dobra toda a prova, inclusive o Ápice', async () => {
    const run = async (amulets: number) => {
      const db = database();
      const d1 = new FakeD1(db) as unknown as D1Database;
      history(db, { id: 'a1', completedAt: PANTEAO_STARTS_AT + 86_460_000, career: { longRangeGoals: 10 }, amulets });
      const state = await syncPanteaoCredits(d1, 'u1', now);
      return state.progress.zeus;
    };
    const plain = await run(0);
    const doubled = await run(2);
    expect(doubled.value).toBe(plain.value * 2);
    expect(doubled.peak).toBe(plain.peak * 2);
  });

  it('a loja vende o conjunto de molduras do Olimpo uma vez só, e a leitura leve devolve os itens do evento', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    await syncPanteaoCredits(d1, 'u1', now);
    db.prepare("INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES ('u1', ?, 0, 0)").run(PANTEAO_ID);
    db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES ('u1', ?, 'competition:teste', 'competition', 3000, 'teste', 0)").run(PANTEAO_ID);
    expect(await loadMainEventOwnedItems(d1, 'u1', PANTEAO_ID)).toEqual([]);
    expect(await purchaseMainEventItem(d1, 'u1', 'olimpo-card-frame-set', '7d1c2f3a-1111-4a1b-8c1d-000000000031', now, PANTEAO_ID)).toMatchObject({ balance: 3000 - price('olimpo-card-frame-set'), ownedItems: ['olimpo-card-frame-set'] });
    expect(await loadMainEventOwnedItems(d1, 'u1', PANTEAO_ID)).toEqual(['olimpo-card-frame-set']);
    expect(await purchaseMainEventItem(d1, 'u1', 'olimpo-card-frame-set', '7d1c2f3a-1111-4a1b-8c1d-000000000032', now, PANTEAO_ID)).toMatchObject({ error: 'item_already_owned' });
  });

  it('depois do fim a Loja ainda vende com o saldo que sobrou, e antes de abrir não vende', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    await syncPanteaoCredits(d1, 'u1', now);
    db.prepare("INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES ('u1', ?, 0, 0)").run(PANTEAO_ID);
    db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES ('u1', ?, 'competition:teste', 'competition', 2000, 'teste', 0)").run(PANTEAO_ID);
    expect(await purchaseMainEventItem(d1, 'u1', 'raio-name', '7d1c2f3a-1111-4a1b-8c1d-000000000041', PANTEAO_STARTS_AT - 1, PANTEAO_ID)).toMatchObject({ error: 'event_not_active' });
    expect(await purchaseMainEventItem(d1, 'u1', 'raio-name', '7d1c2f3a-1111-4a1b-8c1d-000000000042', PANTEAO_ENDS_AT + 1000, PANTEAO_ID)).toMatchObject({ balance: 2000 - price('raio-name'), ownedItems: ['raio-name'] });
  });

  it('depois do fim o banner ainda sorteia com o saldo que sobrou, e antes de abrir não sorteia', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    await syncPanteaoCredits(d1, 'u1', now);
    db.prepare("INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES ('u1', ?, 0, 0)").run(PANTEAO_ID);
    db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES ('u1', ?, 'competition:teste', 'competition', 500, 'teste', 0)").run(PANTEAO_ID);
    const price = PANTEAO_MAIN_EVENT.banner.price;
    expect(await drawMainEventCard(d1, 'u1', 'draw-ant-0001', PANTEAO_STARTS_AT - 1, () => 0.5, PANTEAO_ID)).toMatchObject({ error: 'event_not_active' });
    const after = await drawMainEventCard(d1, 'u1', 'draw-pos-0001', PANTEAO_ENDS_AT + 1000, () => 0.5, PANTEAO_ID);
    expect(after).not.toHaveProperty('error');
    expect(balance(db)).toBe(500 - price);
  });
});

describe('Ascensão dos Deuses no servidor', () => {
  const now = PANTEAO_STARTS_AT + 60_000;
  // 45 títulos perfeitos no Imortal fecham os 39 níveis (Oferenda, Bênção e Ápice dos 13 deuses).
  const careerOfAll = { longRangeGoals: 100, headerGoals: 200, setPieceGoals: 100, counterAttackGoals: 100, hatTricks: 50, comebackWins: 5, threeScorerMatches: 20, winsBy5: 50, bestWinStreak: 15, tripleAssistMatches: 10 };
  const fillTrials = (db: DatabaseSync) => { for (let i = 0; i < 45; i++) history(db, { id: `t${i}`, champion: true, goals: 200, goalsAgainst: 0, career: careerOfAll, completedAt: PANTEAO_STARTS_AT + 1000 + i }); };

  it('só abre com os 39 níveis e a prova conta só depois da abertura', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    history(db, { id: 'a', champion: true });
    expect((await syncPanteaoCredits(d1, 'u1', now)).ascension).toBeNull();
    fillTrials(db);
    const state = await syncPanteaoCredits(d1, 'u1', now);
    expect(state.ascension).toMatchObject({ openedAt: now, consecrated: {} });
    expect(state.ascension!.progress.zeus).toBe(0);
    // Uma segunda leitura mantém a abertura gravada.
    expect((await syncPanteaoCredits(d1, 'u1', now + 5000)).ascension!.openedAt).toBe(now);
  });

  it('consagra em ordem, debita a Ambrosia e libera a peça do nível', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    fillTrials(db);
    await syncPanteaoCredits(d1, 'u1', now);
    expect(await consecratePanteaoGod(d1, 'u1', 'zeus', now + 1000)).toEqual({ error: 'goal_not_reached' });
    expect(await consecratePanteaoGod(d1, 'u1', 'nao-existe', now + 1000)).toEqual({ error: 'invalid_god' });
    // 220 gols de fora da área, com ou sem Dobra (440): passa do nível I (200) e não chega ao II (450).
    history(db, { id: 'novo', champion: true, goals: 100, goalsAgainst: 1, career: { longRangeGoals: 220 }, completedAt: now + 2000 });
    expect(await consecratePanteaoGod(d1, 'u1', 'zeus', now + 3000)).toMatchObject({ level: 1 });
    expect((db.prepare("SELECT amount FROM main_event_ledger WHERE entry_key = 'consecrate:zeus:1'").get() as { amount: number }).amount).toBe(-500);
    expect(balance(db)).toBe((db.prepare('SELECT SUM(amount) AS total FROM main_event_ledger WHERE user_id = ?').get('u1') as { total: number }).total);
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_name_styles WHERE user_id = 'u1' AND style_key = 'ascensao-zeus'").get() as { n: number }).n).toBe(1);
    expect(await consecratePanteaoGod(d1, 'u1', 'zeus', now + 4000)).toEqual({ error: 'goal_not_reached' });
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_frames WHERE user_id = 'u1' AND frame_key = 'ascensao-zeus'").get() as { n: number }).n).toBe(0);
    // O nível II dá só a moldura: a tela de gol vem com a capa, no nível III.
    history(db, { id: 'novo2', champion: true, goals: 100, goalsAgainst: 1, career: { longRangeGoals: 250 }, completedAt: now + 5000 });
    expect(await consecratePanteaoGod(d1, 'u1', 'zeus', now + 6000)).toMatchObject({ level: 2 });
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_frames WHERE user_id = 'u1' AND frame_key = 'ascensao-zeus'").get() as { n: number }).n).toBe(1);
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_goal_skins WHERE user_id = 'u1' AND skin_key = 'ascensao-zeus'").get() as { n: number }).n).toBe(0);
    history(db, { id: 'novo3', champion: true, goals: 100, goalsAgainst: 1, career: { longRangeGoals: 300 }, completedAt: now + 7000 });
    expect(await consecratePanteaoGod(d1, 'u1', 'zeus', now + 8000)).toMatchObject({ level: 3 });
    expect((db.prepare("SELECT COUNT(*) AS n FROM user_goal_skins WHERE user_id = 'u1' AND skin_key = 'ascensao-zeus'").get() as { n: number }).n).toBe(1);
  });
});
