// UCL Immortals — Panteão do Olimpo no servidor: lê as competições da conta na janela, calcula o progresso das provas
// (shared/game/panteao.ts) e grava a Ambrosia devida no livro-razão do evento, uma vez por chave.
// Custo por chamada: uma leitura das competições elegíveis da conta (índice por usuário e data), uma contagem do livro-razão
// e, só quando falta crédito, um lote de INSERT OR IGNORE. Os selos e os níveis são derivados, não gravados.
import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import { amuletMultiplierFromReport } from '../shared/game/amulets.js';
import {
  PANTEAO_DIFFICULTIES, PANTEAO_ENDS_AT, PANTEAO_GODS, PANTEAO_ID, PANTEAO_PROMETHEUS_ID, PANTEAO_STARTS_AT, panteaoApexCount, panteaoEarnedTiers, panteaoGodOfDay, panteaoGrants,
  panteaoProgress, panteaoReachedMilestones, panteaoSeals, type PanteaoCompetition, type PanteaoGodProgress, type PanteaoTier,
} from '../shared/game/panteao.js';

interface CompetitionRow {
  id: string;
  completed_at: number;
  difficulty_id: string;
  champion: number;
  report: string;
}

export interface PanteaoState {
  progress: Record<string, PanteaoGodProgress>;
  earned: { godId: string; tier: PanteaoTier }[];
  seals: number;
  apexes: number;
  /** Deus do dia (a soma dele conta em dobro hoje). */
  godOfDay: string;
  /** Hora do servidor, que decide quais deuses já abriram (o relógio do aparelho não manda). */
  now: number;
  /** Deus patrono escolhido (null enquanto a conta não escolheu). */
  patron: string | null;
}

/** O patrono da conta: uma leitura por chave primária. */
export async function loadPanteaoPatron(db: D1Database, userId: string): Promise<string | null> {
  const row = await db.prepare(`SELECT god_id FROM panteao_patrons WHERE user_id = ?`).bind(userId).first<{ god_id: string }>();
  return row?.god_id ?? null;
}

/**
 * Grava o patrono, uma vez e para sempre. Só vale com o evento aberto e para um dos doze deuses (Prometeu, o último, não pode ser escolhido).
 * `INSERT OR IGNORE`: se a conta já escolheu, nada muda e a resposta traz o patrono que ficou.
 */
export async function choosePanteaoPatron(db: D1Database, userId: string, godId: unknown, now = Date.now()): Promise<{ patron: string; alreadyChosen: boolean } | { error: 'invalid_god' | 'event_not_active' }> {
  if (now < PANTEAO_STARTS_AT || now >= PANTEAO_ENDS_AT) return { error: 'event_not_active' };
  if (typeof godId !== 'string' || godId === PANTEAO_PROMETHEUS_ID || !PANTEAO_GODS.some(god => god.id === godId)) return { error: 'invalid_god' };
  const result = await db.prepare(`INSERT OR IGNORE INTO panteao_patrons (user_id, god_id, chosen_at) VALUES (?, ?, ?)`).bind(userId, godId, now).run();
  if (Number(result.meta?.changes ?? 0) > 0) return { patron: godId, alreadyChosen: false };
  return { patron: (await loadPanteaoPatron(db, userId)) ?? godId, alreadyChosen: true };
}

const BATCH = 80;

/** Lê as competições elegíveis da conta. Só os campos que as provas usam saem do report_json. */
export async function loadPanteaoCompetitions(db: D1Database, userId: string): Promise<PanteaoCompetition[]> {
  const difficulties = PANTEAO_DIFFICULTIES.map(() => '?').join(', ');
  const rows = await db.prepare(`SELECT h.id, h.completed_at, h.difficulty_id, h.champion,
      json_object(
        'partial', json_extract(h.report_json, '$.partial'),
        'goals', json_extract(h.report_json, '$.goals'),
        'goalsAgainst', json_extract(h.report_json, '$.goalsAgainst'),
        'career', json_extract(h.report_json, '$.career'),
        'amuletGoals', json_extract(h.report_json, '$.amulets.goals'),
        'amuletWins', json_extract(h.report_json, '$.amulets.wins'),
        'amuletCompetitions', json_extract(h.report_json, '$.amulets.competitions')
      ) AS report
    FROM competition_history h
    WHERE h.user_id = ? AND h.difficulty_id IN (${difficulties}) AND h.completed_at >= ? AND h.completed_at < ?
      AND json_valid(h.report_json) = 1
    ORDER BY h.completed_at, h.id`)
    .bind(userId, ...PANTEAO_DIFFICULTIES, PANTEAO_STARTS_AT, PANTEAO_ENDS_AT).all<CompetitionRow>();
  return rows.results.map(row => {
    const report = JSON.parse(row.report) as { partial?: unknown; goals?: unknown; goalsAgainst?: unknown; career?: unknown; amuletGoals?: unknown; amuletWins?: unknown; amuletCompetitions?: unknown };
    const career = typeof report.career === 'string' ? safeJson(report.career) : report.career;
    return {
      id: row.id,
      completedAt: Number(row.completed_at),
      difficultyId: row.difficulty_id,
      champion: row.champion === 1,
      partial: report.partial === 1 || report.partial === true,
      // Relatórios novos gravam os três pesos iguais, os antigos podem ter só um: vale o maior (como nas conquistas).
      amuletWeight: Math.max(amuletMultiplierFromReport(report.amuletGoals), amuletMultiplierFromReport(report.amuletWins), amuletMultiplierFromReport(report.amuletCompetitions)),
      goals: Number(report.goals ?? 0) || 0,
      goalsAgainst: Number(report.goalsAgainst ?? 0) || 0,
      career: career && typeof career === 'object' ? career as PanteaoCompetition['career'] : null,
    };
  });
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return null; }
}

