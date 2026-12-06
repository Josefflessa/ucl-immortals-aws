import { describe, expect, it } from 'vitest';
import { MemoryPresenceStore, clearPresence, readPresence, writePresence, type PresenceEnv } from './presence';

function fakeDirectoryNamespace(store: MemoryPresenceStore): DurableObjectNamespace {
  const stub = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.pathname === '/presence/update') {
        const changed = store.update(body.userId, body.presenceId, body.status, body.revision, body.now, body.ttlMs);
        return Response.json({ changed });
      }
      if (url.pathname === '/presence/clear') {
        store.clear(body.userId);
        return new Response(null, { status: 204 });
      }
      if (url.pathname === '/presence/query') {
        return Response.json(store.query(body.userIds, body.now, body.ttlMs));
      }
      return new Response('Not found', { status: 404 });
    },
  };
  return {
    idFromName: () => ({} as DurableObjectId),
    get: () => stub as unknown as DurableObjectStub,
  } as unknown as DurableObjectNamespace;
}

describe('presença em memória no Durable Object', () => {
  it('escreve, lê e limpa presença sem tocar no D1 e respeita revisão e TTL', async () => {
    const store = new MemoryPresenceStore();
    const throwingDb = {
      prepare() { throw new Error('D1 não deve ser chamado quando ROOM_DIRECTORY existe'); },
    } as unknown as D1Database;
    const env: PresenceEnv = { DB: throwingDb, ROOM_DIRECTORY: fakeDirectoryNamespace(store) };
    const ttl = 240_000;
    const t0 = 1_000_000;

    expect(await writePresence(env, 'u1', 'tab-1', 'available', 1, t0, ttl)).toBe(true);
    expect(await writePresence(env, 'u1', 'tab-1', 'busy', 1, t0 + 1_000, ttl)).toBe(false);
    expect(await writePresence(env, 'u1', 'tab-2', 'busy', 1, t0 + 2_000, ttl)).toBe(true);

    const active = await readPresence(env, ['u1', 'u2'], t0 + 5_000, ttl);
    expect(active.get('u1')).toEqual({ isOnline: true, hasAvailable: true, hasBusy: true });
    expect(active.get('u2')).toEqual({ isOnline: false, hasAvailable: false, hasBusy: false });

    const expired = await readPresence(env, ['u1'], t0 + ttl + 10_000, ttl);
    expect(expired.get('u1')).toEqual({ isOnline: false, hasAvailable: false, hasBusy: false });

    expect(await writePresence(env, 'u1', 'tab-1', 'available', 2, t0 + ttl + 20_000, ttl)).toBe(true);
    await clearPresence(env, 'u1');
    const afterClear = await readPresence(env, ['u1'], t0 + ttl + 21_000, ttl);
    expect(afterClear.get('u1')).toEqual({ isOnline: false, hasAvailable: false, hasBusy: false });
  });
});
