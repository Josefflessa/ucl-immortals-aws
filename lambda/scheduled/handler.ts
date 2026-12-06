import type { D1Database } from '@cloudflare/workers-types';
import { runScheduledTasks } from '../../server/scheduled.js';
import { lambdaDatabase } from '../pg.js';

/** Cron de 15 minutos (EventBridge): limpezas no banco e avisos de push dos eventos. VAPID_* só se houver push. */
export async function run(db: D1Database, now = Date.now()): Promise<{ ok: true }> {
  await runScheduledTasks({
    DB: db,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
    VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
  }, now);
  return { ok: true };
}

export const handler = () => run(lambdaDatabase());
