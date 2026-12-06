import type { D1Database } from '@cloudflare/workers-types';
import { dispatchScheduledPushNotices } from './scheduled-push.js';
import type { PushEnvironment } from './push.js';

/** Tarefas de manutenção que rodam a cada 15 minutos: limpezas no banco e avisos de push de eventos. */
export async function runScheduledTasks(env: PushEnvironment & { DB: D1Database }, now = Date.now()): Promise<void> {
  const cleanup = env.DB.batch([
    env.DB.prepare('DELETE FROM friend_messages WHERE expires_at <= ?').bind(now),
    env.DB.prepare(`UPDATE album_friend_trades SET status = 'expired', updated_at = ?
      WHERE status = 'pending' AND expires_at <= ?`).bind(now, now),
    env.DB.prepare('DELETE FROM auth_rate_limits WHERE window_started_at <= ? AND blocked_until <= ?')
      .bind(now - 24 * 60 * 60 * 1000, now),
  ]).then(() => undefined);
  const results = await Promise.allSettled([cleanup, dispatchScheduledPushNotices(env, now)]);
  const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
  if (failed) throw failed.reason;
}
