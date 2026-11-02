import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { buyNameStyle } from './album';
import { isNameStyleKey, NAME_STYLES } from '../shared/game/nameStyles';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE user_album (user_id TEXT PRIMARY KEY, coins INTEGER, updated_at INTEGER);
    CREATE TABLE user_name_styles (user_id TEXT, style_key TEXT, event_id TEXT, unlocked_at INTEGER,
      PRIMARY KEY (user_id, style_key));
    INSERT INTO user_album VALUES ('player', 400, 0);`);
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
  };
  return { db, d1: d1 as unknown as D1Database };
}

describe('fontes de nome da loja', () => {
  it('registra chaves únicas, compra as novas fontes e impede cobranças repetidas', async () => {
    const keys = ['assinatura', 'vibrante'];
    expect(new Set(NAME_STYLES.map(style => style.key)).size).toBe(NAME_STYLES.length);
    const { db, d1 } = database();
    for (const key of keys) {
      expect(isNameStyleKey(key)).toBe(true);
      expect(await buyNameStyle(d1, 'player', key, 100)).toEqual({ styleKey: key, price: 200 });
    }
    expect(await buyNameStyle(d1, 'player', 'assinatura', 101)).toEqual({ error: 'already_owned' });
    expect(await buyNameStyle(d1, 'player', 'lendario', 101)).toEqual({ error: 'not_for_sale' });
    for (const key of ['capitao', 'majestade', 'velocidade', 'muralha']) {
      expect(isNameStyleKey(key)).toBe(false);
      expect(await buyNameStyle(d1, 'player', key, 101)).toEqual({ error: 'not_for_sale' });
    }
    expect(db.prepare('SELECT coins FROM user_album WHERE user_id = ?').get('player')).toMatchObject({ coins: 0 });
    expect(db.prepare('SELECT COUNT(*) AS total FROM user_name_styles WHERE user_id = ?').get('player')).toMatchObject({ total: 2 });
    db.close();
  });
});
