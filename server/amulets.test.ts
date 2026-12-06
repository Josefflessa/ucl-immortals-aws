import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { handleAccountRequest } from './account-api';
import { buyAmulet } from './album';
import { loadAlbumState } from './album';
import { armedWithout, refundAmulets, spendAmulets } from './inventory';
import { syncMainEventCompetitionCredits } from './main-events';
import { claimPatchNote, loadPatchClaims } from './patch-claims';
import { PATCH_NOTES } from '../shared/patchNotes';
import { botTeamFor, createStandardRules } from '../shared/game/ruleset';
import { persistCompletedCompetition } from './competition-persistence';
import type { RoomState } from './handlers';
import { EVENT_UNIQUE_CARDS } from '../shared/game/gameData';
import { AMULETS } from '../shared/game/amulets';
import { evaluateGameEvent, GAME_EVENTS } from '../shared/game/events';
import { DAILY_SEASON_MISSIONS, evaluateSeasonMission } from '../shared/game/seasonMissions';
import { currentSeason } from '../shared/game/seasons';
import { competitionCoinReward, weekendBonusKind } from '../shared/game/competitionRanking';
import { GALA_MAIN_EVENT } from '../shared/game/mainEvents';
import { loadCareerInWindow } from './achievements';
import { loadSeasonMissionRows } from './season-pass';

// A minimal D1 over node:sqlite (same approach as album.test.ts).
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
  return db;
}

