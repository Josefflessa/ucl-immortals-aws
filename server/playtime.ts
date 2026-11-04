import type { D1Database } from '@cloudflare/workers-types';

export const PLAYTIME_HEARTBEAT_INTERVAL_MS = 20_000;
export const PLAYTIME_HEARTBEAT_MIN_INTERVAL_MS = 10_000;
export const PLAYTIME_HEARTBEAT_MAX_INTERVAL_MS = 30_000;
export const PLAYTIME_HEARTBEAT_STALE_MS = 75_000;

/** Credits a bounded interval between server-timestamped heartbeats and returns the total. */
export async function recordPlaytimeHeartbeat(db: D1Database, userId: string, now = Date.now(), active = true): Promise<number> {
  await db.prepare(`INSERT INTO user_playtime (user_id, total_seconds, heartbeat_at, updated_at)
    VALUES (?, 0, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      total_seconds = user_playtime.total_seconds + CASE
        WHEN ? = 1
          AND excluded.heartbeat_at > user_playtime.heartbeat_at
          AND excluded.heartbeat_at - user_playtime.heartbeat_at BETWEEN ? AND ?
          THEN MIN(?, CAST((excluded.heartbeat_at - user_playtime.heartbeat_at) / 1000 AS INTEGER))
        ELSE 0
      END,
      heartbeat_at = MAX(user_playtime.heartbeat_at, excluded.heartbeat_at),
      updated_at = MAX(user_playtime.updated_at, excluded.updated_at)`)
    .bind(userId, now, now, active ? 1 : 0, PLAYTIME_HEARTBEAT_MIN_INTERVAL_MS, PLAYTIME_HEARTBEAT_STALE_MS, PLAYTIME_HEARTBEAT_MAX_INTERVAL_MS)
    .run();

  const row = await db.prepare('SELECT total_seconds FROM user_playtime WHERE user_id = ?')
    .bind(userId)
    .first<{ total_seconds: number }>();
  return Math.max(0, Math.floor(Number(row?.total_seconds ?? 0)));
}
