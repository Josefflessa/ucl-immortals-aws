import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createTestDatabase } from '../db/pglite-test-db';
import type { PgD1Database } from '../db/pg-d1';
import { createHost, type Host } from './host';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Servidor Node real (HTTP + WebSocket) com o GameRoom da Cloudflare rodando sobre os shims, banco PostgreSQL em memória. */
let db: PgD1Database;
let host: Host;
let port: number;
const sockets: WebSocket[] = [];

interface Frame { type: string; event?: string; payload?: any; socketId?: string }

class Client {
  frames: Frame[] = [];
  constructor(readonly ws: WebSocket) {
    ws.on('message', data => this.frames.push(JSON.parse(data.toString())));
  }
  send(event: string, payload: unknown) { this.ws.send(JSON.stringify({ type: 'event', event, payload })); }
  async waitFor(predicate: (frame: Frame) => boolean, timeoutMs = 8000): Promise<Frame> {
    const start = Date.now();
    for (;;) {
      const found = this.frames.find(predicate);
      if (found) return found;
      if (Date.now() - start > timeoutMs) throw new Error(`timeout; frames: ${JSON.stringify(this.frames.map(f => f.event ?? f.type))}`);
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  }
}

async function connect(roomCode: string, targetPort = port): Promise<Client> {
  const ws = new WebSocket(`ws://127.0.0.1:${targetPort}/api/realtime?room=${roomCode}`);
  sockets.push(ws);
  const client = new Client(ws);
  await new Promise<void>((resolve, reject) => { ws.once('open', () => resolve()); ws.once('error', reject); });
  await client.waitFor(frame => frame.type === 'system' && frame.event === 'connected');
  return client;
}

const post = (path: string, targetPort = port) => fetch(`http://127.0.0.1:${targetPort}${path}`, { method: 'POST' });

describe('servidor Node (EC2) com salas em memória e checkpoint no banco', () => {
  beforeAll(async () => {
    ({ db } = await createTestDatabase());
    await db.driver.query(readFileSync(join(import.meta.dirname, '..', '..', 'aws', 'runtime.pg.sql'), 'utf8'), []);
    host = await createHost({ db, storage: 'pg' });
    port = await host.listen(0, '127.0.0.1');
  }, 60000);
  afterAll(async () => {
    sockets.forEach(socket => socket.terminate());
    await host.close();
  });

  it('responde /healthz consultando o banco', async () => {
    const response = await fetch(`http://127.0.0.1:${port}/healthz`);
    expect(await response.json()).toMatchObject({ ok: true });
  });

  it('cria sala, outro jogador entra e os dois recebem as atualizações', async () => {
    const reserved = await (await post('/api/realtime/room-code')).json() as { roomCode: string; reservationToken: string };
    expect(reserved.roomCode).toMatch(/^[A-Z]{4}$/);

    const host1 = await connect(reserved.roomCode);
    host1.send('create_room', {
      creatorName: 'Ana', clientId: 'client-ana', roomCode: reserved.roomCode, reservationToken: reserved.reservationToken,
    });
    const created = await host1.waitFor(frame => frame.event === 'room_created');
    expect(created.payload.roomCode ?? reserved.roomCode).toBe(reserved.roomCode);

    const guest = await connect(reserved.roomCode);
    guest.send('join_room', { roomCode: reserved.roomCode, playerName: 'Bia', clientId: 'client-bia' });
    await guest.waitFor(frame => frame.event === 'joined_room');
    // Quem já estava na sala é avisado da entrada.
    await host1.waitFor(frame => JSON.stringify(frame.payload ?? '').includes('Bia'));

    // O checkpoint da sala foi gravado no PostgreSQL.
    await new Promise(resolve => setTimeout(resolve, 300));
    const stored = await db.driver.query('SELECT key FROM do_storage WHERE object_id = $1', [reserved.roomCode]);
    expect(stored.rows.length).toBeGreaterThan(0);
    // A reserva do código foi confirmada: o mesmo código não pode ser reservado de novo.
    const confirmed = await db.driver.query("SELECT 1 FROM do_storage WHERE object_id = 'room-directory'", []);
    expect(confirmed.rows.length).toBeGreaterThan(0);
  });

  it('conta: cria, entra com senha, cookie de sessão funciona e rejeita senha errada', async () => {
    process.env.ALLOW_INSECURE_COOKIES = '1';
    const call = (path: string, body?: unknown, cookie?: string) => fetch(`http://127.0.0.1:${port}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const created = await call('/api/auth/register', { username: 'jose.teste', displayName: 'José', password: 'SenhaForte123!' });
    expect(created.status).toBe(201);
    expect((await call('/api/auth/register', { username: 'jose.teste', password: 'SenhaForte123!' })).status).toBe(409);
    expect((await call('/api/auth/login', { username: 'jose.teste', password: 'errada-errada' })).status).toBe(401);
    const login = await call('/api/auth/login', { username: 'jose.teste', password: 'SenhaForte123!' });
    expect(login.status).toBe(200);
    const setCookie = login.headers.getSetCookie()[0];
    expect(setCookie).not.toContain('Secure');
    const me = await call('/api/auth/me', undefined, setCookie.split(';')[0]);
    expect(me.status).toBe(200);
    expect(JSON.stringify(await me.json())).toContain('jose.teste');
    delete process.env.ALLOW_INSECURE_COOKIES;
  });

  it('ping de coração é respondido sem passar pela fila da sala', async () => {
    const reserved = await (await post('/api/realtime/room-code')).json() as { roomCode: string };
    const client = await connect(reserved.roomCode);
    client.send('client_ping', { sentAt: 123 });
    const pong = await client.waitFor(frame => frame.event === 'client_pong');
    expect(pong.payload.sentAt).toBe(123);
  });

  it('sala sobrevive a um reinício do Node: estado volta do banco', async () => {
    const reserved = await (await post('/api/realtime/room-code')).json() as { roomCode: string; reservationToken: string };
    const first = await connect(reserved.roomCode);
    first.send('create_room', { creatorName: 'Caio', clientId: 'client-caio', roomCode: reserved.roomCode, reservationToken: reserved.reservationToken });
    await first.waitFor(frame => frame.event === 'room_created');
    await new Promise(resolve => setTimeout(resolve, 300));

    // Simula uma queda sem encerramento limpo: guarda o que estava no banco antes do host fechar
    // (o fechamento limpo apagaria a sala vazia) e restaura depois, como se o processo tivesse sido morto.
    const before = await db.driver.query('SELECT object_id, key, value, updated_at FROM do_storage', []);
    const alarms = await db.driver.query('SELECT object_id, at FROM do_alarms', []);
    sockets.forEach(socket => socket.terminate());
    await host.close();
    await db.driver.query('DELETE FROM do_storage', []);
    await db.driver.query('DELETE FROM do_alarms', []);
    for (const row of before.rows) {
      await db.driver.query('INSERT INTO do_storage (object_id, key, value, updated_at) VALUES ($1, $2, $3, $4)', [row.object_id, row.key, row.value, row.updated_at]);
    }
    for (const row of alarms.rows) await db.driver.query('INSERT INTO do_alarms (object_id, at) VALUES ($1, $2)', [row.object_id, row.at]);
    host = await createHost({ db, storage: 'pg' });
    port = await host.listen(0, '127.0.0.1');

    const again = await connect(reserved.roomCode);
    again.send('join_room', { roomCode: reserved.roomCode, playerName: 'Dani', clientId: 'client-dani' });
    const joined = await again.waitFor(frame => frame.event === 'joined_room' || frame.event === 'error_message');
    expect(joined.event, JSON.stringify(joined.payload)).toBe('joined_room');
  });

  it('o cron de 15 minutos roda sem erro', async () => {
    await expect(host.runScheduled()).resolves.toBeUndefined();
  });
});
