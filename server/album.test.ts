import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAccountRequest } from './account-api';
import { applyCopy, applyCopiesBatch, sellCopies, sellCopiesBatch, setCardMarks, banner2Offer, buyBanner2Cards, halloweenBannerRotations, loadAlbumLevelSnapshots, loadAlbumState, loadFrameSetSnapshots, openItem, placeStickers } from './album';
import { recordEventCardStartCounts, recordSoloEventCardStarts } from './event-card-progression';
import { grantItemsOnceStatements, loadInventoryNews } from './inventory';
import { albumLevelForCard, eventCardStarts } from '../shared/game/album';
import { KANE_FRAME_SET } from '../shared/game/cardFrameSets';
import { EVENT_UNIQUE_CARDS, STORE_UNIQUE_CARDS, UNIQUE_CARDS } from '../shared/game/gameData';
import { BANNER_2_PITY_LIMIT } from '../shared/game/album';
import { albumCatalog, clubRewardKeys, REGION_PAGE_REWARD, SELL_VALUE, SHOP_PACK_PRICE } from '../shared/game/album';
import { seededRandom } from '../shared/game/random';

// ── A minimal D1 over node:sqlite (as in account-ranking.test.ts) ──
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
    await call('/api/auth/register', { method: 'POST', body: { username, password: 'senha-segura-123' } });
    const session = await call('/api/auth/login', { method: 'POST', body: { username, password: 'senha-segura-123' } });
    const row = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(username) as { user_id: string };
    return { cookie: session.cookie, userId: row.user_id };
  };
  return { call, register, env };
}
// Weekdays pay the base rewards; the weekend bonus (coins or rewards, alternating) would change the counts.
afterEach(() => { vi.useRealTimers(); });
const onWeekday = () => vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-01T15:00:00Z') });

const soloHistory = (difficultyId: string, extra: Record<string, unknown> = {}) => ({
  mode: 'solo', difficultyId, formatId: 'league_knockout', teamName: 'Time Teste',
  report: { version: 1, games: 10, wins: 6, draws: 2, losses: 2, goals: 20 }, ...extra,
});
const count = (items: readonly string[]) => items.reduce<Record<string, number>>((acc, key) => ({ ...acc, [key]: (acc[key] ?? 0) + 1 }), {});

describe('Banner 3 de Halloween', () => {
  it('mantém o Suárez disponível até 6/11 às 23h59 em Brasília e fecha à meia-noite', () => {
    const lastMinute = halloweenBannerRotations(Date.parse('2026-11-06T23:59:59-03:00'));
    expect(lastMinute.active).toBe(true);
    expect(lastMinute.current.dayStart).toBe('2026-11-06');
    expect(lastMinute.current.cards.unique).toContain('suarez_halloween_unico');
    expect(lastMinute.endsAt).toBe(Date.parse('2026-11-07T00:00:00-03:00'));
    expect(halloweenBannerRotations(lastMinute.endsAt).active).toBe(false);
  });
});

