import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { handleAccountRequest } from './account-api';
import { albumCatalog } from '../shared/game/album';
import { TRADE_COUNTDOWN_MS, TRADE_MAX_CARDS_PER_SIDE, TRADE_TTL_MS } from '../shared/game/social';

// ── A minimal D1 over node:sqlite (as in album.test.ts); batch = transaction with rollback ──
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
function database(until?: string) {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) {
    if (until && file > until) break;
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
    await call('/api/auth/register', { method: 'POST', body: { username, password: 'senha-segura-123' } });
    const session = await call('/api/auth/login', { method: 'POST', body: { username, password: 'senha-segura-123' } });
    const row = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(username) as { user_id: string };
    return { cookie: session.cookie, userId: row.user_id, username };
  };
  return { call, register };
}

type Player = Awaited<ReturnType<ReturnType<typeof api>['register']>>;
const CARDS = [...albumCatalog().stickers.keys()].slice(0, 20);

function setup() {
  const db = database();
  const { call, register } = api(db);
  let counter = 0;
  const befriend = (a: Player, b: Player, status = 'accepted') => {
    const id = `fr_test_${counter += 1}`;
    db.prepare('INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)')
      .run(id, a.userId, b.userId, status);
    return id;
  };
  const giveCard = (user: Player, card: string, copies: number, spare: number) => {
    db.prepare('INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)')
      .run(user.userId, card, copies, spare)
  };
  const stickers = (user: Player) => Object.fromEntries((db.prepare('SELECT card_id, copies, spare FROM user_stickers WHERE user_id = ?').all(user.userId) as any[])
    .map(row => [row.card_id, { copies: row.copies, spare: row.spare }]));
  const post = (user: Player, path: string, body?: unknown) => call(path, { method: 'POST', cookie: user.cookie, body: body ?? {} });
  const get = (user: Player, path: string) => call(path, { cookie: user.cookie });
  const put = (user: Player, path: string, body: unknown) => call(path, { method: 'PUT', cookie: user.cookie, body });
  const patch = (user: Player, path: string, body: unknown) => call(path, { method: 'PATCH', cookie: user.cookie, body });
  return { db, call, register, befriend, giveCard, stickers, post, get, put, patch };
}

const item = (cardId: string, quantity = 1) => ({ cardId, quantity });

async function twoFriends() {
  const ctx = setup();
  const ana = await ctx.register('ana_social');
  const beto = await ctx.register('beto_social');
  const friendship = ctx.befriend(ana, beto);
  return { ...ctx, ana, beto, friendship };
}

const online = (t: ReturnType<typeof setup>, user: Player, status = 'available') =>
  t.post(user, '/api/account/presence', { presenceId: `presenca-${user.username}-0001`.padEnd(20, 'x'), status, revision: 1 });

/** Friends with both online and an open table opened by Ana. */
async function openTable() {
  const t = await twoFriends();
  await online(t, t.ana);
  await online(t, t.beto);
  const base = `/api/account/friends/${t.friendship}/trades`;
  const opened = await t.post(t.ana, base);
  const id = opened.body.trade.id as string;
  const url = (action: string) => `${base}/${id}/${action}`;
  const offer = async (user: Player, items: unknown[], revision: number) => t.put(user, url('offer'), { items, revision });
  const ready = async (user: Player, value: boolean, revision: number) => t.post(user, url('ready'), { ready: value, revision });
  const current = async () => (await t.get(t.ana, base)).body.trades[0];
  const rewind = (ms: number) => t.db.prepare('UPDATE album_friend_trades SET ready_at = ready_at - ? WHERE id = ?').run(ms, id);
  return { ...t, base, id, url, offer, ready, current, rewind, opened };
}

