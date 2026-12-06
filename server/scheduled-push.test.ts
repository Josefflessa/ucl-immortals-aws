import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { buildScheduledPushNotices, dispatchScheduledPushNotices } from './scheduled-push';
import type { GameEvent } from '../shared/game/events';
import { GALA_MAIN_EVENT } from '../shared/game/mainEvents';
import { PATCH_NOTE_PUSH_WINDOW_MS, type PatchNoteVersion } from '../shared/patchNotes';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;
type Param = string | number | null;
const toParam = (value: unknown): Param => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' || typeof value === 'string') return value;
  return String(value);
};

/** Os SELECTs que o envio fez, para conferir que a lista de inscritos só é lida quando há algo a enviar. */
const reads: string[] = [];

class FakeStatement {
  constructor(private readonly db: DatabaseSync, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params.map(toParam)); }
  async all<T>() { reads.push(this.sql); return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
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

  describe('novidades da versão', () => {
    const PUBLISHED = '2026-11-21T22:00:00-03:00';
    const at = Date.parse(PUBLISHED);
    const version = (patch: Partial<PatchNoteVersion> = {}): PatchNoteVersion => ({
      id: '2026-11-16-teste', data: '2026-11-16', titulo: 'Teste', commit: 'a definir', destaque: true, publicadaEm: PUBLISHED,
      itens: [{ tipo: 'novo', texto: 'Toda partida agora abre com um confronto entre os dois times.', imagem: '/x.webp' }], ...patch,
    });

    it('avisa uma versão com destaque e data de publicação, abrindo as Novidades', () => {
      expect(buildScheduledPushNotices(at + 1000, [], [], [version()])).toEqual([expect.objectContaining({
        dispatchKey: 'patch-notes:2026-11-16-teste',
        title: 'Novidades no UCL Immortals',
        body: 'Toda partida agora abre com um confronto entre os dois times.',
        url: '/?open=novidades',
      })]);
    });

    it('não avisa sem destaque, sem data, com data inválida, antes da hora ou depois da janela', () => {
      expect(buildScheduledPushNotices(at + 1000, [], [], [version({ destaque: false })])).toEqual([]);
      expect(buildScheduledPushNotices(at + 1000, [], [], [version({ publicadaEm: undefined })])).toEqual([]);
      expect(buildScheduledPushNotices(at + 1000, [], [], [version({ publicadaEm: 'ontem' })])).toEqual([]);
      expect(buildScheduledPushNotices(at - 1, [], [], [version()])).toEqual([]);
      expect(buildScheduledPushNotices(at + PATCH_NOTE_PUSH_WINDOW_MS, [], [], [version()])).toEqual([]);
      expect(buildScheduledPushNotices(at + PATCH_NOTE_PUSH_WINDOW_MS - 1, [], [], [version()])).toHaveLength(1);
    });

    it('encurta um texto longo e usa uma frase padrão quando não há itens', () => {
      const long = 'a'.repeat(200);
      const [notice] = buildScheduledPushNotices(at + 1000, [], [], [version({ itens: [{ tipo: 'novo', texto: long, imagem: '/x.webp' }] })]);
      expect(notice.body.length).toBeLessThanOrEqual(110);
      expect(notice.body.endsWith('...')).toBe(true);
      expect(buildScheduledPushNotices(at + 1000, [], [], [version({ itens: [] })])[0].body).toBe('Veja o que mudou no jogo.');
    });

    it('manda uma única vez e depois do primeiro envio não lê mais os inscritos', async () => {
      const db = new DatabaseSync(':memory:');
      db.exec(`CREATE TABLE push_subscriptions (user_id TEXT NOT NULL);
        CREATE TABLE push_dispatches (dispatch_key TEXT PRIMARY KEY NOT NULL, dispatched_at INTEGER NOT NULL);
        INSERT INTO push_subscriptions (user_id) VALUES ('u1'), ('u2');`);
      const env = { DB: new FakeD1(db) as unknown as D1Database, VAPID_SUBJECT: 'mailto:test@example.com', VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private' };
      const deliver = vi.fn(async () => undefined);
      reads.length = 0;

      await dispatchScheduledPushNotices(env, at + 60_000, deliver, [], [], [version()]);
      expect(deliver).toHaveBeenCalledTimes(2);
      expect(reads.filter(sql => sql.includes('push_subscriptions'))).toHaveLength(1);

      // O cron segue passando por dias: não reenvia e nem lê a lista de inscritos de novo.
      for (let tick = 1; tick <= 5; tick += 1) await dispatchScheduledPushNotices(env, at + 60_000 + tick * 15 * 60_000, deliver, [], [], [version()]);
      expect(deliver).toHaveBeenCalledTimes(2);
      expect(reads.filter(sql => sql.includes('push_subscriptions'))).toHaveLength(1);
      expect(db.prepare('SELECT dispatch_key FROM push_dispatches').all()).toEqual([{ dispatch_key: 'patch-notes:2026-11-16-teste' }]);
      db.close();
    });
  });
});