describe('Álbum de figurinhas — servidor', () => {
  it('aplica um lote por chave de cartão e não altera parcialmente um lote inválido', async () => {
    const { register, env } = api(database());
    const { userId } = await register('lotefigurinhas');
    const cards = albumCatalog().pages.find(page => page.kind === 'region')!.stickers.slice(0, 2);
    for (const cardId of cards) {
      await env.DB.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 1, 0, 0)')
        .bind(userId, cardId).run();
    }

    expect(await applyCopiesBatch(env.DB, userId, cards.map(cardId => ({ cardId, quantity: 1 })))).toEqual({ cards: 2, copies: 2 });
    expect(await applyCopiesBatch(env.DB, userId, cards.map(cardId => ({ cardId, quantity: 1 })))).toEqual({ error: 'no_spare_copy' });
    const state = await env.DB.prepare('SELECT card_id, copies, spare FROM user_stickers WHERE user_id = ? ORDER BY card_id')
      .bind(userId).all<{ card_id: string; copies: number; spare: number }>();
    expect(state.results).toEqual(cards.map(card_id => ({ card_id, copies: 2, spare: 0 })).sort((a, b) => a.card_id.localeCompare(b.card_id)));
  });

  it('leitura incremental do Álbum devolve só as cartas alteradas desde a última sincronização', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('incremental');
    const [old, fresh, marked] = albumCatalog().pages.find(page => page.kind === 'region')!.stickers.slice(0, 3);
    const insert = env.DB.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, ?, ?)');
    await insert.bind(userId, old, 0, 0).run();
    await insert.bind(userId, marked, 0, 0).run();

    const full = await call('/api/account/album', { cookie });
    const fullBody = full.body as { stickers: unknown[]; syncedAt: number };
    expect(fullBody.stickers).toHaveLength(2);
    expect(fullBody.syncedAt).toBeGreaterThan(0);

    // Nada mudou: só o estado pequeno volta, nenhuma carta.
    const quiet = (await call(`/api/account/album?since=${fullBody.syncedAt}`, { cookie })).body as { stickers?: unknown; stickerChanges: unknown[] };
    expect(quiet.stickers).toBeUndefined();
    expect(quiet.stickerChanges).toEqual([]);

    await insert.bind(userId, fresh, Date.now(), Date.now()).run();
    await call('/api/account/album/mark', { method: 'POST', cookie, body: { cardIds: [marked], favorite: true } });
    const delta = (await call(`/api/account/album?since=${fullBody.syncedAt}`, { cookie })).body as { stickerChanges: [string, number[] | null][] };
    expect(delta.stickerChanges.map(change => change[0]).sort()).toEqual([fresh, marked].sort());
    expect(delta.stickerChanges.find(change => change[0] === marked)?.[1]).toEqual([1, 0, 0, 2]);
    // Marca de tempo inválida cai na leitura completa.
    expect(((await call('/api/account/album?since=abc', { cookie })).body as { stickers: unknown[] }).stickers).toHaveLength(3);
  });

  it('trancar uma carta protege as repetidas da venda, mas não impede de aplicá-las', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('trancador');
    await call('/api/account/album', { cookie });
    const [locked, free] = albumCatalog().pages.find(page => page.kind === 'region')!.stickers.slice(0, 2);
    for (const cardId of [locked, free]) {
      await env.DB.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 2, 0, 0)').bind(userId, cardId).run();
    }

    const marked = await call('/api/account/album/mark', { method: 'POST', cookie, body: { cardIds: [locked], locked: true, favorite: true } });
    expect(marked.body).toEqual({ cards: [[locked, 3]] });
    // The state carries the marks as a bitmask after the event matches, and only when there is one.
    const state = await loadAlbumState(env.DB, userId);
    expect(state.stickers.find(s => s[0] === locked)).toEqual([locked, 1, 2, 0, 3]);
    expect(state.stickers.find(s => s[0] === free)).toEqual([free, 1, 2]);

    expect(await sellCopies(env.DB, userId, locked, 1)).toEqual({ error: 'card_locked' });
    expect(await sellCopiesBatch(env.DB, userId, [{ cardId: free, quantity: 1 }, { cardId: locked, quantity: 1 }])).toEqual({ error: 'card_locked' });
    // The refused batch sold nothing, not even the free card.
    expect((await loadAlbumState(env.DB, userId)).stickers.find(s => s[0] === free)?.[2]).toBe(2);
    expect(await applyCopy(env.DB, userId, locked, 1)).toEqual({ ok: true });

    await setCardMarks(env.DB, userId, [locked], { locked: false });
    expect(await sellCopies(env.DB, userId, locked, 1)).toMatchObject({ coins: expect.any(Number) });
    // Unlocking keeps the favorite; a card the account does not own is not marked.
    expect((await loadAlbumState(env.DB, userId)).stickers.find(s => s[0] === locked)?.[4]).toBe(2);
    const other = albumCatalog().pages.find(page => page.kind === 'region')!.stickers[5];
    expect(await setCardMarks(env.DB, userId, [other], { favorite: true })).toEqual({ error: 'invalid_card' });
    expect(await setCardMarks(env.DB, userId, ['nao-existe'], { favorite: true })).toEqual({ error: 'invalid_card' });
    expect(await setCardMarks(env.DB, userId, [locked], {})).toEqual({ error: 'invalid_quantity' });
  });

  it('cria o álbum sem presente de abertura nem pacote diário', async () => {
    const { call, register } = api(database());
    const { cookie } = await register('colecionador');
    const first = await call('/api/account/album', { cookie });
    expect(first.status).toBe(200);
    expect(first.body.inventory).toEqual({});
    expect(first.body.grants).toEqual([]);
    expect(first.body).toMatchObject({ coins: 0, stickers: [] });
    expect(first.body.dailyAvailable).toBeUndefined();
    // Visiting again does not create any opening reward.
    const again = await call('/api/account/album', { cookie });
    expect(again.body.grants).toEqual([]);
    expect(again.body.inventory).toEqual({});

    expect((await call('/api/account/album/daily', { method: 'POST', cookie })).status).toBe(404);
  });

  it('premia uma campanha nova sem visita ao álbum e não duplica as recompensas', async () => {
    onWeekday();
    const { call, register } = api(database());
    const { cookie } = await register('campeao');
    // The first saved competition initializes album rewards and is paid immediately.
    const beforeAlbumVisit = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', { champion: true, finishStage: 'champion' }) });
    expect(beforeAlbumVisit.body.albumGrants.filter((g: any) => g.source === 'campaign').map((g: any) => g.key)).toEqual(['envelope:gold', 'pack:gold']);
    const start = (await call('/api/account/album', { cookie })).body;
    expect(start.grants).toEqual([]);
    expect(start.inventory).toMatchObject({ 'envelope:gold': 1, 'pack:gold': 1 });

    // A gold campaign lost in the semi-final: an envelope.
    const lost = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', { finishStage: 'semifinalist' }) });
    expect(lost.body.albumGrants.filter((g: any) => g.source === 'campaign').map((g: any) => g.key)).toEqual(['envelope:gold']);
    // Every title gives one pack, regardless of previous titles at that difficulty.
    const title = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('legendary', { champion: true, finishStage: 'champion' }) });
    expect(title.body.albumGrants.filter((g: any) => g.source === 'campaign').map((g: any) => g.key)).toEqual(['envelope:legendary', 'pack:legendary']);
    const second = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('legendary', { champion: true, finishStage: 'champion' }) });
    expect(second.body.albumGrants.filter((g: any) => g.source === 'campaign').map((g: any) => g.key)).toEqual(['envelope:legendary', 'pack:legendary']);
    // Every gold title gives one pack.
    const goldAgain = await call('/api/account/history', { method: 'POST', cookie, body: soloHistory('gold', { champion: true, finishStage: 'champion' }) });
    expect(goldAgain.body.albumGrants.filter((g: any) => g.source === 'campaign').map((g: any) => g.key)).toEqual(['envelope:gold', 'pack:gold']);

    // Nothing is granted twice, however often the album is read.
    const state = (await call('/api/account/album', { cookie })).body;
    expect(state.grants).toEqual([]);
    expect(state.inventory['envelope:gold']).toBe(3);
    expect(state.inventory['pack:legendary']).toBe(2);
    expect(state.inventory['pack:gold']).toBe(2);
  });

  it('entrega o envelope correspondente à dificuldade de cada campanha concluída', async () => {
    onWeekday();
    const { call, register } = api(database());
    const { cookie } = await register('dificuldades');
    const tiers = ['bronze', 'silver', 'gold', 'legendary', 'immortal'] as const;

    for (const difficultyId of tiers) {
      const result = await call('/api/account/history', {
        method: 'POST',
        cookie,
        body: soloHistory(difficultyId, { finishStage: 'semifinalist' }),
      });
      expect(result.status).toBe(201);
      expect(result.body.albumGrants.filter((g: any) => g.source === 'campaign').map((grant: any) => grant.key)).toEqual([`envelope:${difficultyId}`]);
    }

    const state = (await call('/api/account/album', { cookie })).body;
    expect(state.inventory).toMatchObject(Object.fromEntries(tiers.map(tier => [`envelope:${tier}`, 1])));
  });

  it('abre pacotes do inventário: figurinhas novas entram, repetidas viram cópias de sobra', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('abridor');
    await call('/api/account/album', { cookie });
    const lookupPlan = await env.DB.prepare(`EXPLAIN QUERY PLAN SELECT s.card_id, s.copies, s.spare, COALESCE(p.matches, 0) AS event_matches
      FROM json_each(?) requested CROSS JOIN user_stickers s ON s.card_id = requested.value AND s.user_id = ?
      LEFT JOIN user_event_card_progress p ON p.user_id = s.user_id AND p.card_id = s.card_id`)
      .bind(JSON.stringify(albumCatalog().pages[0].stickers.slice(0, 2)), userId).all<{ detail: string }>();
    expect(lookupPlan.results.map(row => row.detail).join(' ')).toMatch(/user_stickers.*(?:PRIMARY KEY|autoindex).*user_id=\?.*card_id=\?/i);
    // No opening gift any more: the pack comes from a campaign (put straight in the inventory here).
    await env.DB.prepare('INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, 1, 0)').bind(userId, 'pack:gold').run();
    const opened = await call('/api/account/album/open', { method: 'POST', cookie, body: { item: 'pack:gold' } });
    expect(opened.status).toBe(200);
    expect(opened.body.result.cards).toHaveLength(5);
    expect(opened.body.inventory['pack:gold']).toBeUndefined();
    expect(opened.body.stickers).toBeUndefined();
    expect(opened.body.stickerChanges.map(([id]: [string]) => id).sort()).toEqual([...new Set(opened.body.result.cards.map((card: { id: string }) => card.id))].sort());
    const placed = opened.body.stickerChanges.reduce((n: number, [, sticker]: [string, number[] | null]) => n + (sticker?.[0] ?? 0) + (sticker?.[1] ?? 0), 0);
    expect(placed).toBe(5);
    expect((await call('/api/account/album/open', { method: 'POST', cookie, body: { item: 'pack:gold' } })).status).toBe(409);
    expect((await call('/api/account/album/open', { method: 'POST', cookie, body: { item: 'pack:diamond' } })).status).toBe(400);

    // The same card drawn twice in one pack: the second is a spare copy.
    const sameCard = () => 0; // the first rarity (bronze) and the first card of its pool, every time
    await env.DB.prepare('INSERT OR REPLACE INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, 1, 0)').bind(userId, 'pack:bronze').run();
    const result = await openItem(env.DB, userId, 'pack:bronze', sameCard);
    if ('error' in result) throw new Error(result.error);
    expect(result.cards.filter(c => c.isNew)).toHaveLength(1);
    const row = await env.DB.prepare('SELECT copies, spare FROM user_stickers WHERE user_id = ? AND card_id = ?').bind(userId, result.cards[0].id).first<{ copies: number; spare: number }>();
    expect(row).toEqual({ copies: 1, spare: 4 });
  });

  it('cópias de sobra sobem o nível ou viram moedas; moedas compram pacotes e figurinhas', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('negociante');
    await call('/api/account/album', { cookie });
    const card = albumCatalog().pages.find(p => p.kind === 'club')!.stickers.at(-1)!;
    const rarity = albumCatalog().stickers.get(card)!.rarity;
    await env.DB.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 3, 0, 0)').bind(userId, card).run();

    const applied = await call('/api/account/album/apply', { method: 'POST', cookie, body: { cardId: card } });
    expect(applied.body.stickers).toBeUndefined();
    expect(applied.body.stickerChanges).toContainEqual([card, [2, 2, 0]]);
    const sold = await call('/api/account/album/sell', { method: 'POST', cookie, body: { cardId: card, quantity: 2 } });
    expect(sold.body.coins).toBe(SELL_VALUE[rarity] * 2);
    expect(sold.body.stickerChanges).toContainEqual([card, [2, 0, 0]]);
    expect((await call('/api/account/album/apply', { method: 'POST', cookie, body: { cardId: card } })).status).toBe(409);
    expect((await call('/api/account/album/sell', { method: 'POST', cookie, body: { cardId: card, quantity: 1 } })).status).toBe(409);

    // The store accepts all five pack tiers; an empty balance cannot buy one.
    expect((await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'gold' } })).status).toBe(409);
    expect((await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'legendary' } })).status).toBe(409);
    expect((await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'immortal' } })).status).toBe(409);
    await env.DB.prepare('UPDATE user_album SET coins = 3000 WHERE user_id = ?').bind(userId).run();
    const bought = await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'gold' } });
    expect(bought.body.coins).toBe(3000 - SHOP_PACK_PRICE.gold!);
    expect(bought.body.inventory['pack:gold']).toBe(1);
    expect(bought.body.stickers).toBeUndefined();
    expect(bought.body.stickerChanges).toEqual([]);
    const legendary = await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'legendary' } });
    expect(legendary.body.coins).toBe(3000 - SHOP_PACK_PRICE.gold! - SHOP_PACK_PRICE.legendary!);
    expect(legendary.body.inventory['pack:legendary']).toBe(1);
    const immortal = await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'immortal' } });
    expect(immortal.body.coins).toBe(3000 - SHOP_PACK_PRICE.gold! - SHOP_PACK_PRICE.legendary! - SHOP_PACK_PRICE.immortal!);
    expect(immortal.body.inventory['pack:immortal']).toBe(1);
    // A specific sticker cannot be bought: stickers only come from packs and envelopes.
    expect((await call('/api/account/album/buy-sticker', { method: 'POST', cookie, body: { cardId: card } })).status).toBe(404);
  });

  it('completar um clube dá a moldura e o fundo dele; o perfil só aceita o que foi conquistado', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('torcedor');
    const other = await register('outro');
    await call('/api/account/album', { cookie });
    const page = albumCatalog().pages.filter(p => p.kind === 'club').sort((a, b) => a.stickers.length - b.stickers.length)[0];
    const [last, ...rest] = page.stickers;
    for (const id of rest) await env.DB.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 0, 0)').bind(userId, id).run();

    // The last sticker comes out of a pack.
    const done = await placeStickers(env.DB, userId, [last]);
    const keys = clubRewardKeys(page.clubId!);
    expect(done.pageRewards).toEqual([{ pageId: page.id, frameKey: keys.frameKey, coverKey: keys.coverKey, items: [], recompleted: false }]);
    expect((await call('/api/account/album', { cookie })).body.completedPages).toContain(page.id);
    expect((await call('/api/account/album', { cookie })).body.covers).toEqual([keys.coverKey]);

    const equipped = await call('/api/account/profile', { method: 'PATCH', cookie, body: { avatarFrameKey: keys.frameKey, coverKey: keys.coverKey } });
    expect(equipped.status).toBe(200);
    expect(equipped.body.account).toMatchObject({ avatarFrameKey: keys.frameKey, coverKey: keys.coverKey });
    // Someone who did not complete it cannot use it.
    expect((await call('/api/account/profile', { method: 'PATCH', cookie: other.cookie, body: { avatarFrameKey: keys.frameKey } })).status).toBe(403);
    expect((await call('/api/account/profile', { method: 'PATCH', cookie: other.cookie, body: { coverKey: keys.coverKey } })).status).toBe(403);

    // The profile shows how far the album went.
    const profile = await call('/api/users/torcedor', { cookie: other.cookie });
    expect(profile.body.album).toMatchObject({ owned: page.stickers.length, total: albumCatalog().stickers.size, completedPages: 1, clubsCompleted: [page.clubId] });
  });

  it('uma página regional completa dá pacotes; se ela crescer e for completada de novo, dá outro prêmio', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('viajante');
    await call('/api/account/album', { cookie });
    const page = albumCatalog().pages.filter(p => p.kind === 'region').sort((a, b) => a.stickers.length - b.stickers.length)[0];
    const [last, ...rest] = page.stickers;
    for (const id of rest) await env.DB.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 0, 0)').bind(userId, id).run();
    const before = (await call('/api/account/album', { cookie })).body.inventory;

    const done = await placeStickers(env.DB, userId, [last]);
    expect(done.pageRewards[0]).toMatchObject({ pageId: page.id, frameKey: null, items: REGION_PAGE_REWARD, recompleted: false });
    const after = (await call('/api/account/album', { cookie })).body.inventory;
    for (const [key, n] of Object.entries(count(REGION_PAGE_REWARD))) expect(after[key]).toBe((before[key] ?? 0) + n);

    // As if the page had been completed when it was one card smaller: completing it now counts again.
    await env.DB.prepare('UPDATE user_album_pages SET completed_size = completed_size - 1 WHERE user_id = ?').bind(userId).run();
    await env.DB.prepare('DELETE FROM user_stickers WHERE user_id = ? AND card_id = ?').bind(userId, last).run();
    const again = await placeStickers(env.DB, userId, [last]);
    expect(again.pageRewards[0]).toMatchObject({ pageId: page.id, recompleted: true });
  });

  it('exige conta', async () => {
    const { call } = api(database());
    expect((await call('/api/account/album')).status).toBe(401);
  });
});

