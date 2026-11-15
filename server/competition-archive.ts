import type { D1Database } from '@cloudflare/workers-types';
import { retainRecentCompetitionSnapshots } from './competition-history-retention.js';

/** Quantas competições recentes de cada jogador mantêm o registro completo no banco. */
export const FULL_HISTORY_LIMIT = 20;
const PAGE_SIZE = 25;

/** Armazenamento do registro completo (elenco final e jogos) das competições antigas. Em produção é o S3. */
export interface CompetitionArchive {
  put(userId: string, competitionId: string, record: ArchivedCompetition): Promise<void>;
  get(userId: string, competitionId: string): Promise<ArchivedCompetition | null>;
}

export interface ArchivedCompetition {
  version: 1;
  userId: string;
  competitionId: string;
  archivedAt: number;
  /** O objeto `historySnapshot` que estava no `report_json` da competição. */
  historySnapshot: unknown;
}

export function archiveKey(userId: string, competitionId: string): string {
  return `archive/${userId}/${competitionId}.json.gz`;
}

/** Cópia em memória, para testes e para rodar sem S3. */
export class MemoryCompetitionArchive implements CompetitionArchive {
  readonly records = new Map<string, ArchivedCompetition>();
  async put(userId: string, competitionId: string, record: ArchivedCompetition) {
    this.records.set(archiveKey(userId, competitionId), structuredClone(record));
  }
  async get(userId: string, competitionId: string) {
    const record = this.records.get(archiveKey(userId, competitionId));
    return record ? structuredClone(record) : null;
  }
}

/**
 * Envia ao arquivo o `historySnapshot` das competições além das 20 mais recentes e só então tira do banco
 * (a retenção mantém o resumo e os valores efetivos). Se algum envio falhar nada é removido.
 * Competições parciais e já arquivadas não entram.
 */
export async function archiveOldCompetitions(db: D1Database, archive: CompetitionArchive, userId: string): Promise<number> {
  let archived = 0;
  let offset = FULL_HISTORY_LIMIT;
  for (;;) {
    const rows = await db.prepare(`SELECT id, completed_at, report_json FROM competition_history
      WHERE user_id = ?
        AND CASE WHEN json_valid(report_json) THEN json_type(report_json, '$.historySnapshot') ELSE NULL END IS NOT NULL
        AND CASE WHEN json_valid(report_json) THEN COALESCE(json_extract(report_json, '$.partial'), 0) ELSE 0 END != 1
      ORDER BY completed_at DESC, id DESC
      LIMIT ? OFFSET ?`).bind(userId, PAGE_SIZE, offset).all<{ id: string; report_json: string }>();
    if (rows.results.length === 0) break;
    for (const row of rows.results) {
      let snapshot: unknown;
      try {
        snapshot = (JSON.parse(String(row.report_json)) as { historySnapshot?: unknown }).historySnapshot;
      } catch {
        continue;
      }
      if (snapshot === undefined || snapshot === null) continue;
      await archive.put(userId, row.id, { version: 1, userId, competitionId: row.id, archivedAt: Date.now(), historySnapshot: snapshot });
      archived += 1;
    }
    offset += rows.results.length;
  }
  await retainRecentCompetitionSnapshots(db, userId);
  return archived;
}
