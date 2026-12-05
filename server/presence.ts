/// <reference types="@cloudflare/workers-types" />

export type PresenceStatus = 'available' | 'busy' | 'away';

export interface PresenceSummary {
  isOnline: boolean;
  hasAvailable: boolean;
  hasBusy: boolean;
}

export interface PresenceEnv {
  DB: D1Database;
  ROOM_DIRECTORY?: DurableObjectNamespace;
}

interface PresenceSession {
  status: PresenceStatus;
  revision: number;
  updatedAt: number;
}

const EMPTY_PRESENCE: PresenceSummary = { isOnline: false, hasAvailable: false, hasBusy: false };

/** In-memory volatile presence store hosted inside the singleton RoomDirectory DO (zero D1 rows). */
export class MemoryPresenceStore {
  private readonly byUser = new Map<string, Map<string, PresenceSession>>();

  update(userId: string, presenceId: string, status: PresenceStatus, revision: number, now: number, ttlMs: number): boolean {
    let sessions = this.byUser.get(userId);
    if (!sessions) {
      sessions = new Map();
      this.byUser.set(userId, sessions);
    }
    const cutoff = now - ttlMs;
    sessions.forEach((entry, id) => {
      if (entry.updatedAt <= cutoff) sessions!.delete(id);
    });
    const current = sessions.get(presenceId);
    if (current && revision <= current.revision) return false;
    sessions.set(presenceId, { status, revision, updatedAt: now });
    return true;
  }

  clear(userId: string): void {
    this.byUser.delete(userId);
  }

  query(userIds: string[], now: number, ttlMs: number): Record<string, PresenceSummary> {
    const cutoff = now - ttlMs;
    const result: Record<string, PresenceSummary> = {};
    for (const userId of userIds) {
      const sessions = this.byUser.get(userId);
      if (!sessions) continue;
      let isOnline = false;
      let hasAvailable = false;
      let hasBusy = false;
      sessions.forEach((entry, id) => {
        if (entry.updatedAt <= cutoff) {
          sessions.delete(id);
          return;
        }
        if (entry.status === 'available') {
          isOnline = true;
          hasAvailable = true;
        } else if (entry.status === 'busy') {
          isOnline = true;
          hasBusy = true;
        }
      });
      if (sessions.size === 0) this.byUser.delete(userId);
      if (isOnline) result[userId] = { isOnline, hasAvailable, hasBusy };
    }
    return result;
  }
}

function directoryStub(env: PresenceEnv): DurableObjectStub | null {
  if (!env.ROOM_DIRECTORY) return null;
  return env.ROOM_DIRECTORY.get(env.ROOM_DIRECTORY.idFromName('room-directory'));
}

export async function writePresence(
  env: PresenceEnv,
  userId: string,
  presenceId: string,
  status: PresenceStatus,
  revision: number,
  now: number,
  ttlMs: number,
): Promise<boolean> {
  const stub = directoryStub(env);
  if (stub) {
    const res = await stub.fetch('https://room-directory/presence/update', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId, presenceId, status, revision, now, ttlMs }),
    });
    if (!res.ok) return false;
    const payload = await res.json() as { changed?: boolean };
    return Boolean(payload.changed);
  }

  // Fallback for D1-only unit tests without Durable Object bindings.
  if (revision === 1 || revision % 360 === 0) {
    await env.DB.prepare('DELETE FROM account_presence WHERE user_id = ? AND updated_at <= ?')
      .bind(userId, now - 24 * 60 * 60 * 1000).run();
  }
  const updated = await env.DB.prepare(`INSERT INTO account_presence (user_id, presence_id, status, revision, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, presence_id) DO UPDATE SET
      status = excluded.status, revision = excluded.revision, updated_at = excluded.updated_at
    WHERE excluded.revision > account_presence.revision`)
    .bind(userId, presenceId, status, revision, now).run();
  return Boolean(updated.meta.changes);
}

export async function clearPresence(env: PresenceEnv, userId: string): Promise<void> {
  const stub = directoryStub(env);
  if (stub) {
    await stub.fetch('https://room-directory/presence/clear', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    return;
  }
  await env.DB.prepare('DELETE FROM account_presence WHERE user_id = ?').bind(userId).run();
}

export async function readPresence(
  env: PresenceEnv,
  userIds: string[],
  now: number,
  ttlMs: number,
): Promise<Map<string, PresenceSummary>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, PresenceSummary>();
  if (uniqueIds.length === 0) return map;

  const stub = directoryStub(env);
  if (stub) {
    const res = await stub.fetch('https://room-directory/presence/query', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userIds: uniqueIds, now, ttlMs }),
    });
    if (res.ok) {
      const payload = await res.json() as Record<string, PresenceSummary>;
      for (const id of uniqueIds) {
        map.set(id, payload[id] ?? EMPTY_PRESENCE);
      }
    }
    return map;
  }

  // Fallback for D1-only unit tests without Durable Object bindings.
  const placeholders = uniqueIds.map(() => '?').join(', ');
  const rows = await env.DB.prepare(`SELECT user_id,
      MAX(CASE WHEN status IN ('available', 'busy') THEN 1 ELSE 0 END) AS is_online,
      MAX(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS has_available,
      MAX(CASE WHEN status = 'busy' THEN 1 ELSE 0 END) AS has_busy
    FROM account_presence
    WHERE user_id IN (${placeholders}) AND updated_at > ?
    GROUP BY user_id`)
    .bind(...uniqueIds, now - ttlMs)
    .all<{ user_id: string; is_online: number; has_available: number; has_busy: number }>();
  for (const row of rows.results) {
    map.set(row.user_id, {
      isOnline: Boolean(row.is_online),
      hasAvailable: Boolean(row.has_available),
      hasBusy: Boolean(row.has_busy),
    });
  }
  return map;
}