describe('Únicas de evento — evolução por partidas', () => {
  const eventId = EVENT_UNIQUE_CARDS[0].id;
  const storeId = STORE_UNIQUE_CARDS[0].id;
  async function setup() {
    const db = database();
    const account = api(db);
    const { userId, cookie } = await account.register('eventlevels');
    db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)').run(userId, eventId, 'test', 1);
    db.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 1, 1)').run(userId, eventId);
    return { ...account, db, userId, cookie };
  }

  it('sobe a cada 100 titularidades e mantém as Únicas da loja por cópias', () => {
    for (const [matches, level] of [[0, 1], [99, 1], [100, 2], [199, 2], [200, 3], [300, 4], [400, 5], [900, 5]]) {
      expect(albumLevelForCard(eventId, 1, matches)).toBe(level);
    }
    expect(albumLevelForCard(eventId, 0, 400)).toBe(0);
    expect(albumLevelForCard(eventId, 10, 0)).toBe(1);
    expect(albumLevelForCard(storeId, 1, 400)).toBe(1);
    expect(albumLevelForCard(storeId, 7, 0)).toBe(4);
  });

  it('lê de uma vez o conjunto de molduras de cada conta, só das cartas que têm conjunto', async () => {
    const { env, db, userId } = await setup();
    const other = await (api(db) as { register: (name: string) => Promise<{ userId: string }> }).register('semconjunto');
    db.prepare('INSERT INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES (?, ?, 1, 1)').run(userId, KANE_FRAME_SET.eventId);
    db.prepare('INSERT INTO main_event_items (user_id, event_id, item_id, request_id, acquired_at) VALUES (?, ?, ?, ?, 1)').run(userId, KANE_FRAME_SET.eventId, KANE_FRAME_SET.itemId, 'r1');
    const snapshots = await loadFrameSetSnapshots(env.DB, [userId, other.userId, undefined]);
    expect(snapshots.get(userId)).toEqual({ kane_ballon_dor_2026_unico: true });
    expect(snapshots.get(other.userId)).toEqual({});
  });

  it('conta o XI de início, sem incluir reservas, espectadores ou outro time', () => {
    expect(eventCardStarts([
      { homeTeamId: 'me', awayTeamId: 'other', startingLineups: { home: [eventId, eventId, storeId], away: [] } },
      { homeTeamId: 'other', awayTeamId: 'me', startingLineups: { home: [eventId], away: [] } },
      { homeTeamId: 'other', awayTeamId: 'spectator', startingLineups: { home: [eventId], away: [] } },
      { homeTeamId: 'me', awayTeamId: 'other' },
    ], 'me')).toEqual(new Map([[eventId, 1]]));
  });

  it('acumula entre campanhas sem duplicar saves, replays ou dados antigos', async () => {
    const { env, userId } = await setup();
    const record = (campaign: string, n: number) => recordEventCardStartCounts(env.DB, userId, campaign, new Map([[eventId, n]]));
    await record('solo:a', 99);
    await Promise.all([record('solo:a', 99), record('solo:a', 99)]);
    await record('solo:a', 98);
    expect((await loadAlbumState(env.DB, userId)).stickers.find(s => s[0] === eventId)).toEqual([eventId, 1, 0, 99]);
    await record('online:b', 1);
    expect((await loadAlbumLevelSnapshots(env.DB, [userId])).get(userId)?.[eventId]).toBe(2);
    await record('solo:a', 100);
    await record('online:c', 200);
    await record('solo:d', 200);
    expect((await loadAlbumState(env.DB, userId)).stickers.find(s => s[0] === eventId)?.[3]).toBe(400);
    expect((await loadAlbumLevelSnapshots(env.DB, [userId])).get(userId)?.[eventId]).toBe(5);
  });

  it('não concede progresso antes de conquistar a carta e isola outras cartas', async () => {
    const { env, userId, db } = await setup();
    const otherEventId = EVENT_UNIQUE_CARDS[1].id;
    const record = (n: number) => recordEventCardStartCounts(env.DB, userId, 'solo:a', new Map([[otherEventId, n], [storeId, n]]));
    await record(5);
    expect(db.prepare('SELECT * FROM user_event_card_progress WHERE card_id = ?').get(otherEventId)).toBeUndefined();
    db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)').run(userId, otherEventId, 'test', 2);
    await record(6);
    expect(db.prepare('SELECT matches FROM user_event_card_progress WHERE user_id = ? AND card_id = ?').get(userId, otherEventId)).toEqual({ matches: 1 });
    expect(db.prepare('SELECT * FROM user_event_card_campaign_matches WHERE card_id = ?').get(storeId)).toBeUndefined();
  });

  it('inclui ida e volta na sincronização solo e não usa o agregado como partida', async () => {
    const { env, userId } = await setup();
    const result = { homeTeamId: 'me', awayTeamId: 'other', startingLineups: { home: [eventId], away: [] } };
    const state = {
      soloCampaignId: 'stable-save', playerTeam: { id: 'me' }, leagueResults: [result],
      knockoutBracket: { quarterFinals: [], semiFinals: [], final: { played: true, result, leg1: result, leg2: result } },
    };
    await recordSoloEventCardStarts(env.DB, userId, state);
    await recordSoloEventCardStarts(env.DB, userId, state);
    expect((await loadAlbumState(env.DB, userId)).stickers.find(s => s[0] === eventId)?.[3]).toBe(3);
  });

  it('expõe as partidas no álbum e bloqueia aplicar cópias em Únicas de evento', async () => {
    const { env, userId, call, cookie } = await setup();
    await recordEventCardStartCounts(env.DB, userId, 'solo:a', new Map([[eventId, 100]]));
    expect((await call('/api/account/album', { cookie })).body.stickers).toContainEqual([eventId, 1, 0, 100]);
    expect(await applyCopy(env.DB, userId, eventId)).toEqual({ error: 'event_card_match_progression' });
    expect(await applyCopiesBatch(env.DB, userId, [{ cardId: eventId, quantity: 1 }])).toEqual({ error: 'event_card_match_progression' });
  });

  it('o relatório salva a última partida mesmo se o autosave não terminou, sem duplicá-la', async () => {
    const { env, userId, call, cookie } = await setup();
    await recordEventCardStartCounts(env.DB, userId, 'solo:campaign-a', new Map([[eventId, 7]]));
    const body = soloHistory('gold', {
      sourceKey: 'solo:campaign-a',
      report: { games: 8, eventCardProgress: { campaignId: 'campaign-a', starts: { [eventId]: 8, [storeId]: 8 } } },
    });
    expect((await call('/api/account/history', { method: 'POST', cookie, body })).status).toBe(201);
    expect((await call('/api/account/history', { method: 'POST', cookie, body })).body.duplicate).toBe(true);
    expect((await loadAlbumState(env.DB, userId)).stickers.find(s => s[0] === eventId)?.[3]).toBe(8);
  });
});

