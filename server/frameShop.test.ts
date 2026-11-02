import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AVATAR_FRAME_BY_KEY, AVATAR_FRAMES, isAvatarFrameKey } from '../shared/game/events';
import { buyAvatarFrame } from './album';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

describe('novas molduras da loja', () => {
  it('valida as artes e compra cada moldura uma única vez', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE user_album (user_id TEXT PRIMARY KEY, coins INTEGER, updated_at INTEGER);
      CREATE TABLE user_frames (user_id TEXT, frame_key TEXT, event_id TEXT, unlocked_at INTEGER, PRIMARY KEY (user_id, frame_key));
      INSERT INTO user_album VALUES ('player', 1500, 0);`);
    const d1 = {
      prepare(sql: string) {
        return { bind(...params: (string | number)[]) {
          return {
            first: async <T>() => (db.prepare(sql).get(...params) as T | undefined) ?? null,
            run: () => ({ meta: { changes: Number(db.prepare(sql).run(...params).changes) } }),
          };
        } };
      },
      async batch(statements: { run: () => { meta: { changes: number } } }[]) {
        db.exec('BEGIN');
        try { const result = statements.map(statement => statement.run()); db.exec('COMMIT'); return result; }
        catch (error) { db.exec('ROLLBACK'); throw error; }
      },
    } as unknown as D1Database;

    expect(AVATAR_FRAME_BY_KEY.size).toBe(AVATAR_FRAMES.length);
    for (const key of ['louros-da-gloria', 'safira-deco', 'horizonte-ambar', 'perola-das-mares', 'cristal-de-inverno']) {
      const frame = AVATAR_FRAME_BY_KEY.get(key);
      expect(isAvatarFrameKey(key)).toBe(true);
      expect(frame?.shopPrice).toBe(300);
      expect(existsSync(resolve(process.cwd(), 'client/public', frame!.image.slice(1)))).toBe(true);
      expect(await buyAvatarFrame(d1, 'player', key, 100)).toEqual({ frameKey: key, price: 300 });
      expect(await buyAvatarFrame(d1, 'player', key, 101)).toEqual({ error: 'already_owned' });
    }
    expect(await buyAvatarFrame(d1, 'player', 'jardim-de-jade', 101)).toEqual({ error: 'not_for_sale' });
    expect(db.prepare('SELECT coins FROM user_album WHERE user_id = ?').get('player')).toMatchObject({ coins: 0 });
    expect(db.prepare('SELECT COUNT(*) AS total FROM user_frames WHERE user_id = ?').get('player')).toMatchObject({ total: 5 });
    db.close();
  });
});
