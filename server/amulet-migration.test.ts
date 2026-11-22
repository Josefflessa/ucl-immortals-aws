import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;
const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
const CONVERSION = '0068_unify_progress_amulets.sql';

describe('migration 0068 — Progresso em Dobro', () => {
  it('converte estoque, aplicações e novidades sem perder cópias nem tocar históricos antigos', () => {
    const db = new DatabaseSync(':memory:');
    try {
      const files = readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort();
      for (const file of files) {
        if (file === CONVERSION) break;
        db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
      }

      const addAccount = (id: string, username: string, armed: string | null) => {
        db.prepare('INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES (?, ?, 1, 1, 1)')
          .run(id, `${username}@example.test`);
        db.prepare('INSERT INTO profiles (user_id, username, display_name, created_at, updated_at, armed_amulets) VALUES (?, ?, ?, 1, 1, ?)')
          .run(id, username, username, armed);
      };
      addAccount('one', 'one', '["cofre","gols"]');
      addAccount('two', 'two', '["vitorias","competicao"]');
      addAccount('three', 'three', null);
      addAccount('four', 'four', 'invalid-json');

      db.prepare('INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, ?, ?)').run('one', 'consumable:progresso', 1, 20);
      db.prepare('INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, ?, ?)').run('one', 'consumable:gols', 2, 5);
      db.prepare('INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, ?, ?)').run('one', 'consumable:vitorias', 3, 10);
      db.prepare('INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, ?, ?)').run('one', 'consumable:competicao', 4, 15);
      db.prepare('INSERT INTO user_inventory (user_id, item_key, quantity, updated_at) VALUES (?, ?, ?, ?)').run('two', 'consumable:competicao', 5, 7);
      db.prepare('INSERT INTO user_inventory_seen (user_id, seen_at, quantities) VALUES (?, 1, ?)')
        .run('one', JSON.stringify({ 'consumable:progresso': 1, 'consumable:gols': 2, 'consumable:vitorias': 3, 'consumable:competicao': 4, 'pack:gold': 6 }));
      db.prepare('INSERT INTO user_inventory_seen (user_id, seen_at, quantities) VALUES (?, 1, ?)')
        .run('two', JSON.stringify({ 'consumable:competicao': 5 }));
      db.prepare('INSERT INTO user_inventory_seen (user_id, seen_at, quantities) VALUES (?, 1, ?)').run('four', 'invalid-json');

      const oldReport = JSON.stringify({ amulets: { used: ['competicao'], goals: 1, wins: 1, competitions: 2 } });
      db.prepare(`INSERT INTO competition_history
        (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
        VALUES ('old', 'one', 'solo', 'gold', 'league_knockout', 'Legacy', 0, ?, 1)`)
        .run(oldReport);

      db.exec(readFileSync(join(MIGRATIONS_DIR, CONVERSION), 'utf8'));

      expect(db.prepare("SELECT quantity, updated_at FROM user_inventory WHERE user_id = 'one' AND item_key = 'consumable:progresso'").get())
        .toEqual({ quantity: 10, updated_at: 20 });
      expect(db.prepare("SELECT quantity FROM user_inventory WHERE user_id = 'two' AND item_key = 'consumable:progresso'").get())
        .toEqual({ quantity: 5 });
      expect(db.prepare("SELECT item_key FROM user_inventory WHERE item_key IN ('consumable:gols','consumable:vitorias','consumable:competicao')").all())
        .toEqual([]);
      expect(JSON.parse((db.prepare("SELECT armed_amulets FROM profiles WHERE user_id = 'one'").get() as { armed_amulets: string }).armed_amulets))
        .toEqual(['cofre', 'progresso']);
      expect(JSON.parse((db.prepare("SELECT armed_amulets FROM profiles WHERE user_id = 'two'").get() as { armed_amulets: string }).armed_amulets))
        .toEqual(['progresso', 'progresso']);
      expect((db.prepare("SELECT armed_amulets FROM profiles WHERE user_id = 'three'").get() as { armed_amulets: string | null }).armed_amulets)
        .toBeNull();
      expect((db.prepare("SELECT armed_amulets FROM profiles WHERE user_id = 'four'").get() as { armed_amulets: string }).armed_amulets)
        .toBe('invalid-json');
      expect(JSON.parse((db.prepare("SELECT quantities FROM user_inventory_seen WHERE user_id = 'one'").get() as { quantities: string }).quantities))
        .toEqual({ 'pack:gold': 6, 'consumable:progresso': 10 });
      expect(JSON.parse((db.prepare("SELECT quantities FROM user_inventory_seen WHERE user_id = 'two'").get() as { quantities: string }).quantities))
        .toEqual({ 'consumable:progresso': 5 });
      expect((db.prepare("SELECT quantities FROM user_inventory_seen WHERE user_id = 'four'").get() as { quantities: string }).quantities)
        .toBe('invalid-json');
      expect((db.prepare("SELECT report_json FROM competition_history WHERE id = 'old'").get() as { report_json: string }).report_json)
        .toBe(oldReport);
    } finally {
      db.close();
    }
  });
});
