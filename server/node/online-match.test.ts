import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTestDatabase } from '../db/pglite-test-db';
import type { PgD1Database } from '../db/pg-d1';
import { createHost, type Host } from './host';
// @ts-expect-error módulo .mjs sem tipos
import { playOnlineMatch } from '../../aws/scripts/online-driver.mjs';

/** Uma competição online completa (2 humanos com conta + bots) do lobby ao relatório, no servidor Node com PostgreSQL. */
let db: PgD1Database;
let host: Host;
let base: string;

async function login(username: string): Promise<string> {
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  expect((await post('/api/auth/register', { username, password: 'SenhaForte123!' })).status).toBe(201);
  const response = await post('/api/auth/login', { username, password: 'SenhaForte123!' });
  expect(response.status).toBe(200);
  return response.headers.getSetCookie()[0].split(';')[0];
}

describe('competição online completa', () => {
  beforeAll(async () => {
    process.env.ALLOW_INSECURE_COOKIES = '1';
    ({ db } = await createTestDatabase());
    await db.driver.query(readFileSync(join(import.meta.dirname, '..', '..', 'aws', 'runtime.pg.sql'), 'utf8'), []);
    host = await createHost({ db, storage: 'pg' });
    base = `http://127.0.0.1:${await host.listen(0, '127.0.0.1')}`;
  }, 60000);
  afterAll(async () => {
    delete process.env.ALLOW_INSECURE_COOKIES;
    await host.close();
  });

  it('chega ao relatório final e grava a competição na conta dos dois jogadores', async () => {
    let peak = 0;
    const sampler = setInterval(() => { peak = Math.max(peak, process.memoryUsage().heapUsed); }, 500);
    const cookies = [await login('ana.teste'), await login('bia.teste')];
    const result = await playOnlineMatch({ base, cookies, timeoutMs: Number(process.env.DRIVER_TIMEOUT_MS ?? 280000), log: (line: string) => console.log('[driver]', line) });
    console.log('[driver] resultado', JSON.stringify(result));
    clearInterval(sampler);
    console.log('[driver] pico de heap (MB)', Math.round(peak / 1048576));
    expect(result.phase).toBe('report');
    await new Promise(resolve => setTimeout(resolve, 1500));
    const saved = await db.driver.query(
      "SELECT h.mode, h.user_id, p.username FROM competition_history h JOIN profiles p ON p.user_id = h.user_id ORDER BY p.username", []);
    expect(saved.rows.map(row => `${row.username}:${row.mode}`)).toEqual(['ana.teste:online', 'bia.teste:online']);
    const achievements = await db.driver.query('SELECT count(*) AS n FROM user_achievements', []);
    expect(Number(achievements.rows[0].n)).toBeGreaterThan(0);
  }, 300000);
});
