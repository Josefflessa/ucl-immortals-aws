import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { buildScheduledPushNotices, dispatchScheduledPushNotices } from './scheduled-push';
import type { GameEvent } from '../shared/game/events';
import { GALA_MAIN_EVENT } from '../shared/game/mainEvents';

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
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() {
    const result = this.db.prepare(this.sql).run(...this.params);
    return { meta: { changes: Number(result.changes) } };
  }
}

class FakeD1 {
  constructor(readonly db: DatabaseSync) {}
  prepare(sql: string) { return new FakeStatement(this.db, sql); }
}

const event = (startsAt: number, endsAt: number): GameEvent => ({
  id: 'event-test',
  name: 'Evento de teste',
  description: 'Teste de janela.',
  startsAt,
  endsAt,
  objectives: [],
});

describe('notificações push programadas', () => {
  it('avisa evento apenas enquanto o início ainda está dentro da janela recente', () => {
    const now = Date.parse('2026-11-04T12:00:00Z');
    expect(buildScheduledPushNotices(now, [event(now - 5 * 60_000, now + 60 * 60_000)]))
      .toContainEqual(expect.objectContaining({ dispatchKey: 'event-start:event-test', url: '/?open=events' }));
    expect(buildScheduledPushNotices(now, [event(now + 1, now + 60 * 60_000)])).toEqual([]);
    expect(buildScheduledPushNotices(now, [event(now - 31 * 60_000, now + 60 * 60_000)])).toEqual([]);
    expect(buildScheduledPushNotices(now, [event(now - 5 * 60_000, now - 1)])).toEqual([]);
  });

  it('avisa o início do evento principal dentro da janela do cron', () => {
    expect(buildScheduledPushNotices(GALA_MAIN_EVENT.startsAt, [], [GALA_MAIN_EVENT])).toContainEqual(expect.objectContaining({
      dispatchKey: `main-event-start:${GALA_MAIN_EVENT.id}`,
      title: 'Novo evento principal disponível',
      url: '/?open=events',
    }));
    expect(buildScheduledPushNotices(GALA_MAIN_EVENT.startsAt + 31 * 60_000, [], [GALA_MAIN_EVENT])).toEqual([]);
  });

  it('avisa o início semanal no fuso de São Paulo e identifica a semana pela sexta-feira local', () => {
    const fridayMidnight = Date.parse('2026-11-06T03:00:00Z');
    expect(buildScheduledPushNotices(fridayMidnight, [])).toContainEqual(expect.objectContaining({
      dispatchKey: 'weekend-bonus:2026-11-06',
      title: 'Bônus de fim de semana começou',
    }));
    expect(buildScheduledPushNotices(fridayMidnight + 15 * 60_000, [])).toContainEqual(expect.objectContaining({
      dispatchKey: 'weekend-bonus:2026-11-06',
    }));
    expect(buildScheduledPushNotices(fridayMidnight + 31 * 60_000, [])).toEqual([]);
    expect(buildScheduledPushNotices(fridayMidnight - 15 * 60_000, [])).toEqual([]);
  });

  it('entrega a cada assinante uma vez mesmo se o cron repetir a execução', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE push_subscriptions (user_id TEXT NOT NULL);
      CREATE TABLE push_dispatches (dispatch_key TEXT PRIMARY KEY NOT NULL, dispatched_at INTEGER NOT NULL);
      INSERT INTO push_subscriptions (user_id) VALUES ('u1'), ('u2'), ('u1');`);
    const env = {
      DB: new FakeD1(db) as unknown as D1Database,
      VAPID_SUBJECT: 'mailto:test@example.com',
      VAPID_PUBLIC_KEY: 'public',
      VAPID_PRIVATE_KEY: 'private',
    };
    const deliver = vi.fn(async () => undefined);
    const fridayMidnight = Date.parse('2026-11-06T03:00:00Z');

    await dispatchScheduledPushNotices(env, fridayMidnight, deliver, []);
    await dispatchScheduledPushNotices(env, fridayMidnight + 15 * 60_000, deliver, []);

    expect(deliver).toHaveBeenCalledTimes(2);
    expect(deliver).toHaveBeenCalledWith(env, 'u1', expect.objectContaining({ title: 'Bônus de fim de semana começou' }));
    expect(deliver).toHaveBeenCalledWith(env, 'u2', expect.objectContaining({ title: 'Bônus de fim de semana começou' }));
    expect(db.prepare('SELECT dispatch_key FROM push_dispatches').all()).toEqual([
      { dispatch_key: 'weekend-bonus:2026-11-06' },
    ]);
    db.close();
  });
});