async function ensureWallet(db: D1Database, userId: string, now: number): Promise<void> {
  await db.prepare(`INSERT OR IGNORE INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES (?, ?, ?, ?)`)
    .bind(userId, PANTEAO_ID, now, now).run();
}

/**
 * Credita a Ambrosia devida e devolve o estado das provas. Idempotente: cada crédito tem chave própria
 * (`competition:<id>`, `daily:<dia>` ou `trial:<deus>:<nível>`), então repetir a chamada não paga de novo.
 * O livro-razão só aceita os tipos antigos, então todo crédito entra como `competition`.
 */
export async function syncPanteaoCredits(db: D1Database, userId: string, now = Date.now(), patronOverride: string | null = null): Promise<PanteaoState> {
  const [competitions, storedPatron] = await Promise.all([loadPanteaoCompetitions(db, userId), patronOverride ? Promise.resolve(patronOverride) : loadPanteaoPatron(db, userId)]);
  const patronId = storedPatron;
  const progress = panteaoProgress(competitions);
  const earned = panteaoEarnedTiers(progress, patronId);
  const seals = panteaoSeals(earned);
  const apexes = panteaoApexCount(earned);
  const grants = panteaoGrants(competitions, patronId);
  const milestones = panteaoReachedMilestones(seals, apexes);
  const expected = grants.length + milestones.length;
  if (expected > 0 && now >= PANTEAO_STARTS_AT) {
    const existing = await db.prepare(`SELECT COUNT(*) AS total FROM main_event_ledger
      WHERE user_id = ? AND event_id = ? AND (entry_key LIKE 'competition:%' OR entry_key LIKE 'daily:%' OR entry_key LIKE 'trial:%' OR entry_key LIKE 'milestone:%')`)
      .bind(userId, PANTEAO_ID).first<{ total: number }>();
    if (Number(existing?.total ?? 0) < expected) {
      await ensureWallet(db, userId, now);
      const ledger = (key: string, amount: number, source: string) => db.prepare(`INSERT OR IGNORE INTO main_event_ledger
          (user_id, event_id, entry_key, kind, amount, source_id, created_at) VALUES (?, ?, ?, 'competition', ?, ?, ?)`)
        .bind(userId, PANTEAO_ID, key, amount, source, now);
      const statements: D1PreparedStatement[] = grants.map(grant => ledger(grant.key, grant.ambrosia, grant.godId ?? grant.key));
      for (const { key, milestone } of milestones) {
        // O amuleto entra antes do registro do marco e só se o marco ainda não foi registrado, então repetir não entrega de novo.
        for (const amulet of milestone.amulets ?? []) statements.push(db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
            SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM main_event_ledger WHERE user_id = ? AND event_id = ? AND entry_key = ?)
            ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = user_inventory.quantity + excluded.quantity, updated_at = excluded.updated_at`)
          .bind(userId, amulet.key, amulet.quantity, now, userId, PANTEAO_ID, key));
        // Cosméticos: INSERT OR IGNORE nas tabelas de posse (a mesma chave nunca entrega duas vezes), como a compra da loja do evento.
        for (const item of milestone.cosmetics ?? []) {
          if (item.kind === 'name-style') statements.push(db.prepare(`INSERT OR IGNORE INTO user_name_styles (user_id, style_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
          else if (item.kind === 'goal-skin') statements.push(db.prepare(`INSERT OR IGNORE INTO user_goal_skins (user_id, skin_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
          else if (item.kind === 'pitch') statements.push(db.prepare(`INSERT OR IGNORE INTO user_pitches (user_id, pitch_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
          else if (item.kind === 'clash-skin') statements.push(db.prepare(`INSERT OR IGNORE INTO user_clash_skins (user_id, skin_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
          else if (item.kind === 'reaction') statements.push(db.prepare(`INSERT OR IGNORE INTO user_reactions (user_id, reaction_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
          else if (item.kind === 'avatar-frame') statements.push(db.prepare(`INSERT OR IGNORE INTO user_frames (user_id, frame_key, event_id, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
          else statements.push(db.prepare(`INSERT OR IGNORE INTO user_covers (user_id, cover_key, source, unlocked_at) VALUES (?, ?, ?, ?)`).bind(userId, item.key, PANTEAO_ID, now));
        }
        if (milestone.cardId) statements.push(db.prepare(`INSERT OR IGNORE INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES (?, ?, ?, ?)`)
          .bind(userId, milestone.cardId, PANTEAO_ID, now));
        statements.push(ledger(key, milestone.ambrosia ?? 0, key));
      }
      for (let index = 0; index < statements.length; index += BATCH) await db.batch(statements.slice(index, index + BATCH));
    }
  }
  return {
    progress: Object.fromEntries(progress),
    earned,
    seals,
    apexes,
    godOfDay: panteaoGodOfDay(now).id,
    now,
    patron: patronId,
  };
}
