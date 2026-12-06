// Histórico das competições personalizadas (tabela própria, separada do histórico padrão).
// Custo por competição terminada: 1 gravação da linha (INSERT OR IGNORE, a chave de origem barra duplicata), sem leitura.
// Custo de abrir a aba: 1 contagem + 1 leitura de 10 linhas pelo índice. Nada é varrido e nada alimenta ranking ou perfil.
// O relatório completo de TODAS as competições é guardado, sem arquivar as antigas: medido em ~14 KB por competição (18 cartas,
// 17 partidas), 1.000 competições ocupam ~14 MB. O arquivamento do histórico padrão (20 completas) não compensa aqui.
import { isCompetitionFinishStage, type CompetitionFinishStage } from '../shared/game/competitionRanking.js';
import { validateRuleSet, type RuleSet } from '../shared/game/ruleset/index.js';
import { seasonBounds } from '../shared/game/seasons.js';
import { historyFilters } from './history-filters.js';

export const CUSTOM_HISTORY_PAGE_SIZE = 10;
const REPORT_MAX_CHARS = 180_000;

export interface CustomHistoryInput {
  mode: 'solo' | 'online';
  formatId: string;
  teamName: string;
  crestId: string | null;
  coachId: string | null;
  champion: boolean;
  finishStage: CompetitionFinishStage | null;
  rules: RuleSet;
  report: Record<string, unknown>;
  /** Posição na tabela da liga, quando o formato tem uma. Vai dentro do relatório, sem coluna nova. */
  placement?: number | null;
  sourceKey: string;
}

/** As cartas do Álbum escolhidas vivem na conta e podem ser enormes: não vão para o histórico. */
const storableRules = (rules: RuleSet): string => JSON.stringify({ ...rules, pool: { ...rules.pool, albumIds: undefined } });

export function customHistoryInsert(db: D1Database, userId: string, entry: CustomHistoryInput, now = Date.now()) {
  return db.prepare(`INSERT OR IGNORE INTO custom_competition_history
      (id, user_id, mode, format_id, team_name, crest_id, coach_id, champion, finish_stage, rules_json, report_json, source_key, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(`cus_${crypto.randomUUID().replaceAll('-', '')}`, userId, entry.mode, entry.formatId, entry.teamName, entry.crestId, entry.coachId,
      entry.champion ? 1 : 0, entry.finishStage, storableRules(entry.rules), JSON.stringify(entry.placement ? { ...entry.report, placement: entry.placement } : entry.report), entry.sourceKey, now);
}

export async function saveCustomHistory(db: D1Database, userId: string, entry: CustomHistoryInput): Promise<void> {
  await customHistoryInsert(db, userId, entry).run();
}

type Row = {
  id: string; mode: 'solo' | 'online'; format_id: string; team_name: string; crest_id: string | null; coach_id: string | null;
  champion: number; finish_stage: string | null; rules_json: string; report_json: string; completed_at: number; favorite: number;
};

const parseJson = (text: string): unknown => { try { return JSON.parse(text); } catch { return null; } };

/** `season` limita à temporada (mesmo corte do histórico padrão, pelo índice do usuário); null lista todas. */
export async function listCustomHistory(db: D1Database, userId: string, requestedPage: number, season: number | null = null, params?: URLSearchParams) {
  const bounds = season === null ? null : seasonBounds(season);
  const seasonSql = bounds ? ' AND completed_at >= ? AND completed_at < ?' : '';
  const seasonBinds = bounds ? [bounds.start, bounds.end] : [];
  const filter = historyFilters(params);
  const count = await db.prepare(`SELECT COUNT(*) AS total FROM custom_competition_history WHERE user_id = ?${seasonSql}${filter.sql}`).bind(userId, ...seasonBinds, ...filter.binds).first<{ total: number }>();
  const total = Number(count?.total ?? 0);
  const totalPages = Math.ceil(total / CUSTOM_HISTORY_PAGE_SIZE);
  const page = totalPages === 0 ? 1 : Math.min(Math.max(1, requestedPage), totalPages);
  const { results } = await db.prepare(`SELECT id, mode, format_id, team_name, crest_id, coach_id, champion, finish_stage, rules_json, report_json, completed_at, favorite
    FROM custom_competition_history WHERE user_id = ?${seasonSql}${filter.sql} ORDER BY ${filter.order} LIMIT ? OFFSET ?`)
    .bind(userId, ...seasonBinds, ...filter.binds, CUSTOM_HISTORY_PAGE_SIZE, (page - 1) * CUSTOM_HISTORY_PAGE_SIZE).all<Row>();
  const history = (results ?? []).map(row => {
    const report = (parseJson(row.report_json) ?? {}) as Record<string, unknown>;
    return {
    id: row.id, mode: row.mode, format_id: row.format_id, team_name: row.team_name, crest_id: row.crest_id, coach_id: row.coach_id,
    champion: row.champion, finish_stage: row.finish_stage, completed_at: Number(row.completed_at), favorite: row.favorite,
    // O histórico padrão exige dificuldade e pontos; aqui a dificuldade é a dos bots das regras e não há pontos.
    difficulty_id: '', competition_points: 0,
    rules: parseJson(row.rules_json), report,
    placement: typeof report.placement === 'number' ? report.placement : null,
  };
  });
  return { history, page, pageSize: CUSTOM_HISTORY_PAGE_SIZE, total, totalPages };
}

export type SoloCustomHistoryResult = { ok: true } | { ok: false; status: number; error: string };

/** Solo: o cliente informa o resultado, mas as regras passam pela mesma validação do servidor e nada vale para a conta. */
export async function saveSoloCustomHistory(db: D1Database, userId: string, body: Record<string, unknown>): Promise<SoloCustomHistoryResult> {
  const formatId = String(body.formatId ?? '').trim().slice(0, 60);
  const teamName = String(body.teamName ?? '').trim().slice(0, 80);
  const sourceKey = String(body.sourceKey ?? '').trim().slice(0, 160);
  const report = body.report;
  if (!formatId || !teamName || !sourceKey || !report || typeof report !== 'object' || Array.isArray(report)) return { ok: false, status: 400, error: 'invalid_history' };
  const checked = validateRuleSet(body.rules);
  if (checked.errors.length > 0) return { ok: false, status: 400, error: 'invalid_rules' };
  const champion = body.champion === true;
  const finishStage: CompetitionFinishStage | null = champion ? 'champion' : isCompetitionFinishStage(body.finishStage) ? body.finishStage : null;
  const { cardCareerStats: _stats, eventCardProgress: _event, career: _career, ...reportForStorage } = report as Record<string, unknown>;
  if (JSON.stringify(reportForStorage).length > REPORT_MAX_CHARS) return { ok: false, status: 413, error: 'history_too_large' };
  await saveCustomHistory(db, userId, {
    mode: 'solo', formatId, teamName,
    crestId: body.crestId ? String(body.crestId).slice(0, 80) : null,
    coachId: body.coachId ? String(body.coachId).slice(0, 80) : null,
    champion, finishStage, rules: checked.rules, report: { ...reportForStorage, finishStage }, sourceKey,
    placement: Number.isSafeInteger(Number(body.placement)) && Number(body.placement) >= 1 ? Math.min(999, Number(body.placement)) : null,
  });
  return { ok: true };
}