describe('Inventário da conta', () => {
  it('compra e equipa os novos cosméticos aprovados somente após obter a posse', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('aparencianova');
    await call('/api/account/album', { cookie });
    await env.DB.prepare('UPDATE user_album SET coins = 2400 WHERE user_id = ?').bind(userId).run();

    const frames = ['louros-da-gloria', 'safira-deco', 'horizonte-ambar', 'perola-das-mares', 'cristal-de-inverno'];
    const covers = ['cover-arena-crepusculo', 'cover-gruta-ametista-suave'];
    const styles = ['assinatura', 'vibrante'];
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { avatarFrameKey: frames[0] } })).status).toBe(403);
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { coverKey: covers[0] } })).status).toBe(403);
    expect((await call('/api/account/profile', { method: 'PATCH', cookie, body: { nameStyleKey: styles[0] } })).status).toBe(403);
    for (const frameKey of frames) expect((await call('/api/account/album/buy-frame', { method: 'POST', cookie, body: { frameKey } })).status).toBe(200);
    for (const coverKey of covers) expect((await call('/api/account/album/buy-cover', { method: 'POST', cookie, body: { coverKey } })).status).toBe(200);
    for (const styleKey of styles) expect((await call('/api/account/album/buy-name-style', { method: 'POST', cookie, body: { styleKey } })).status).toBe(200);

    const appearance = await call('/api/account/appearance', { cookie });
    expect(appearance.body.frames).toEqual(expect.arrayContaining(frames));
    expect(appearance.body.covers).toEqual(expect.arrayContaining(covers));
    expect(appearance.body.nameStyles).toEqual(expect.arrayContaining(styles));
    for (let i = 0; i < frames.length; i++) {
      const body = { avatarFrameKey: frames[i], coverKey: covers[i % covers.length], nameStyleKey: styles[i % styles.length] };
      const equipped = await call('/api/account/profile', { method: 'PATCH', cookie, body });
      expect(equipped.status).toBe(200);
      expect(equipped.body.account).toMatchObject(body);
    }
    expect((await call('/api/account/album', { cookie })).body.coins).toBe(0);
  });

  it('marca como novo o que foi ganho depois da última visita, até a conta abrir o inventário', async () => {
    const { call, register, env } = api(database());
    const { cookie, userId } = await register('inventariante');
    await call('/api/account/album', { cookie });
    await env.DB.prepare('UPDATE user_album SET coins = 3000 WHERE user_id = ?').bind(userId).run();

    const bought = await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'gold' } });
    expect(bought.body.inventoryNewCount).toBe(1);
    const frame = await call('/api/account/album/buy-frame', { method: 'POST', cookie, body: { frameKey: 'brasa-eterna' } });
    // Appearance lives in the profile: it is not inventory news.
    expect(frame.body.inventoryNewCount).toBe(1);
    expect((await call('/api/account/appearance', { cookie })).body.frames).toContain('brasa-eterna');

    const inventory = await call('/api/account/inventory', { cookie });
    expect(inventory.body.items).toEqual({ 'pack:gold': 1 });
    expect(inventory.body.news).toEqual({ items: ['pack:gold'] });

    // Seen up to the moment the screen loaded; a later grant is new again.
    await call('/api/account/inventory/seen', { method: 'POST', cookie, body: { at: inventory.body.loadedAt } });
    expect((await call('/api/account/album', { cookie })).body.inventoryNewCount).toBe(0);
    await env.DB.prepare('UPDATE user_inventory SET quantity = quantity + 1, updated_at = ? WHERE user_id = ?').bind(inventory.body.loadedAt + 1, userId).run();
    expect((await loadInventoryNews(env.DB, userId)).items).toEqual(['pack:gold']);
  });

  it('um pacote aberto logo ao ganhar não fica como novidade', async () => {
    const db = database();
    const { call, register, env } = api(db);
    const { cookie, userId } = await register('apressado');
    await call('/api/account/album', { cookie });
    await env.DB.prepare('UPDATE user_album SET coins = 3000 WHERE user_id = ?').bind(userId).run();
    await call('/api/account/album/buy-pack', { method: 'POST', cookie, body: { tier: 'bronze' } });
    const opened = await call('/api/account/album/open', { method: 'POST', cookie, body: { item: 'pack:bronze' } });
    expect(opened.status).toBe(200);
    expect((await call('/api/account/album', { cookie })).body.inventoryNewCount).toBe(0);
    // D1 counts trigger writes in meta.changes, which the purchase and grant paths check: none on the inventory.
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'user_inventory'").all()).toEqual([]);
  });

  it('concede itens por referência uma única vez e ignora itens desconhecidos', async () => {
    const { call, register, env } = api(database());
    const { userId } = await register('premiado');
    await call('/api/account/album', { cookie: (await call('/api/auth/login', { method: 'POST', body: { username: 'premiado', password: 'senha-segura-123' } })).cookie });
    const grants = [{ key: 'pack:silver', quantity: 2 }, { key: 'envelope:gold', quantity: 1 }, { key: 'currency:inexistente', quantity: 5 }];
    for (let run = 0; run < 2; run++) await env.DB.batch(grantItemsOnceStatements(env.DB, userId, 'event:teste', grants, 1000 + run));
    const rows = (await env.DB.prepare('SELECT item_key, quantity FROM user_inventory WHERE user_id = ? ORDER BY item_key').bind(userId).all<{ item_key: string; quantity: number }>()).results;
    expect(rows).toEqual([{ item_key: 'envelope:gold', quantity: 1 }, { item_key: 'pack:silver', quantity: 2 }]);
    expect(grantItemsOnceStatements(env.DB, userId, 'event:vazio', [{ key: 'pack:gold', quantity: 0 }], 1)).toEqual([]);
  });

  it('exige conta', async () => {
    const { call } = api(database());
    expect((await call('/api/account/inventory')).status).toBe(401);
    expect((await call('/api/account/inventory/seen', { method: 'POST' })).status).toBe(401);
  });
});