describe('social hub — live trades', () => {
  it('opens an empty table, reopens the same one, needs the friend available and lets only the invited join', async () => {
    const t = await twoFriends();
    const base = `/api/account/friends/${t.friendship}/trades`;
    // The friend has no presence: no table can be created.
    const refused = await t.post(t.ana, base);
    expect(refused.status).toBe(409);
    expect(refused.body.error).toBe('friend_unavailable');
    await online(t, t.beto, 'busy');
    expect((await t.post(t.ana, base)).body.error).toBe('friend_unavailable');
    // Presence rows are keyed by presence id: clear the busy one.
    t.db.prepare('DELETE FROM account_presence').run();
    await online(t, t.beto, 'available');

    const created = await t.post(t.ana, base, { give: [item(CARDS[0])] });
    expect(created.status).toBe(201);
    expect(created.body.trade).toMatchObject({
      status: 'pending', revision: 1, requester_items: [], addressee_items: [], addressee_joined: false,
      ready_at: null, requester_ready: false, addressee_ready: false, requester_id: t.ana.userId,
    });
    const id = created.body.trade.id;

    // Reopening (by either friend, even with the friend now unavailable) returns the same live table.
    t.db.prepare('DELETE FROM account_presence').run();
    const again = await t.post(t.ana, base);
    expect(again.status).toBe(200);
    expect(again.body.trade.id).toBe(id);
    expect((await t.post(t.beto, base)).body.trade.id).toBe(id);

    // Invitation shows up for the invited friend only, until they join.
    const overview = (await t.get(t.beto, '/api/account/trades')).body.trades;
    expect(overview[0]).toMatchObject({ id, invited: true, friend: { username: 'ana_social' } });
    expect((await t.get(t.ana, '/api/account/trades')).body.trades[0].invited).toBe(false);
    expect((await t.get(t.beto, '/api/account/friends')).body.friends[0]).toMatchObject({ has_live_trade: true, trade_needs_attention: true });
    expect((await t.get(t.ana, '/api/account/friends')).body.friends[0]).toMatchObject({ has_live_trade: true, trade_needs_attention: false });

    expect((await t.post(t.ana, `${base}/${id}/join`)).status).toBe(403);
    const joined = await t.post(t.beto, `${base}/${id}/join`);
    expect(joined.body.trade.addressee_joined).toBe(true);
    expect((await t.post(t.beto, `${base}/${id}/join`)).body.trade.addressee_joined).toBe(true);
    expect((await t.get(t.beto, '/api/account/trades')).body.trades[0].invited).toBe(false);
    expect((await t.get(t.beto, '/api/account/friends')).body.friends[0].trade_needs_attention).toBe(false);
  });

  it('a locked card cannot be offered, and a lock set after the offer stops the trade without moving cards', async () => {
    const T = await openTable();
    const [a, b, c] = CARDS;
    T.giveCard(T.ana, a, 1, 2); T.giveCard(T.ana, b, 1, 1);
    T.giveCard(T.beto, c, 1, 1);
    await T.post(T.beto, T.url('join'));
    T.db.prepare('UPDATE user_stickers SET locked = 1 WHERE user_id = ? AND card_id = ?').run(T.ana.userId, a);

    const refused = await T.offer(T.ana, [item(a)], 1);
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(T.stickers(T.ana)[a]).toEqual({ copies: 1, spare: 2 });

    // Offered while free, locked before the trade runs: the debit breaks the CHECK and the batch rolls back.
    T.db.prepare('UPDATE user_stickers SET locked = 0 WHERE user_id = ? AND card_id = ?').run(T.ana.userId, a);
    let revision = (await T.offer(T.ana, [item(a)], 1)).body.trade.revision;
    revision = (await T.offer(T.beto, [item(c)], revision)).body.trade.revision;
    const r1 = await T.ready(T.ana, true, revision);
    const r2 = await T.ready(T.beto, true, r1.body.trade.revision);
    T.db.prepare('UPDATE user_stickers SET locked = 1 WHERE user_id = ? AND card_id = ?').run(T.ana.userId, a);
    T.rewind(TRADE_COUNTDOWN_MS + 1);
    const done = await T.post(T.ana, T.url('complete'), { revision: r2.body.trade.revision });
    expect(done.body.ok).not.toBe(true);
    expect(T.stickers(T.ana)[a]).toEqual({ copies: 1, spare: 2 });
    expect(T.stickers(T.beto)[c]).toEqual({ copies: 1, spare: 1 });
  });

  it('confirming moves nothing until complete; complete waits out the countdown and runs exactly once', async () => {
    const T = await openTable();
    const [a, b, c, d] = CARDS;
    T.giveCard(T.ana, a, 3, 2); T.giveCard(T.ana, b, 1, 1);
    T.giveCard(T.beto, c, 2, 1); T.giveCard(T.beto, d, 5, 4);
    await T.post(T.beto, T.url('join'));

    let revision = 1;
    revision = (await T.offer(T.ana, [item(a, 2), item(b)], revision)).body.trade.revision;
    const seen = await T.offer(T.beto, [item(c), item(d, 3)], revision);
    expect(seen.body.trade).toMatchObject({ revision: 3, last_edited_by: T.beto.userId });
    revision = seen.body.trade.revision;

    const r1 = await T.ready(T.ana, true, revision);
    expect(r1.body.trade).toMatchObject({ requester_ready: true, addressee_ready: false, ready_at: null, status: 'pending' });
    const r2 = await T.ready(T.beto, true, r1.body.trade.revision);
    expect(r2.status).toBe(200);
    expect(r2.body.ok).toBeUndefined();
    expect(r2.body.trade).toMatchObject({ requester_ready: true, addressee_ready: true, status: 'pending' });
    expect(r2.body.trade.ready_at).toBeGreaterThan(0);
    // Nothing executed.
    expect(T.stickers(T.ana)[a]).toEqual({ copies: 3, spare: 2 });
    expect(T.stickers(T.beto)[c]).toEqual({ copies: 2, spare: 1 });
    const rev = r2.body.trade.revision;

    // A stale revision and the running countdown block the completion.
    const stale = await T.post(T.ana, T.url('complete'), { revision: rev - 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toBe('trade_changed');
    const early = await T.post(T.ana, T.url('complete'), { revision: rev });
    expect(early.status).toBe(409);
    expect(early.body.error).toBe('countdown_not_finished');
    expect(T.stickers(T.ana)[a]).toEqual({ copies: 3, spare: 2 });

    T.rewind(TRADE_COUNTDOWN_MS + 1);
    const done = await T.post(T.ana, T.url('complete'), { revision: rev });
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ ok: true, status: 'accepted' });
    expect(done.body.trade.status).toBe('accepted');
    expect(Array.isArray(done.body.pageRewards)).toBe(true);
    const snapshotAna = T.stickers(T.ana);
    const snapshotBeto = T.stickers(T.beto);
    expect(snapshotAna).toMatchObject({
      [a]: { copies: 3, spare: 0 }, [b]: { copies: 1, spare: 0 },
      // New cards enter with one applied copy, the rest spare.
      [c]: { copies: 1, spare: 0 }, [d]: { copies: 1, spare: 2 },
    });
    expect(snapshotBeto).toMatchObject({
      [c]: { copies: 2, spare: 0 }, [d]: { copies: 5, spare: 1 },
      [a]: { copies: 1, spare: 1 }, [b]: { copies: 1, spare: 0 },
    });

    // The other client calls complete as well (even with the old revision): same result, nothing duplicated.
    const second = await T.post(T.beto, T.url('complete'), { revision: rev });
    expect(second.status).toBe(200);
    expect(second.body).toMatchObject({ ok: true, status: 'accepted', pageRewards: [] });
    expect(T.stickers(T.ana)).toEqual(snapshotAna);
    expect(T.stickers(T.beto)).toEqual(snapshotBeto);

    const history = (await T.get(T.beto, `${T.base}?history=1`)).body.trades;
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ id: T.id, status: 'accepted' });
    expect((await T.get(T.ana, '/api/account/trades')).body.trades).toEqual([]);
    // A new table can be opened afterwards.
    expect((await T.post(T.ana, T.base)).status).toBe(201);
  });

  it('an edit during the countdown clears readiness; cancelling during it ends the trade', async () => {
    const T = await openTable();
    const [a, b, c] = CARDS;
    T.giveCard(T.ana, a, 2, 1); T.giveCard(T.ana, b, 2, 1); T.giveCard(T.beto, c, 2, 1);
    let revision = (await T.offer(T.ana, [item(a)], 1)).body.trade.revision;
    revision = (await T.offer(T.beto, [item(c)], revision)).body.trade.revision;
    revision = (await T.ready(T.ana, true, revision)).body.trade.revision;
    const both = await T.ready(T.beto, true, revision);
    expect(both.body.trade.ready_at).not.toBeNull();
    revision = both.body.trade.revision;
    T.rewind(TRADE_COUNTDOWN_MS + 1);

    // Ana adds a card in the last second: readiness and countdown are gone.
    const edited = await T.offer(T.ana, [item(a), item(b)], revision);
    expect(edited.body.trade).toMatchObject({ requester_ready: false, addressee_ready: false, ready_at: null, revision: revision + 1 });
    const old = await T.post(T.beto, T.url('complete'), { revision });
    expect(old.status).toBe(409);
    expect(old.body.error).toBe('trade_changed');
    const notReady = await T.post(T.beto, T.url('complete'), { revision: revision + 1 });
    expect(notReady.body.error).toBe('trade_changed');
    expect((await T.offer(T.ana, [item(a)], revision)).body.error).toBe('trade_changed');

    // Unconfirming also stops the countdown.
    revision += 1;
    revision = (await T.ready(T.ana, true, revision)).body.trade.revision;
    const full = await T.ready(T.beto, true, revision);
    expect(full.body.trade.ready_at).not.toBeNull();
    const undone = await T.ready(T.beto, false, full.body.trade.revision);
    expect(undone.body.trade).toMatchObject({ addressee_ready: false, ready_at: null });
    const again = await T.ready(T.beto, true, undone.body.trade.revision);
    expect(again.body.trade.ready_at).not.toBeNull();

    // Cancelling during the countdown cancels the trade and nothing moves.
    const cancelled = await T.post(T.ana, T.url('cancel'));
    expect(cancelled.body).toMatchObject({ ok: true, status: 'cancelled' });
    T.rewind(TRADE_COUNTDOWN_MS + 1);
    const late = await T.post(T.beto, T.url('complete'), { revision: again.body.trade.revision });
    expect(late.status).toBe(404);
    expect(T.stickers(T.beto)[c]).toEqual({ copies: 2, spare: 1 });
    expect(T.stickers(T.ana)[a]).toEqual({ copies: 2, spare: 1 });
  });

  it('enforces card, quantity and emptiness limits', async () => {
    const T = await openTable();
    for (const card of CARDS.slice(0, TRADE_MAX_CARDS_PER_SIDE + 1)) T.giveCard(T.ana, card, 2, 1);
    T.giveCard(T.beto, CARDS[15], 1, 1);

    const tooMany = await T.offer(T.ana, CARDS.slice(0, TRADE_MAX_CARDS_PER_SIDE + 1).map(card => item(card)), 1);
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error).toBe('too_many_cards');
    const noSpare = await T.offer(T.ana, [item(CARDS[0], 2)], 1);
    expect(noSpare.status).toBe(409);
    expect(noSpare.body.error).toBe('no_spare_copy');
    expect((await T.offer(T.ana, [item('nao_existe')], 1)).body.error).toBe('invalid_card');
    expect((await T.offer(T.ana, [item(CARDS[0], 0)], 1)).body.error).toBe('invalid_quantity');
    expect((await T.offer(T.ana, [item(CARDS[0]), item(CARDS[0])], 1)).body.error).toBe('invalid_trade');
    // The maximum is accepted.
    const max = await T.offer(T.ana, CARDS.slice(0, TRADE_MAX_CARDS_PER_SIDE).map(card => item(card)), 1);
    expect(max.status).toBe(200);
    expect(max.body.trade.requester_items).toHaveLength(TRADE_MAX_CARDS_PER_SIDE);

    // Nobody confirms with an empty side of their own; the other can wait confirmed.
    let revision = max.body.trade.revision;
    const empty = await T.ready(T.beto, true, revision);
    expect(empty.status).toBe(409);
    expect(empty.body.error).toBe('empty_offer');
    const waiting = await T.ready(T.ana, true, revision);
    expect(waiting.body.trade).toMatchObject({ requester_ready: true, ready_at: null });
    revision = waiting.body.trade.revision;
    // Un-confirming is always allowed, and clearing a side works.
    expect((await T.ready(T.beto, false, revision)).status).toBe(200);
    const cleared = await T.offer(T.ana, [], revision + 1);
    expect(cleared.body.trade.requester_items).toEqual([]);
  });

  it('is atomic: a side losing the spare before completion changes nothing and reopens the negotiation', async () => {
    const T = await openTable();
    const [a, b, c] = CARDS;
    T.giveCard(T.ana, a, 2, 1); T.giveCard(T.ana, b, 2, 1); T.giveCard(T.beto, c, 2, 1);
    let revision = (await T.offer(T.ana, [item(a), item(b)], 1)).body.trade.revision;
    revision = (await T.offer(T.beto, [item(c)], revision)).body.trade.revision;
    revision = (await T.ready(T.ana, true, revision)).body.trade.revision;
    revision = (await T.ready(T.beto, true, revision)).body.trade.revision;
    T.rewind(TRADE_COUNTDOWN_MS + 1);
    // Ana sells the spare of one card during the countdown.
    T.db.prepare('UPDATE user_stickers SET spare = 0 WHERE user_id = ? AND card_id = ?').run(T.ana.userId, b);

    const failed = await T.post(T.beto, T.url('complete'), { revision });
    expect(failed.status).toBe(409);
    expect(failed.body.error).toBe('no_spare_copy');
    expect(T.stickers(T.ana)).toEqual({ [a]: { copies: 2, spare: 1 }, [b]: { copies: 2, spare: 0 } });
    expect(T.stickers(T.beto)).toEqual({ [c]: { copies: 2, spare: 1 } });
    expect(await T.current()).toMatchObject({ status: 'pending', requester_ready: false, addressee_ready: false, ready_at: null });
  });

  it('every change renews the 15 minute window, stale tables expire lazily', async () => {
    const T = await openTable();
    T.giveCard(T.ana, CARDS[0], 2, 1); T.giveCard(T.beto, CARDS[1], 2, 1);
    const soon = () => T.db.prepare('UPDATE album_friend_trades SET expires_at = ? WHERE id = ?').run(Date.now() + 1000, T.id);
    const expiresAt = () => (T.db.prepare('SELECT expires_at FROM album_friend_trades WHERE id = ?').get(T.id) as any).expires_at as number;

    soon();
    const edited = await T.offer(T.ana, [item(CARDS[0])], 1);
    expect(expiresAt()).toBeGreaterThan(Date.now() + TRADE_TTL_MS - 5000);
    soon();
    const beto = await T.offer(T.beto, [item(CARDS[1])], edited.body.trade.revision);
    soon();
    const confirmed = await T.ready(T.ana, true, beto.body.trade.revision);
    expect(expiresAt()).toBeGreaterThan(Date.now() + TRADE_TTL_MS - 5000);
    expect(confirmed.body.trade.expires_at).toBe(expiresAt());

    T.db.prepare('UPDATE album_friend_trades SET expires_at = 1 WHERE id = ?').run(T.id);
    expect((await T.get(T.ana, T.base)).body.trades).toEqual([]);
    expect((await T.get(T.ana, `${T.base}?history=1`)).body.trades[0]).toMatchObject({ id: T.id, status: 'expired' });
    expect((await T.post(T.ana, T.url('complete'), { revision: 9 })).status).toBe(404);
    expect((await T.post(T.ana, T.base)).status).toBe(201);
  });

  it('migration 0044 rebuilds the trades table over existing data', () => {
    const db = database('0043_social_hub.sql');
    db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0), ('u2', 'u2@x', 0, 0, 0)`);
    db.exec(`INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) VALUES ('f1', 'u1', 'u2', 'accepted', 0, 0)`);
    db.exec(`INSERT INTO album_friend_trades (id, friendship_id, requester_id, addressee_id, requester_card_id, requester_quantity, addressee_card_id, addressee_quantity, status, requester_ready, created_at, updated_at, expires_at, revision, last_edited_by)
      VALUES ('t1', 'f1', 'u1', 'u2', 'x', 2, 'y', 1, 'pending', 1, 0, 0, 99, 4, 'u2'),
             ('t2', 'f1', 'u1', 'u2', 'z', 1, NULL, NULL, 'declined', 0, 0, 0, 99, 1, NULL)`);
    db.exec(`INSERT INTO album_friend_trade_items (trade_id, side, card_id, quantity) VALUES ('t1', 'requester', 'x', 2), ('t1', 'addressee', 'y', 1), ('t2', 'requester', 'z', 1)`);
    db.exec(readFileSync(join(MIGRATIONS_DIR, '0044_social_live_trade.sql'), 'utf8'));

    expect(db.prepare('SELECT id, status, requester_ready, revision, last_edited_by, ready_at, addressee_joined, expires_at FROM album_friend_trades ORDER BY id').all()).toEqual([
      { id: 't1', status: 'pending', requester_ready: 1, revision: 4, last_edited_by: 'u2', ready_at: null, addressee_joined: 1, expires_at: 99 },
      { id: 't2', status: 'declined', requester_ready: 0, revision: 1, last_edited_by: null, ready_at: null, addressee_joined: 1, expires_at: 99 },
    ]);
    expect(db.prepare('SELECT trade_id, side, card_id, quantity FROM album_friend_trade_items ORDER BY trade_id, side').all()).toEqual([
      { trade_id: 't1', side: 'addressee', card_id: 'y', quantity: 1 },
      { trade_id: 't1', side: 'requester', card_id: 'x', quantity: 2 },
      { trade_id: 't2', side: 'requester', card_id: 'z', quantity: 1 },
    ]);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name IN ('account_social_settings', 'album_friend_trade_items_backup', 'album_friend_trades_new')").all()).toEqual([]);
    // The rebuilt schema accepts an empty session, keeps one live trade per friendship and cascades items.
    expect(() => db.exec(`INSERT INTO album_friend_trades (id, friendship_id, requester_id, addressee_id, status, created_at, updated_at, expires_at)
      VALUES ('t3', 'f1', 'u1', 'u2', 'pending', 0, 0, 99)`)).toThrow();
    db.exec(`DELETE FROM album_friend_trades WHERE id = 't1'`);
    expect(db.prepare("SELECT COUNT(*) AS n FROM album_friend_trade_items WHERE trade_id = 't1'").get()).toEqual({ n: 0 });
    db.exec(`INSERT INTO album_friend_trades (id, friendship_id, requester_id, addressee_id, status, created_at, updated_at, expires_at)
      VALUES ('t3', 'f1', 'u1', 'u2', 'pending', 0, 0, 99)`);
    db.exec(`DELETE FROM friendships WHERE id = 'f1'`);
    expect(db.prepare('SELECT COUNT(*) AS n FROM album_friend_trades').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM album_friend_trade_items').get()).toEqual({ n: 0 });
  });
});

describe('social hub — friends', () => {
  it('throttles last-seen writes while refreshing presence normally', async () => {
    const t = await twoFriends();
    const lastSeenAt = Date.now() - 1000;
    t.db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(lastSeenAt, t.ana.userId);
    const presenceId = 'presence-throttle-0001';

    await t.post(t.ana, '/api/account/presence', { presenceId, status: 'available', revision: 1 });
    await t.post(t.ana, '/api/account/presence', { presenceId, status: 'available', revision: 2 });
    expect(t.db.prepare('SELECT last_seen_at FROM users WHERE id = ?').get(t.ana.userId)).toEqual({ last_seen_at: lastSeenAt });
    expect(t.db.prepare('SELECT revision FROM account_presence WHERE user_id = ? AND presence_id = ?').get(t.ana.userId, presenceId)).toEqual({ revision: 2 });

    t.db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(Date.now() - 300_001, t.ana.userId);
    await t.post(t.ana, '/api/account/presence', { presenceId, status: 'available', revision: 3 });
    expect(Number((t.db.prepare('SELECT last_seen_at FROM users WHERE id = ?').get(t.ana.userId) as any).last_seen_at)).toBeGreaterThan(Date.now() - 300_001);
  });

  it('blocks: hides the row from the blocked, refuses requests, keeps the block, cancels trades, wipes chat, unblocks to strangers', async () => {
    const t = await twoFriends();
    const trade = { id: 'tr_blocked' };
    t.db.prepare("INSERT INTO album_friend_trades (id, friendship_id, requester_id, addressee_id, status, created_at, updated_at, expires_at) VALUES (?, ?, ?, ?, 'pending', 1, 1, ?)")
      .run(trade.id, t.friendship, t.ana.userId, t.beto.userId, Date.now() + 100000);
    await t.post(t.beto, `/api/account/friends/${t.friendship}/messages`, { body: 'oi' });
    await t.patch(t.ana, `/api/account/friends/${t.friendship}`, { action: 'favorite' });
    t.db.prepare('INSERT INTO profile_likes (user_id, liker_id, created_at) VALUES (?, ?, 1), (?, ?, 1)').run(t.ana.userId, t.beto.userId, t.beto.userId, t.ana.userId);

    expect((await t.patch(t.beto, `/api/account/friends/${t.friendship}`, { action: 'block' })).status).toBe(200);
    const blockedRow = t.db.prepare('SELECT status, blocked_by FROM friendships WHERE id = ?').get(t.friendship) as any;
    expect(blockedRow).toEqual({ status: 'blocked', blocked_by: t.beto.userId });
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM friend_messages').get()).toEqual({ n: 0 });
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM friend_favorites').get()).toEqual({ n: 0 });
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM profile_likes').get()).toEqual({ n: 0 });
    expect(t.db.prepare('SELECT status FROM album_friend_trades WHERE id = ?').get(trade.id)).toEqual({ status: 'cancelled' });

    // Ana (blocked) sees nothing and cannot act on the row; asking again looks like an unknown user.
    expect((await t.get(t.ana, '/api/account/friends')).body.friends).toEqual([]);
    expect((await t.patch(t.ana, `/api/account/friends/${t.friendship}`, { action: 'accept' })).status).toBe(404);
    const request = await t.post(t.ana, '/api/account/friends', { username: 'beto_social' });
    expect(request.status).toBe(404);
    expect(request.body.error).toBe('user_not_found');
    expect((await t.get(t.ana, `/api/account/friends/${t.friendship}/trades`)).status).toBe(404);

    // Beto sees the blocked row and is never overwritten into a pending request.
    const friends = (await t.get(t.beto, '/api/account/friends')).body.friends;
    expect(friends).toHaveLength(1);
    expect(friends[0]).toMatchObject({ status: 'blocked', blocked_by: t.beto.userId, is_favorite: false, last_message: null, has_live_trade: false });
    const mine = await t.post(t.beto, '/api/account/friends', { username: 'ana_social' });
    expect(mine.status).toBe(409);
    expect(mine.body.error).toBe('user_blocked');
    expect((await t.patch(t.beto, `/api/account/friends/${t.friendship}`, { action: 'accept' })).status).toBe(400);
    expect(t.db.prepare('SELECT status FROM friendships WHERE id = ?').get(t.friendship)).toEqual({ status: 'blocked' });

    // Only the blocker unblocks; afterwards they are strangers and can ask again.
    expect((await t.patch(t.ana, `/api/account/friends/${t.friendship}`, { action: 'unblock' })).status).toBe(404);
    expect((await t.patch(t.beto, `/api/account/friends/${t.friendship}`, { action: 'unblock' })).status).toBe(200);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM friendships').get()).toEqual({ n: 0 });
    expect((await t.post(t.ana, '/api/account/friends', { username: 'beto_social' })).status).toBe(200);
  });

  it('treats legacy blocked rows (no blocked_by) as blocked by the requester', async () => {
    const t = setup();
    const ana = await t.register('ana_legado');
    const beto = await t.register('beto_legado');
    t.befriend(ana, beto, 'blocked');
    expect((await t.get(ana, '/api/account/friends')).body.friends[0]).toMatchObject({ status: 'blocked', blocked_by: ana.userId });
    expect((await t.get(beto, '/api/account/friends')).body.friends).toEqual([]);
    expect((await t.post(beto, '/api/account/friends', { username: 'ana_legado' })).status).toBe(404);
  });

  it('favorites accepted friends only, per viewer', async () => {
    const t = await twoFriends();
    const fav = await t.patch(t.ana, `/api/account/friends/${t.friendship}`, { action: 'favorite' });
    expect(fav.status).toBe(200);
    await t.patch(t.ana, `/api/account/friends/${t.friendship}`, { action: 'favorite' });
    expect((await t.get(t.ana, '/api/account/friends')).body.friends[0].is_favorite).toBe(true);
    expect((await t.get(t.beto, '/api/account/friends')).body.friends[0].is_favorite).toBe(false);
    await t.patch(t.ana, `/api/account/friends/${t.friendship}`, { action: 'unfavorite' });
    expect((await t.get(t.ana, '/api/account/friends')).body.friends[0].is_favorite).toBe(false);

    const carol = await t.register('carol_social');
    const pending = t.befriend(carol, t.ana, 'pending');
    expect((await t.patch(t.ana, `/api/account/friends/${pending}`, { action: 'favorite' })).status).toBe(400);
  });

  it('reports the last message of accepted friends', async () => {
    const t = await twoFriends();
    await t.post(t.ana, `/api/account/friends/${t.friendship}/messages`, { body: 'primeira' });
    await t.post(t.beto, `/api/account/friends/${t.friendship}/messages`, { body: 'segunda' });
    const row = (await t.get(t.ana, '/api/account/friends')).body.friends[0];
    expect(row.last_message).toMatchObject({ body: 'segunda', sender_id: t.beto.userId });
    expect(row.unread_message_count).toBe(1);
  });

});
