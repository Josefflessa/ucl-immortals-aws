import type { D1Database } from '@cloudflare/workers-types';

/** Foto diária do jogo: só totais, sem dado de jogador. */
export interface DailySnapshot {
  date: string;
  generatedAt: number;
  users: number;
  competitions: Record<string, number>;
  titles: number;
  wins: number;
  goals: number;
}

/** Onde as fotos ficam guardadas (S3 pelo SDK na AWS). */
export interface BackupStore {
  exists(key: string): Promise<boolean>;
  put(key: string, body: string): Promise<void>;
  /** A foto mais recente, ou null se ainda não houver nenhuma. */
  latest(): Promise<{ key: string; body: string } | null>;
}

export const backupKey = (date: string) => `backups/${date}.json`;

/** Custo: 3 leituras agregadas (users, competition_history por modo, profile_stats). Roda uma vez por dia. */
export async function buildSnapshot(db: D1Database, now: number): Promise<DailySnapshot> {
  const [users, modes, totals] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS n FROM users').first<{ n: number }>(),
    db.prepare('SELECT mode, COUNT(*) AS n FROM competition_history GROUP BY mode').all<{ mode: string; n: number }>(),
    db.prepare('SELECT COALESCE(SUM(titles), 0) AS titles, COALESCE(SUM(wins), 0) AS wins, COALESCE(SUM(goals), 0) AS goals FROM profile_stats')
      .first<{ titles: number; wins: number; goals: number }>(),
  ]);
  return {
    date: new Date(now).toISOString().slice(0, 10),
    generatedAt: now,
    users: Number(users?.n ?? 0),
    competitions: Object.fromEntries(modes.results.map(row => [row.mode, Number(row.n)])),
    titles: Number(totals?.titles ?? 0),
    wins: Number(totals?.wins ?? 0),
    goals: Number(totals?.goals ?? 0),
  };
}

/** Grava a foto do dia (UTC) se ainda não existir. Chamado a cada 15 minutos, mas só o primeiro do dia grava. */
export async function runDailyBackup(db: D1Database, store: BackupStore, now = Date.now()): Promise<'created' | 'exists'> {
  const key = backupKey(new Date(now).toISOString().slice(0, 10));
  if (await store.exists(key)) return 'exists';
  await store.put(key, JSON.stringify(await buildSnapshot(db, now)));
  return 'created';
}
