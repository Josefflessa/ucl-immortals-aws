import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

describe('remoção de cartas sem retrato', () => {
  it('remove cópias e cancela apenas trocas ativas afetadas', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`
      CREATE TABLE user_stickers (user_id TEXT, card_id TEXT, copies INTEGER, spare INTEGER);
      CREATE TABLE album_friend_trades (id TEXT, status TEXT, requester_ready INTEGER, addressee_ready INTEGER, ready_at INTEGER, revision INTEGER, updated_at INTEGER);
      CREATE TABLE album_friend_trade_items (trade_id TEXT, card_id TEXT);
      INSERT INTO user_stickers VALUES ('a', 'brasileirao_78081551', 2, 3), ('b', 'brasileirao_14242680', 1, 0),
        ('a', 'brasileirao_2000044526', 1, 0), ('b', 'brasileirao_76038736', 1, 0), ('a', 'outra', 2, 1);
      INSERT INTO album_friend_trades VALUES ('a', 'pending', 1, 1, 123, 2, 0), ('b', 'processing', 1, 1, 123, 3, 0),
        ('c', 'accepted', 1, 1, 123, 4, 0), ('d', 'pending', 1, 1, 123, 5, 0);
      INSERT INTO album_friend_trade_items VALUES ('a', 'brasileirao_78081551'), ('b', 'brasileirao_14242680'),
        ('c', 'brasileirao_2000044526'), ('d', 'outra');
    `);
    db.exec(readFileSync(join(__dirname, '../migrations/0060_remove_portraitless_cards.sql'), 'utf8'));
    expect(db.prepare('SELECT card_id, copies, spare FROM user_stickers').all()).toEqual([{ card_id: 'outra', copies: 2, spare: 1 }]);
    expect(db.prepare('SELECT id, status, requester_ready, addressee_ready, ready_at, revision FROM album_friend_trades ORDER BY id').all()).toEqual([
      { id: 'a', status: 'cancelled', requester_ready: 0, addressee_ready: 0, ready_at: null, revision: 3 },
      { id: 'b', status: 'cancelled', requester_ready: 0, addressee_ready: 0, ready_at: null, revision: 4 },
      { id: 'c', status: 'accepted', requester_ready: 1, addressee_ready: 1, ready_at: 123, revision: 4 },
      { id: 'd', status: 'pending', requester_ready: 1, addressee_ready: 1, ready_at: 123, revision: 5 },
    ]);
    db.close();
  });
});