async function setup(username: string) {
  const db = database();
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
  await call('/api/auth/register', { method: 'POST', body: { username, password: 'senha-segura-123' } });
  const session = await call('/api/auth/login', { method: 'POST', body: { username, password: 'senha-segura-123' } });
  const { user_id: userId } = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(username) as { user_id: string };
  await call('/api/account/album', { cookie: session.cookie });
  const give = (key: string, quantity: number) => db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, ?, 1)
    ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = excluded.quantity`).run(userId, key, quantity);
  const stock = (key: string) => (db.prepare('SELECT quantity FROM user_inventory WHERE user_id = ? AND item_key = ?').get(userId, key) as { quantity: number } | undefined)?.quantity ?? 0;
  const coins = async () => (await call('/api/account/album', { cookie: session.cookie })).body.coins as number;
  const save = (body: Record<string, unknown>) => call('/api/account/history', { method: 'POST', cookie: session.cookie, body });
  const arm = (ids: string[]) => db.prepare('UPDATE profiles SET armed_amulets = ? WHERE user_id = ?').run(ids.length ? JSON.stringify(ids) : null, userId);
  const armed = () => JSON.parse((db.prepare('SELECT armed_amulets FROM profiles WHERE user_id = ?').get(userId) as { armed_amulets: string | null }).armed_amulets ?? 'null') ?? [];
  return { db, env, call, cookie: session.cookie, userId, give, stock, coins, save, arm, armed };
}

const history = (extra: Record<string, unknown> = {}, report: Record<string, unknown> = {}) => ({
  mode: 'solo', difficultyId: 'gold', formatId: 'league_knockout', teamName: 'Time Teste', finishStage: 'semifinalist',
  report: { version: 1, games: 10, wins: 6, draws: 2, losses: 2, goals: 20, ...report }, ...extra,
});
const weekend = () => (weekendBonusKind(Date.now()) === 'coins' ? 2 : 1);
const weekendRewards = () => (weekendBonusKind(Date.now()) === 'rewards' ? 2 : 1);

describe('Amuletos — loja da conta', () => {
  it('vende só os amuletos de moeda da conta, e o de evento só enquanto o evento está ativo', async () => {
    const { env, userId, db } = await setup('lojista');
    db.prepare('UPDATE user_album SET coins = 2500 WHERE user_id = ?').run(userId);
    const insideEvent = GALA_MAIN_EVENT.startsAt + 1000;
    expect(await buyAmulet(env.DB, userId, 'progresso', 2, insideEvent)).toEqual({ item: 'consumable:progresso', quantity: 2 });
    expect(db.prepare("SELECT quantity FROM user_inventory WHERE item_key = 'consumable:progresso'").get()).toEqual({ quantity: 2 });
    expect((db.prepare('SELECT coins FROM user_album WHERE user_id = ?').get(userId) as { coins: number }).coins).toBe(2500 - 2 * 800);
    expect(await buyAmulet(env.DB, userId, 'faro', 1, insideEvent)).toEqual({ item: 'consumable:faro', quantity: 1 });
    expect(await buyAmulet(env.DB, userId, 'faro', 1, GALA_MAIN_EVENT.endsAt + 1)).toEqual({ error: 'amulet_unavailable' });
    expect(await buyAmulet(env.DB, userId, 'cofre', 1, insideEvent)).toEqual({ error: 'not_for_sale' });
    expect(await buyAmulet(env.DB, userId, 'inexistente', 1, insideEvent)).toEqual({ error: 'not_for_sale' });
    expect(await buyAmulet(env.DB, userId, 'progresso', 11, insideEvent)).toEqual({ error: 'invalid_quantity' });
    expect(await buyAmulet(env.DB, userId, 'gols', 1, insideEvent)).toEqual({ error: 'not_for_sale' });
  });

  it('não vende sem moeda e não debita nada', async () => {
    const { env, userId, db } = await setup('semgrana');
    db.prepare('UPDATE user_album SET coins = 10 WHERE user_id = ?').run(userId);
    expect(await buyAmulet(env.DB, userId, 'recompensa', 1, Date.now())).toEqual({ error: 'not_enough_coins' });
    expect(db.prepare("SELECT quantity FROM user_inventory WHERE item_key = 'consumable:recompensa'").get()).toBeUndefined();
    expect((db.prepare('SELECT coins FROM user_album WHERE user_id = ?').get(userId) as { coins: number }).coins).toBe(10);
  });

  it('os preços do evento espelham o catálogo de amuletos', () => {
    for (const [itemId, item] of Object.entries(GALA_MAIN_EVENT.storeItems)) {
      if (item.kind !== 'amulet') continue;
      const amulet = AMULETS.find(candidate => candidate.key === item.amuletKey);
      expect(amulet, itemId).toBeDefined();
      expect(amulet?.shop).toEqual({ currency: 'prestige', price: item.price, eventId: GALA_MAIN_EVENT.id });
    }
  });
});

describe('Amuletos — gasto ao salvar a competição', () => {
  const ctx = (extra = {}) => ({ difficultyId: 'gold', goals: 10, wins: 5, eventStarts: false, now: Date.now(), ...extra });

  it('só gasta o que a conta tem e o que rende, sem passar do estoque', async () => {
    const { env, userId, give, stock } = await setup('gastador');
    give('consumable:cofre', 1);
    give('consumable:progresso', 1);
    // Duas cópias pedidas, uma só no estoque: gasta uma. A repetida sem estoque não passa.
    expect(await spendAmulets(env.DB, userId, ['cofre', 'cofre', 'progresso', 'progresso'], ctx(), 1)).toEqual(['cofre', 'progresso']);
    expect(stock('consumable:cofre')).toBe(0);
    expect(stock('consumable:progresso')).toBe(0);
    // Uma competição concluída sempre avança o contador de competições, mesmo sem gols ou vitórias.
    give('consumable:progresso', 1);
    expect(await spendAmulets(env.DB, userId, ['progresso'], ctx({ goals: 0, wins: 0 }), 1)).toEqual(['progresso']);
    expect(stock('consumable:progresso')).toBe(0);
    // O Faro de Artilheiro não rende no Ouro.
    give('consumable:faro', 1);
    expect(await spendAmulets(env.DB, userId, ['faro'], ctx({ now: GALA_MAIN_EVENT.startsAt + 1000 }), 1)).toEqual([]);
    expect(await spendAmulets(env.DB, userId, ['faro'], ctx({ difficultyId: 'legendary', now: GALA_MAIN_EVENT.startsAt + 1000 }), 1)).toEqual(['faro']);
    // Devolver repõe o estoque.
    await refundAmulets(env.DB, userId, ['faro'], 2);
    expect(stock('consumable:faro')).toBe(1);
  });

  it('Cofre em Dobro dobra a moeda da conta, e dois somam x3, multiplicando o fim de semana', async () => {
    const one = await setup('cofre1');
    one.give('consumable:cofre', 1);
    one.arm(['cofre']);
    const base = competitionCoinReward('semifinalist', 'gold');
    const before = await one.coins();
    const saved = await one.save(history({ sourceKey: 'solo:a' }));
    expect(saved.status).toBe(201);
    expect(saved.body.amulets).toEqual(['cofre']);
    expect(saved.body.armed).toEqual([]);
    expect(one.armed()).toEqual([]);
    expect((await one.coins()) - before).toBe(base * 2 * weekend());
    expect(one.stock('consumable:cofre')).toBe(0);
    expect(JSON.parse((one.db.prepare('SELECT report_json FROM competition_history').get() as { report_json: string }).report_json).amulets).toMatchObject({ used: ['cofre'], coins: 2, reward: 1 });

    const two = await setup('cofre2');
    two.give('consumable:cofre', 2);
    two.arm(['cofre', 'cofre']);
    const beforeTwo = await two.coins();
    await two.save(history({ sourceKey: 'solo:b' }));
    expect((await two.coins()) - beforeTwo).toBe(base * 3 * weekend());
    expect(two.stock('consumable:cofre')).toBe(0);
  });

  it('Recompensa em Dobro dobra o envelope', async () => {
    const { give, save, stock, call, cookie, arm } = await setup('recompensado');
    give('consumable:recompensa', 1);
    arm(['recompensa']);
    await save(history({ sourceKey: 'solo:r', champion: true, finishStage: 'champion' }));
    expect(stock('envelope:gold')).toBe(2 * weekendRewards());
    expect(stock('pack:gold')).toBe(2 * weekendRewards());
    const items = (await call('/api/account/inventory', { cookie })).body.items;
    expect(items['envelope:gold']).toBe(2 * weekendRewards());
    expect(items['pack:gold']).toBe(2 * weekendRewards());
  });

  it('Progresso em Dobro chega do salvamento solo aos objetivos de eventos e do passe', async () => {
    const account = await setup('progresso2x');
    account.give('consumable:progresso', 1);
    account.arm(['progresso']);

    const saved = await account.save(history({ sourceKey: 'solo:progresso2x' }));
    expect(saved.status).toBe(201);
    expect(saved.body.amulets).toEqual(['progresso']);
    expect(account.stock('consumable:progresso')).toBe(0);
    expect(account.armed()).toEqual([]);
    expect(JSON.parse((account.db.prepare('SELECT report_json FROM competition_history').get() as { report_json: string }).report_json).amulets)
      .toMatchObject({ used: ['progresso'], goals: 2, wins: 2, competitions: 2 });

    const completedAt = Number((account.db.prepare('SELECT completed_at FROM competition_history').get() as { completed_at: number }).completed_at);
    const career = await loadCareerInWindow(account.env.DB, account.userId, completedAt, completedAt + 1);
    expect(career[0]?.amuletWeight).toBe(2);
    const sourceEvent = GAME_EVENTS.find(event => event.objectives.some(objective => /^Conclua \d+ competições/.test(objective.label)))!;
    const competitionObjective = sourceEvent.objectives.find(objective => /^Conclua \d+ competições/.test(objective.label))!;
    const event = { ...sourceEvent, startsAt: completedAt, endsAt: completedAt + 1, objectives: [competitionObjective], choices: undefined };
    expect(evaluateGameEvent(event, career).objectives[0]?.progress).toBe(2);

    const seasonRows = await loadSeasonMissionRows(account.env.DB, account.userId, currentSeason(completedAt));
    const mission = DAILY_SEASON_MISSIONS.find(candidate => candidate.rule.kind === 'competitions' && !candidate.rule.mode && !candidate.rule.minDifficulty)!;
    expect(evaluateSeasonMission(mission, seasonRows, { start: completedAt, end: completedAt + 1 }).progress).toBe(2);
  });

  it('devolve o amuleto se o lote do histórico falhar e mantém a lista aplicada', async () => {
    const account = await setup('falhahistorico');
    account.give('consumable:cofre', 1);
    account.arm(['cofre']);
    account.db.exec(`CREATE TRIGGER reject_competition_history BEFORE INSERT ON competition_history
      BEGIN SELECT RAISE(ABORT, 'forced history failure'); END;`);

    await expect(account.save(history({ sourceKey: 'solo:falha' }))).rejects.toThrow('forced history failure');
    expect(account.stock('consumable:cofre')).toBe(1);
    expect(account.armed()).toEqual(['cofre']);
    expect(account.db.prepare('SELECT id FROM competition_history').get()).toBeUndefined();
  });

  it('preserva e devolve uma nova aplicação feita enquanto a competição era salva', async () => {
    const account = await setup('aplicacaoconcorrente');
    account.give('consumable:cofre', 1);
    account.give('consumable:progresso', 1);
    account.arm(['cofre']);
    account.db.exec(`CREATE TRIGGER newer_amulet_selection AFTER UPDATE OF quantity ON user_inventory
      WHEN NEW.item_key = 'consumable:cofre'
      BEGIN UPDATE profiles SET armed_amulets = '["progresso"]' WHERE user_id = NEW.user_id; END;`);

    const saved = await account.save(history({ sourceKey: 'solo:concorrente' }));
    expect(saved.body.armed).toEqual(['progresso']);
    expect(account.armed()).toEqual(['progresso']);
    expect(account.stock('consumable:cofre')).toBe(0);
    expect(account.stock('consumable:progresso')).toBe(1);
  });

  it('sem estoque, o amuleto aplicado não vale e a competição paga o normal', async () => {
    const { save, coins, stock, arm } = await setup('semestoque');
    arm(['cofre']);
    const before = await coins();
    const saved = await save(history({ sourceKey: 'solo:n' }));
    expect(saved.body.amulets).toEqual([]);
    expect((await coins()) - before).toBe(competitionCoinReward('semifinalist', 'gold') * weekend());
    expect(stock('consumable:cofre')).toBe(0);
  });

  it('ignora amuletos escritos pelo cliente no corpo e no relatório, só vale o que está aplicado', async () => {
    const { save, db, give, stock } = await setup('trapaceiro');
    give('consumable:cofre', 1);
    await save(history({ sourceKey: 'solo:t', amulets: ['cofre'] }, { amulets: { used: ['cofre'], coins: 3, prestige: 3 } }));
    expect(stock('consumable:cofre')).toBe(1);
    expect(JSON.parse((db.prepare('SELECT report_json FROM competition_history').get() as { report_json: string }).report_json).amulets).toBeUndefined();
  });

  it('um reenvio da mesma competição não gasta de novo e devolve o item', async () => {
    const { save, give, stock, arm, armed } = await setup('reenvio');
    give('consumable:cofre', 2);
    arm(['cofre']);
    const body = history({ sourceKey: 'solo:dup' });
    expect((await save(body)).status).toBe(201);
    // Aplicado de novo para a segunda tentativa, que é a mesma competição: não gasta e continua aplicado.
    arm(['cofre']);
    expect((await save(body)).body.duplicate).toBe(true);
    expect(stock('consumable:cofre')).toBe(1);
    expect(armed()).toEqual(['cofre']);
  });

  it('Titularidade em Dobro permite contar todas as titularidades em dobro, e só com o amuleto', async () => {
    const eventCardId = EVENT_UNIQUE_CARDS[0].id;
    const withAmulet = await setup('titular1');
    withAmulet.db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)').run(withAmulet.userId, eventCardId, 'test', 1);
    withAmulet.db.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 1, 1)').run(withAmulet.userId, eventCardId);
    withAmulet.give('consumable:titularidade', 1);
    withAmulet.arm(['titularidade']);
    const report = { games: 8, eventCardProgress: { campaignId: 'c1', starts: { [eventCardId]: 8 }, startsBase: true } };
    const saved = await withAmulet.save(history({ sourceKey: 'solo:c1' }, report));
    expect(saved.body.amulets).toEqual(['titularidade']);
    expect((await loadAlbumState(withAmulet.env.DB, withAmulet.userId)).stickers.find(sticker => sticker[0] === eventCardId)?.[3]).toBe(16);

    const without = await setup('titular2');
    without.db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)').run(without.userId, eventCardId, 'test', 1);
    without.db.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 1, 1)').run(without.userId, eventCardId);
    await without.save(history({ sourceKey: 'solo:c2' }, { games: 8, eventCardProgress: { campaignId: 'c2', starts: { [eventCardId]: 4 }, startsBase: true } }));
    // Sem o item aplicado as titularidades contam uma vez, mesmo que o corpo seja de um cliente que quer dobrar.
    expect((await loadAlbumState(without.env.DB, without.userId)).stickers.find(sticker => sticker[0] === eventCardId)?.[3] ?? 0).toBe(4);
    // Um cliente antigo (sem startsBase) que manda a contagem dobrada sem o item continua sem passar do teto.
    const legacy = await setup('titular3');
    legacy.db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)').run(legacy.userId, eventCardId, 'test', 1);
    legacy.db.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 1, 1)').run(legacy.userId, eventCardId);
    await legacy.save(history({ sourceKey: 'solo:c3' }, { games: 8, eventCardProgress: { campaignId: 'c3', starts: { [eventCardId]: 16 } } }));
    expect((await loadAlbumState(legacy.env.DB, legacy.userId)).stickers.find(sticker => sticker[0] === eventCardId)?.[3] ?? 0).toBe(0);
  });
});

describe('Amuletos — Prestígio e contadores', () => {
  it('Faro de Artilheiro dobra o Prestígio dos gols', async () => {
    const { db, env, userId } = await setup('artilheiro');
    const insert = (id: string, amulets: unknown) => db.prepare(`INSERT INTO competition_history
      (id, user_id, mode, difficulty_id, format_id, team_name, champion, competition_points, finish_stage, report_json, source_key, completed_at)
      VALUES (?, ?, 'solo', 'immortal', 'league_knockout', 'T', 0, 0, 'semifinalist', ?, ?, ?)`)
      .run(id, userId, JSON.stringify({ goals: 10, ...(amulets ? { amulets } : {}) }), id, GALA_MAIN_EVENT.startsAt + 5000);
    insert('h1', { used: ['faro'], prestige: 2 });
    insert('h2', undefined);
    await syncMainEventCompetitionCredits(env.DB, userId, GALA_MAIN_EVENT.startsAt + 6000, GALA_MAIN_EVENT.id);
    const amounts = db.prepare("SELECT source_id, amount FROM main_event_ledger WHERE kind = 'competition' ORDER BY source_id").all();
    expect(amounts).toEqual([{ source_id: 'h1', amount: 20 }, { source_id: 'h2', amount: 10 }]);
  });
});

describe('Novidades — resgate', () => {
  const claimable = PATCH_NOTES.flatMap(version => version.itens.flatMap(item => (item.resgate && item.id ? [{ versionId: version.id, item }] : [])))[0];

  it('o servidor entrega o resgate uma única vez e lista o que já foi resgatado', async () => {
    expect(claimable, 'deve existir um item de Novidades com resgate').toBeDefined();
    const { env, userId, stock, call, cookie } = await setup('resgatador');
    const first = await claimPatchNote(env.DB, userId, claimable.versionId, claimable.item.id!, 1000);
    expect(first).toEqual({ claimed: true });
    for (const grant of claimable.item.resgate!) expect(stock(grant.key)).toBe(grant.quantity);
    expect(await claimPatchNote(env.DB, userId, claimable.versionId, claimable.item.id!, 2000)).toEqual({ claimed: false });
    for (const grant of claimable.item.resgate!) expect(stock(grant.key)).toBe(grant.quantity);
    expect(await loadPatchClaims(env.DB, userId)).toEqual([`${claimable.versionId}:${claimable.item.id}`]);
    expect((await call('/api/account/patch-claims', { cookie })).body).toEqual({ claimed: [`${claimable.versionId}:${claimable.item.id}`] });
  });

  it('recusa item inexistente ou sem resgate e exige conta', async () => {
    const { env, userId, call, cookie } = await setup('curioso');
    expect(await claimPatchNote(env.DB, userId, 'nao-existe', 'nada')).toEqual({ error: 'not_found' });
    expect((await call('/api/account/patch-notes/claim', { method: 'POST', cookie, body: { versionId: PATCH_NOTES[0].id, itemId: 'nada' } })).status).toBe(404);
    expect((await call('/api/account/patch-claims')).status).toBe(401);
    expect((await call('/api/account/patch-notes/claim', { method: 'POST', body: {} })).status).toBe(401);
  });
});

describe('Amuletos — sala online', () => {
  function onlineRoom(accountId: string, extra: Record<string, unknown> = {}) {
    const rules = createStandardRules();
    const team = botTeamFor(rules, 'Meu time');
    return {
      code: 'ABCD', roomEpoch: 1, difficulty: 'gold', phase: 'report', champion: team.id, ruleSet: null, competitionFormat: rules.format,
      players: [{ id: 'p1', name: 'Ana', accountId, team, points: 0, bets: [] }],
      botTeams: [], leagueFixtures: [], leagueStandings: [], knockoutBracket: null, leagueRound: 0, ...extra,
    } as unknown as RoomState;
  }
  const onlineReport = (account: Awaited<ReturnType<typeof setup>>) => JSON.parse((account.db.prepare('SELECT report_json FROM competition_history WHERE user_id = ?').get(account.userId) as { report_json: string }).report_json);

  it('gasta os amuletos aplicados no Inventário uma vez e grava o efeito no relatório', async () => {
    const account = await setup('online1');
    account.give('consumable:cofre', 2);
    account.give('consumable:recompensa', 1);
    account.arm(['cofre', 'recompensa']);
    await persistCompletedCompetition(account.env, onlineRoom(account.userId));
    await persistCompletedCompetition(account.env, onlineRoom(account.userId));
    expect(account.stock('consumable:cofre')).toBe(1);
    expect(account.stock('consumable:recompensa')).toBe(0);
    expect(onlineReport(account).amulets).toMatchObject({ used: ['cofre', 'recompensa'], coins: 2, reward: 2 });
    expect(account.armed()).toEqual([]);
  });

  it('Progresso em Dobro grava x2 nos três contadores no histórico online e consome uma vez', async () => {
    const account = await setup('onlineprogresso2x');
    account.give('consumable:progresso', 1);
    account.arm(['progresso']);

    await persistCompletedCompetition(account.env, onlineRoom(account.userId));
    expect(onlineReport(account).amulets).toMatchObject({ used: ['progresso'], goals: 2, wins: 2, competitions: 2 });
    expect(account.stock('consumable:progresso')).toBe(0);
    expect(account.armed()).toEqual([]);
  });

  it('não gasta sem amuleto aplicado nem em sala personalizada, e o aplicado continua aplicado', async () => {
    const none = await setup('online2');
    none.give('consumable:cofre', 1);
    await persistCompletedCompetition(none.env, onlineRoom(none.userId));
    expect(none.stock('consumable:cofre')).toBe(1);
    expect(onlineReport(none).amulets).toBeUndefined();

    const custom = await setup('online3');
    custom.give('consumable:cofre', 1);
    custom.arm(['cofre']);
    await persistCompletedCompetition(custom.env, onlineRoom(custom.userId, { ruleSet: createStandardRules() }));
    expect(custom.stock('consumable:cofre')).toBe(1);
    expect(custom.armed()).toEqual(['cofre']);
  });
});

describe('Amuletos — aplicar e cancelar no Inventário', () => {
  const put = (account: Awaited<ReturnType<typeof setup>>, amulets: unknown) => account.call('/api/account/amulets', { method: 'PUT', cookie: account.cookie, body: { amulets } });

  it('aplica, mostra na conta e cancela, com no máximo as cópias que a conta tem e dois espaços', async () => {
    const account = await setup('aplicador');
    account.give('consumable:cofre', 2);
    account.give('consumable:progresso', 1);
    expect((await put(account, ['cofre', 'progresso'])).body).toEqual({ armed: ['cofre', 'progresso'] });
    expect(account.armed()).toEqual(['cofre', 'progresso']);
    expect((await account.call('/api/auth/me', { cookie: account.cookie })).body.account.armedAmulets).toEqual(['cofre', 'progresso']);
    expect((await put(account, ['cofre', 'cofre'])).body).toEqual({ armed: ['cofre', 'cofre'] });
    expect((await put(account, ['progresso', 'progresso'])).status).toBe(409);
    expect((await put(account, ['cofre', 'progresso', 'cofre'])).status).toBe(400);
    expect((await put(account, ['nada'])).status).toBe(400);
    expect((await put(account, 'cofre')).status).toBe(400);
    expect((await put(account, ['recompensa'])).body.error).toBe('amulet_not_owned');
    expect((await put(account, ['gols'])).status).toBe(400);
    // Cancelar é aplicar uma lista menor.
    expect((await put(account, ['cofre'])).body).toEqual({ armed: ['cofre'] });
    expect((await put(account, [])).body).toEqual({ armed: [] });
    expect(account.armed()).toEqual([]);
    // Aplicar não gasta nada.
    expect(account.stock('consumable:cofre')).toBe(2);
  });

  it('o que não rende continua aplicado e o que foi gasto sai da lista', async () => {
    const account = await setup('restante');
    account.give('consumable:cofre', 1);
    account.give('consumable:titularidade', 1);
    account.arm(['cofre', 'titularidade']);
    const saved = await account.save(history({ sourceKey: 'solo:resto' }, { goals: 0 }));
    expect(saved.body.amulets).toEqual(['cofre']);
    expect(saved.body.armed).toEqual(['titularidade']);
    expect(account.armed()).toEqual(['titularidade']);
    expect(account.stock('consumable:titularidade')).toBe(1);
  });

  it('exige conta', async () => {
    const account = await setup('semconta');
    expect((await account.call('/api/account/amulets', { method: 'PUT', body: { amulets: [] } })).status).toBe(401);
  });
});

describe('armedWithout', () => {
  it('cada amuleto gasto tira uma cópia aplicada', () => {
    expect(armedWithout(['cofre', 'cofre', 'progresso'], ['cofre'])).toEqual(['cofre', 'progresso']);
    expect(armedWithout(['cofre'], ['cofre', 'cofre'])).toEqual([]);
    expect(armedWithout(['cofre'], [])).toEqual(['cofre']);
  });
});
