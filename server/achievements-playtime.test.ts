import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS_VERSION } from '../shared/game/achievements.js';
import { syncPlaytimeAchievement } from './achievements.js';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;

class SqliteD1 {
  readonly queries: string[] = [];
  constructor(readonly db: DatabaseSync) {}
  prepare(sql: string) {
    this.queries.push(sql);
    const params: unknown[] = [];
    const statement = {
      bind: (...values: unknown[]) => { params.push(...values); return statement; },
      first: async <T,>() => (this.db.prepare(sql).get(...params) as T | undefined) ?? null,
      run: async () => ({ meta: { changes: Number(this.db.prepare(sql).run(...params).changes) } }),
      all: async <T,>() => ({ results: this.db.prepare(sql).all(...params) as T[] }),
    };
    return statement;
  }
}

describe('playtime achievement sync', () => {
  it('updates only the hours achievement without loading competition history', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE profile_stats (user_id TEXT PRIMARY KEY, achievements_version INTEGER);
      CREATE TABLE user_achievements (
        user_id TEXT NOT NULL, achievement_id TEXT NOT NULL, level INTEGER NOT NULL,
        progress INTEGER NOT NULL, detail TEXT, unlocked_at INTEGER, updated_at INTEGER,
        PRIMARY KEY (user_id, achievement_id)
      );
      INSERT INTO profile_stats (user_id, achievements_version) VALUES ('u1', ${ACHIEVEMENTS_VERSION});`);
    const d1 = new SqliteD1(db);

    expect(await syncPlaytimeAchievement(d1 as unknown as D1Database, 'u1', 36_000, 123)).toEqual([
      { id: 'hours_on_the_pitch', level: 1 },
    ]);
    expect(db.prepare(`SELECT level, progress, unlocked_at FROM user_achievements WHERE user_id = 'u1'`)
      .get()).toEqual({ level: 1, progress: 10, unlocked_at: 123 });
    expect(await syncPlaytimeAchievement(d1 as unknown as D1Database, 'u1', 39_600, 456)).toEqual([]);
    expect(db.prepare(`SELECT level, progress, unlocked_at FROM user_achievements WHERE user_id = 'u1'`)
      .get()).toEqual({ level: 1, progress: 11, unlocked_at: 123 });
    expect(d1.queries.some(sql => sql.includes('competition_history'))).toBe(false);
    db.close();
  });
});
