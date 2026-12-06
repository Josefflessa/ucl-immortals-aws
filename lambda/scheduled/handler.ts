import type { D1Database } from '@cloudflare/workers-types';
import { S3Client } from '@aws-sdk/client-s3';
import { S3BackupStore } from '../../server/aws/s3-backup.js';
import { runDailyBackup, type BackupStore } from '../../server/backup.js';
import { runScheduledTasks } from '../../server/scheduled.js';
import { lambdaDatabase } from '../pg.js';

export interface ScheduledResult { ok: true; backup?: 'created' | 'exists' }

/**
 * Cron de 15 minutos (EventBridge): limpezas no banco, avisos de push dos eventos (VAPID_* só se houver push)
 * e a foto diária no S3. Uma etapa que falha não impede a outra; o erro sobe no fim para o EventBridge repetir.
 */
export async function run(db: D1Database, now = Date.now(), store?: BackupStore): Promise<ScheduledResult> {
  const [tasks, backup] = await Promise.allSettled([
    runScheduledTasks({
      DB: db,
      VAPID_SUBJECT: process.env.VAPID_SUBJECT,
      VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    }, now),
    store ? runDailyBackup(db, store, now) : Promise.resolve(undefined),
  ]);
  if (tasks.status === 'rejected') throw tasks.reason;
  if (backup.status === 'rejected') throw backup.reason;
  return { ok: true, ...(backup.value ? { backup: backup.value } : {}) };
}

let store: S3BackupStore | undefined;
export const handler = () => {
  const bucket = process.env.BACKUP_BUCKET;
  if (bucket) store ??= new S3BackupStore(new S3Client({}), bucket);
  return run(lambdaDatabase(), Date.now(), store);
};
