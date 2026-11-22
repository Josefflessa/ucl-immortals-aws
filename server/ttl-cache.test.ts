import { describe, expect, it } from 'vitest';
import { ttlMemo, ttlMemoResponse } from './ttl-cache';

describe('ttlMemo', () => {
  it('lê uma vez por janela, por banco e por chave, e de novo depois dela', async () => {
    const db = {};
    let reads = 0;
    const load = async () => ++reads;
    expect(await ttlMemo(db, 'a', 1000, load, 0)).toBe(1);
    expect(await ttlMemo(db, 'a', 1000, load, 999)).toBe(1);
    expect(await ttlMemo(db, 'b', 1000, load, 999)).toBe(2);
    expect(await ttlMemo({}, 'a', 1000, load, 999)).toBe(3);
    expect(await ttlMemo(db, 'a', 1000, load, 1000)).toBe(4);
  });

  it('não guarda leitura que falhou', async () => {
    const db = {};
    await expect(ttlMemo(db, 'a', 1000, () => Promise.reject(new Error('d1')), 0)).rejects.toThrow('d1');
    expect(await ttlMemo(db, 'a', 1000, async () => 'ok', 1)).toBe('ok');
  });
});

describe('ttlMemoResponse', () => {
  it('devolve cópias da mesma resposta e não guarda erro 5xx', async () => {
    const db = {};
    let produced = 0;
    const produce = async () => new Response(JSON.stringify({ n: ++produced }), { status: 200, headers: { 'content-type': 'application/json' } });
    const first = await ttlMemoResponse(db, 'k', 1000, produce);
    const second = await ttlMemoResponse(db, 'k', 1000, produce);
    expect(await first.json()).toEqual({ n: 1 });
    expect(await second.json()).toEqual({ n: 1 });
    expect(second.headers.get('content-type')).toBe('application/json');

    let failures = 0;
    const fail = async () => new Response('erro', { status: ++failures === 1 ? 500 : 200 });
    expect((await ttlMemoResponse(db, 'e', 1000, fail)).status).toBe(500);
    expect((await ttlMemoResponse(db, 'e', 1000, fail)).status).toBe(200);
  });
});