describe('Banner 2 e o pool geral de 31 Únicas', () => {
  it('a Única em destaque do dia sai das 31, inclusive das que também saem nos pacotes', () => {
    const pool = new Set(UNIQUE_CARDS.map(card => card.id));
    const featured = new Set<string>();
    for (let day = 0; day < 90; day++) for (const id of banner2Offer(Date.UTC(2026, 10, 15 + day, 15)).cards.unique) featured.add(id);
    expect([...featured].every(id => pool.has(id))).toBe(true);
    // Em 90 dias a rotação passa por muito mais que as 19 de antes do pool único.
    expect(featured.size).toBeGreaterThan(19);
  });

  it('uma Única do Banner 2 vira figurinha comum: não grava posse exclusiva e conta na página', async () => {
    const db = database();
    const { call, register, env } = api(db);
    const { cookie, userId } = await register('colecionador');
    await call('/api/account/album', { cookie });
    await env.DB.prepare('UPDATE user_album SET coins = 5000, banner_2_pity = ? WHERE user_id = ?').bind(BANNER_2_PITY_LIMIT - 1, userId).run();

    const result = await buyBanner2Cards(env.DB, userId, 1, Date.UTC(2026, 10, 20, 15), seededRandom(5));
    expect('error' in result).toBe(false);
    if ('error' in result) return;
    const drawn = result.cards[0];
    expect(drawn.rarity).toBe('unique');
    expect(UNIQUE_CARDS.some(card => card.id === drawn.card.id)).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS n FROM user_stickers WHERE user_id = ? AND card_id = ?').get(userId, drawn.card.id)).toEqual({ n: 1 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM user_event_cards WHERE user_id = ? AND event_id LIKE 'banner-2-%'").get(userId)).toEqual({ n: 0 });
    expect(albumCatalog().stickers.get(drawn.card.id)?.pageId).not.toBeNull();
  });

  it('a migração limpa a posse exclusiva antiga do Banner 2 e mantém as figurinhas', () => {
    const db = database();
    db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('legacy', 'legacy@x', 0, 0, 0)`);
    const card = UNIQUE_CARDS[20].id;
    db.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, 1, 0, 1, 1)').run('legacy', card);
    db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, 1)').run('legacy', card, 'banner-2-2026-11-01');
    db.prepare('INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, 1)').run('legacy', STORE_UNIQUE_CARDS[0].id, 'banner-3-halloween-2026');
    db.exec(readFileSync(join(__dirname, '..', 'migrations', '0055_banner2_cards_join_album.sql'), 'utf8'));
    expect(db.prepare('SELECT card_id FROM user_event_cards WHERE user_id = ?').all('legacy')).toEqual([{ card_id: STORE_UNIQUE_CARDS[0].id }]);
    expect(db.prepare('SELECT copies FROM user_stickers WHERE user_id = ? AND card_id = ?').get('legacy', card)).toEqual({ copies: 1 });
  });
});
