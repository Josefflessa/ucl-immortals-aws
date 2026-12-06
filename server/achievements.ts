// Server side of account achievements: evaluation from the stored history,
// persistence of the reached levels, rarity among players and the profile
// showcase (mural). The history is the only source: nothing the browser sends
// can grant an achievement.

import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_VERSION,
  ACHIEVEMENT_BY_ID,
  CAREER_ACCUMULATOR_VERSION,
  addCareerCompetition,
  buildCareerAccumulator,
  evaluateCareerAccumulator,
  isCareerAccumulator,
  levelFor,
  careerFinishStage,
  sanitizeShowcase,
  showcaseKey,
  SHOWCASE_MAX_ITEMS,
  type CareerAccumulator,
  type AchievementLevel,
  type CareerCompetition,
  type ShowcaseItem,
} from '../shared/game/achievements.js';
import { RANKED_DIFFICULTY_IDS } from '../shared/game/competitionRanking.js';
import type { AlbumItemKey } from '../shared/game/album.js';
import { ALL_UNIQUE_CARDS, PLAYERS } from '../shared/game/gameData.js';
import type { CareerSummary } from '../shared/game/careerSummary.js';
import { amuletMultiplierFromReport } from '../shared/game/amulets.js';
import { ensureAlbum } from './album.js';

export interface AchievementState {
  id: string;
  level: AchievementLevel;
  progress: number;
  /** Coach or crest id driving the progress (Parceria Duradoura, Fiel ao Escudo). */
  detail: string | null;
  unlockedAt: number | null;
}

export interface AchievementUnlock {
  id: string;
  level: AchievementLevel;
}

/** Share of players (in percent) holding each level: index 0 = Bronze or better. */
export interface AchievementRarity {
  players: number;
  percentByAchievement: Record<string, [number, number, number, number, number]>;
}

interface CareerRow {
  id: string;
  format_id: string;
  difficulty_id: string;
  mode: string;
  finish_stage: string | null;
  champion: number;
  coach_id: string | null;
  crest_id: string | null;
  completed_at: number;
  competition_points: number;
  wins: unknown;
  draws: unknown;
  losses: unknown;
  games: unknown;
  goals: unknown;
  goals_against: unknown;
  human_players: unknown;
  top_goals: unknown;
  top_assists: unknown;
  top_saves: unknown;
  top_overall: unknown;
  final_starters: unknown;
  career: unknown;
  partial: unknown;
  interrupted: unknown;
  amulet_goals: unknown;
  amulet_wins: unknown;
  amulet_competitions: unknown;
}

/** The final's XI as recorded in the report (a JSON array of card ids); anything else is none. */
function starterIds(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  try {
    const list = JSON.parse(value) as unknown;
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string').slice(0, 11) : [];
  } catch {
    return [];
  }
}

const normalizeNation = (nation: string) => nation.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const BRAZILIAN_CARD_IDS = new Set([...PLAYERS, ...ALL_UNIQUE_CARDS]
  .filter(card => ['brasil', 'brazil'].includes(normalizeNation(card.nation)))
  .map(card => card.id));

/** The compact match facts stored in the report (achievements v4+); anything else is none. */
function careerFacts(value: unknown): CareerSummary | null {
  if (typeof value !== 'string') return null;
  try {
    const facts = JSON.parse(value) as CareerSummary;
    return facts && typeof facts === 'object' && facts.version === 1 ? facts : null;
  } catch {
    return null;
  }
}

const toNumber = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

interface CareerCursor { completedAt: number; id: string }
interface CareerWindow { startsAt: number; endsAt: number }

async function loadCareerRows(db: D1Database, userId: string, after?: CareerCursor, limit?: number, window?: CareerWindow): Promise<CareerRow[]> {
  // The best player of each record category comes from the campaign's own
  // record rows (one per category per competition).
  const conditions = ['h.user_id = ?'];
  const binds: (string | number)[] = [userId];
  if (after) {
    conditions.push('(h.completed_at > ? OR (h.completed_at = ? AND h.id > ?))');
    binds.push(after.completedAt, after.completedAt, after.id);
  }
  if (window) {
    conditions.push('h.completed_at >= ? AND h.completed_at < ?');
    binds.push(window.startsAt, window.endsAt);
  }
  if (limit !== undefined) binds.push(limit);
  const limitSql = limit === undefined ? '' : 'LIMIT ?';
  // Event objectives currently read only goal and assist records; achievements need every category.
  const recordJoin = window
    ? `LEFT JOIN competition_records r ON r.competition_id = h.id AND r.category IN ('goals', 'assists')`
    : 'LEFT JOIN competition_records r ON r.competition_id = h.id';
  const rows = await db.prepare(`SELECT h.id, h.format_id, h.difficulty_id, h.mode, h.finish_stage, h.champion, h.coach_id, h.crest_id,
      h.completed_at, h.competition_points,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.wins') END AS wins,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.draws') END AS draws,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.losses') END AS losses,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.games') END AS games,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.goals') END AS goals,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.goalsAgainst') END AS goals_against,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.humanPlayers') END AS human_players,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.finalStarterIds') END AS final_starters,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.career') END AS career,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.partial') END AS partial,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.interrupted') END AS interrupted,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.amulets.goals') END AS amulet_goals,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.amulets.wins') END AS amulet_wins,
      CASE WHEN json_valid(h.report_json) THEN json_extract(h.report_json, '$.amulets.competitions') END AS amulet_competitions,
      MAX(CASE WHEN r.category = 'goals' THEN r.value END) AS top_goals,
      MAX(CASE WHEN r.category = 'assists' THEN r.value END) AS top_assists,
      MAX(CASE WHEN r.category = 'saves' THEN r.value END) AS top_saves,
      MAX(CASE WHEN r.category = 'effective_overall' THEN r.value END) AS top_overall
    FROM competition_history h
    ${recordJoin}
    WHERE ${conditions.join(' AND ')}
    GROUP BY h.id
    ORDER BY h.completed_at ASC, h.id ASC ${limitSql}`).bind(...binds).all<CareerRow>();
  return rows.results;
}

function mapCareerRow(row: CareerRow): CareerCompetition {
  const finalStarterIds = starterIds(row.final_starters);
  return {
    formatId: String(row.format_id),
    difficultyId: String(row.difficulty_id),
    mode: row.mode === 'online' ? 'online' : 'solo',
    finishStage: careerFinishStage(row.finish_stage),
    champion: Number(row.champion) === 1,
    wins: toNumber(row.wins),
    draws: toNumber(row.draws),
    losses: toNumber(row.losses),
    games: toNumber(row.games),
    goals: toNumber(row.goals),
    goalsAgainst: toNumber(row.goals_against),
    humanPlayers: row.human_players == null ? null : toNumber(row.human_players),
    coachId: row.coach_id ?? null,
    crestId: row.crest_id ?? null,
    completedAt: toNumber(row.completed_at),
    rankingPoints: toNumber(row.competition_points),
    partial: Number(row.partial) === 1,
    interrupted: Number(row.interrupted) === 1,
    topPlayerGoals: toNumber(row.top_goals),
    topPlayerAssists: toNumber(row.top_assists),
    topKeeperSaves: toNumber(row.top_saves),
    topPlayerOverall: toNumber(row.top_overall),
    finalStarterIds,
    finalBrazilianStarterCount: finalStarterIds.filter(id => BRAZILIAN_CARD_IDS.has(id)).length,
    career: careerFacts(row.career),
    // Relatórios novos gravam os três iguais. Os antigos podem ter só um deles: vale o maior.
    amuletWeight: Math.max(amuletMultiplierFromReport(row.amulet_goals), amuletMultiplierFromReport(row.amulet_wins), amuletMultiplierFromReport(row.amulet_competitions)),
  };
}

/** Completed competitions of an account, oldest first, as event evaluation needs them. */
export async function loadCareer(db: D1Database, userId: string): Promise<CareerCompetition[]> {
  return (await loadCareerRows(db, userId)).map(mapCareerRow);
}

/** Competitions inside an inclusive-start, exclusive-end window for time-bounded event objectives. */
export async function loadCareerInWindow(db: D1Database, userId: string, startsAt: number, endsAt: number): Promise<CareerCompetition[]> {
  return (await loadCareerRows(db, userId, undefined, undefined, { startsAt, endsAt })).map(mapCareerRow);
}

interface CareerProjectionRow {
  algorithm_version: number;
  processed_count: number;
  cursor_completed_at: number | null;
  cursor_id: string | null;
  state_json: string;
  updated_at: number;
}

function parseCareerProjection(row: CareerProjectionRow | null): CareerAccumulator | null {
  if (!row || Number(row.algorithm_version) !== CAREER_ACCUMULATOR_VERSION) return null;
  try {
    const accumulator = JSON.parse(row.state_json) as unknown;
    if (!isCareerAccumulator(accumulator) || accumulator.count !== Number(row.processed_count)) return null;
    if (accumulator.count > 0 && (row.cursor_completed_at == null || !row.cursor_id)) return null;
    if (accumulator.count === 0 && (row.cursor_completed_at != null || row.cursor_id != null)) return null;
    return accumulator;
  } catch {
    return null;
  }
}

async function saveCareerProjection(
  db: D1Database,
  userId: string,
  accumulator: CareerAccumulator,
  cursor: CareerCursor | null,
  previous: CareerProjectionRow | null,
  now: number,
): Promise<boolean> {
  const state = JSON.stringify(accumulator);
  const statement = previous
    ? db.prepare(`UPDATE user_achievement_career_projection SET algorithm_version = ?, processed_count = ?,
        cursor_completed_at = ?, cursor_id = ?, state_json = ?, updated_at = ?
      WHERE user_id = ? AND algorithm_version = ? AND processed_count = ? AND state_json = ? AND updated_at = ?`)
      .bind(CAREER_ACCUMULATOR_VERSION, accumulator.count, cursor?.completedAt ?? null, cursor?.id ?? null, state, now,
        userId, previous.algorithm_version, previous.processed_count, previous.state_json, previous.updated_at)
    : db.prepare(`INSERT INTO user_achievement_career_projection
        (user_id, algorithm_version, processed_count, cursor_completed_at, cursor_id, state_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO NOTHING`)
      .bind(userId, CAREER_ACCUMULATOR_VERSION, accumulator.count, cursor?.completedAt ?? null, cursor?.id ?? null, state, now);
  const result = await statement.run();
  return Number(result.meta?.changes ?? 0) === 1;
}

async function rebuildCareerProjection(
  db: D1Database,
  userId: string,
  previous: CareerProjectionRow | null,
  now: number,
): Promise<{ accumulator: CareerAccumulator; saved: boolean }> {
  const rows = await loadCareerRows(db, userId);
  const accumulator = buildCareerAccumulator(rows.map(mapCareerRow));
  const last = rows.at(-1);
  const cursor = last ? { completedAt: toNumber(last.completed_at), id: last.id } : null;
  return { accumulator, saved: await saveCareerProjection(db, userId, accumulator, cursor, previous, now) };
}

/** Uses the projection when current; otherwise folds only missing history or rebuilds from the authority. */
async function loadCareerProjection(db: D1Database, userId: string, now: number): Promise<CareerAccumulator> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const [stats, row] = await Promise.all([
      db.prepare('SELECT competitions_completed FROM profile_stats WHERE user_id = ?').bind(userId).first<{ competitions_completed: number }>(),
      db.prepare(`SELECT algorithm_version, processed_count, cursor_completed_at, cursor_id, state_json, updated_at
        FROM user_achievement_career_projection WHERE user_id = ?`).bind(userId).first<CareerProjectionRow>(),
    ]);
    const expectedCount = stats ? Math.max(0, Number(stats.competitions_completed) || 0) : null;
    const cached = parseCareerProjection(row);
    if (expectedCount !== null && cached && cached.count === expectedCount) return cached;

    if (expectedCount !== null && row && cached && cached.count < expectedCount
      && row.cursor_completed_at != null && row.cursor_id != null) {
      const needed = expectedCount - cached.count;
      const missing = await loadCareerRows(db, userId, { completedAt: Number(row.cursor_completed_at), id: row.cursor_id }, needed);
      if (missing.length === needed) {
        const next = JSON.parse(JSON.stringify(cached)) as CareerAccumulator;
        for (const history of missing) addCareerCompetition(next, mapCareerRow(history));
        const last = missing.at(-1)!;
        const cursor = { completedAt: toNumber(last.completed_at), id: last.id };
        const currentStats = await db.prepare('SELECT competitions_completed FROM profile_stats WHERE user_id = ?').bind(userId).first<{ competitions_completed: number }>();
        if (Number(currentStats?.competitions_completed ?? 0) !== expectedCount) continue;
        if (next.count === expectedCount && await saveCareerProjection(db, userId, next, cursor, row, now)) {
          const latest = await db.prepare('SELECT competitions_completed FROM profile_stats WHERE user_id = ?').bind(userId).first<{ competitions_completed: number }>();
          if (Number(latest?.competitions_completed ?? 0) === next.count) return next;
        }
        continue;
      }
    }

    const rebuilt = await rebuildCareerProjection(db, userId, row, now);
    if (rebuilt.saved) {
      const latest = await db.prepare('SELECT competitions_completed FROM profile_stats WHERE user_id = ?').bind(userId).first<{ competitions_completed: number }>();
      if (latest && Number(latest.competitions_completed) === rebuilt.accumulator.count) return rebuilt.accumulator;
      if (!latest && rebuilt.accumulator.count === 0) return rebuilt.accumulator;
    }
  }

  // High write contention should never block achievement progress; an uncached rebuild remains correct.
  return buildCareerAccumulator(await loadCareer(db, userId));
}

export async function loadAchievements(db: D1Database, userId: string): Promise<AchievementState[]> {
  const rows = await db.prepare(`SELECT achievement_id, level, progress, detail, unlocked_at
    FROM user_achievements WHERE user_id = ?`).bind(userId).all<{
      achievement_id: string;
      level: number;
      progress: number;
      detail: string | null;
      unlocked_at: number | null;
    }>();
  const stored = new Map(rows.results.map(row => [row.achievement_id, row]));
  return ACHIEVEMENTS.map(definition => {
    const row = stored.get(definition.id);
    const level = Math.max(0, Math.min(5, Number(row?.level ?? 0))) as AchievementLevel;
    return {
      id: definition.id,
      level,
      progress: Number(row?.progress ?? 0),
      detail: row?.detail ?? null,
      unlockedAt: level > 0 && row?.unlocked_at != null ? Number(row.unlocked_at) : null,
    };
  });
}

/**
 * Re-evaluates an account from its whole history and stores the result.
 * Earned levels stay permanent across definition changes; progress and new unlocks
 * follow the current catalog. Returns the levels that went up.
 */
export async function syncAchievements(db: D1Database, userId: string, now = Date.now()): Promise<AchievementUnlock[]> {
  const [career, current, playtimeRow] = await Promise.all([
    loadCareerProjection(db, userId, now),
    loadAchievements(db, userId),
    db.prepare('SELECT total_seconds FROM user_playtime WHERE user_id = ?').bind(userId).first<{ total_seconds: number }>(),
  ]);
  const previous = new Map(current.map(state => [state.id, state]));
  const unlocks: AchievementUnlock[] = [];
  const statements = evaluateCareerAccumulator(career, toNumber(playtimeRow?.total_seconds)).flatMap(result => {
    const before = previous.get(result.id);
    const beforeLevel = before?.level ?? 0;
    const level = Math.max(beforeLevel, result.level) as AchievementLevel;
    const leveledUp = level > beforeLevel;
    if (leveledUp) unlocks.push({ id: result.id, level });
    if (level === beforeLevel && before && before.progress === result.progress && before.detail === result.detail) return [];
    const unlockedAt = level === 0 ? null : leveledUp ? now : before?.unlockedAt ?? null;
    return [db.prepare(`INSERT INTO user_achievements (user_id, achievement_id, level, progress, detail, unlocked_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, achievement_id) DO UPDATE SET
        level = MAX(user_achievements.level, excluded.level),
        progress = excluded.progress,
        detail = excluded.detail,
        unlocked_at = CASE WHEN excluded.level > user_achievements.level THEN excluded.unlocked_at ELSE user_achievements.unlocked_at END,
        updated_at = excluded.updated_at`)
      .bind(userId, result.id, level, result.progress, result.detail, unlockedAt, now)];
  });
  statements.push(db.prepare(`INSERT INTO profile_stats (user_id, updated_at, achievements_version, achievements_processed_count) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      achievements_version = excluded.achievements_version,
      achievements_processed_count = excluded.achievements_processed_count`)
    .bind(userId, now, ACHIEVEMENTS_VERSION, career.count));
  await db.batch(statements);
  return unlocks;
}

/** Updates the playtime-only achievement without rescanning competition history. */
export async function syncPlaytimeAchievement(db: D1Database, userId: string, totalSeconds: number, now = Date.now()): Promise<AchievementUnlock[]> {
  const versionRow = await db.prepare('SELECT achievements_version FROM profile_stats WHERE user_id = ?')
    .bind(userId).first<{ achievements_version: number }>();
  if (Number(versionRow?.achievements_version ?? 0) < ACHIEVEMENTS_VERSION) return syncAchievements(db, userId, now);

  const definition = ACHIEVEMENT_BY_ID.get('hours_on_the_pitch')!;
  const progress = Math.max(0, Math.floor(totalSeconds / 3600));
  const level = levelFor(definition, progress);
  const before = await db.prepare(`SELECT level, progress, detail, unlocked_at FROM user_achievements
    WHERE user_id = ? AND achievement_id = ?`).bind(userId, definition.id)
    .first<{ level: number; progress: number; detail: string | null; unlocked_at: number | null }>();
  const beforeLevel = Number(before?.level ?? 0);
  const nextLevel = Math.max(beforeLevel, level) as AchievementLevel;
  if (before && Number(before.progress) >= progress && beforeLevel >= nextLevel) return [];

  const leveledUp = nextLevel > beforeLevel;
  await db.prepare(`INSERT INTO user_achievements (user_id, achievement_id, level, progress, detail, unlocked_at, updated_at)
    VALUES (?, ?, ?, ?, NULL, ?, ?)
    ON CONFLICT(user_id, achievement_id) DO UPDATE SET
      level = MAX(user_achievements.level, excluded.level),
      progress = MAX(user_achievements.progress, excluded.progress),
      unlocked_at = CASE WHEN excluded.level > user_achievements.level THEN excluded.unlocked_at ELSE user_achievements.unlocked_at END,
      updated_at = excluded.updated_at`)
    .bind(userId, definition.id, nextLevel, progress, leveledUp ? now : before?.unlocked_at ?? null, now).run();
  return leveledUp ? [{ id: definition.id, level: nextLevel }] : [];
}

/** Reconciles an outdated achievement catalog or a career projection missed by a failed sync. */
export async function ensureAchievementsCurrent(db: D1Database, userId: string): Promise<void> {
  const [stats, projection] = await Promise.all([
    db.prepare('SELECT achievements_version, competitions_completed, achievements_processed_count FROM profile_stats WHERE user_id = ?')
      .bind(userId).first<{ achievements_version: number; competitions_completed: number; achievements_processed_count: number }>(),
    db.prepare(`SELECT algorithm_version, processed_count, cursor_completed_at, cursor_id, state_json, updated_at
      FROM user_achievement_career_projection WHERE user_id = ?`).bind(userId).first<CareerProjectionRow>(),
  ]);
  if (Number(stats?.achievements_version ?? 0) >= ACHIEVEMENTS_VERSION) {
    const count = Number(stats?.competitions_completed ?? 0);
    const processedCount = Number(stats?.achievements_processed_count ?? 0);
    if (count === 0 && processedCount === 0 && !projection) return;
    if (count === processedCount && projection && parseCareerProjection(projection)?.count === count) return;
  }
  await syncAchievements(db, userId);
}

const RARITY_TTL_MS = 30 * 60_000;
const rarityCache = new WeakMap<object, { at: number; value: Promise<AchievementRarity> }>();

/**
 * Rarity among players evaluated with the current definitions who completed a competition.
 * It scans every account's achievements and is only a display percentage, so each Worker isolate
 * reuses one result for 30 minutes instead of re-reading all rows on every profile and achievements view.
 */
export function achievementRarity(db: D1Database, now = Date.now()): Promise<AchievementRarity> {
  const cached = rarityCache.get(db);
  if (cached && now - cached.at < RARITY_TTL_MS) return cached.value;
  const value = loadAchievementRarity(db);
  rarityCache.set(db, { at: now, value });
  // A failed read must not stay cached.
  value.catch(() => { if (rarityCache.get(db)?.value === value) rarityCache.delete(db); });
  return value;
}

async function loadAchievementRarity(db: D1Database): Promise<AchievementRarity> {
  const [playersRow, holders] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS players FROM profile_stats
      WHERE achievements_version = ? AND competitions_completed > 0`).bind(ACHIEVEMENTS_VERSION).first<{ players: number }>(),
    db.prepare(`SELECT ua.achievement_id, ua.level, COUNT(*) AS holders
      FROM user_achievements ua
      JOIN profile_stats s ON s.user_id = ua.user_id
      WHERE s.achievements_version = ? AND s.competitions_completed > 0 AND ua.level > 0
      GROUP BY ua.achievement_id, ua.level`).bind(ACHIEVEMENTS_VERSION).all<{ achievement_id: string; level: number; holders: number }>(),
  ]);
  const players = Number(playersRow?.players ?? 0);
  const exact = new Map<string, number[]>();
  for (const row of holders.results) {
    const levels = exact.get(row.achievement_id) ?? [0, 0, 0, 0, 0, 0];
    levels[Math.max(0, Math.min(5, Number(row.level)))] += Number(row.holders);
    exact.set(row.achievement_id, levels);
  }
  const percentByAchievement: AchievementRarity['percentByAchievement'] = {};
  for (const definition of ACHIEVEMENTS) {
    const levels = exact.get(definition.id) ?? [0, 0, 0, 0, 0, 0];
    // "Has Bronze" includes everyone at Prata or above, and so on.
    const atLeast = [1, 2, 3, 4, 5].map(level => levels.slice(level).reduce((sum, value) => sum + value, 0));
    percentByAchievement[definition.id] = atLeast.map(holdersAtLeast => (players > 0
      ? Math.round((holdersAtLeast / players) * 1000) / 10
      : 0)) as [number, number, number, number, number];
  }
  return { players, percentByAchievement };
}

const ACHIEVEMENT_PACKS: readonly AlbumItemKey[] = [
  'pack:bronze', 'pack:silver', 'pack:gold', 'pack:legendary', 'pack:immortal',
];

export interface AchievementRewardRef { id: string; level: number }

/** The pack an achievement level pays: level 1 Bronze up to level 5 Imortal. */
export const achievementRewardKey = (level: number): AlbumItemKey | null => ACHIEVEMENT_PACKS[level - 1] ?? null;

/** Rewards already collected. Rows written before collecting existed were granted on the spot, so they count as collected. */
export async function loadAchievementRewardClaims(db: D1Database, userId: string): Promise<AchievementRewardRef[]> {
  const rows = await db.prepare('SELECT achievement_id, level FROM user_achievement_pack_rewards WHERE user_id = ? ORDER BY granted_at ASC, level ASC')
    .bind(userId).all<{ achievement_id: string; level: number }>();
  return rows.results.map(row => ({ id: row.achievement_id, level: Number(row.level) }));
}

/**
 * Collects achievement packs. Reaching a level only makes its pack collectable and this is the one place that
 * delivers it. Each (achievement, level) is paid once: the claim row is inserted with this request's token and
 * the inventory grant runs only while that row still holds the token, so a repeated or concurrent claim adds
 * nothing. Levels the account has not reached are ignored. Returns what this request really collected.
 */
export async function claimAchievementRewards(
  db: D1Database, userId: string, wanted: AchievementRewardRef[] | 'all', now = Date.now(),
): Promise<AchievementRewardRef[]> {
  await ensureAlbum(db, userId, now);
  const [achievements, claimed] = await Promise.all([loadAchievements(db, userId), loadAchievementRewardClaims(db, userId)]);
  const keyOf = (reward: AchievementRewardRef) => `${reward.id}\u0000${reward.level}`;
  const done = new Set(claimed.map(keyOf));
  const asked = wanted === 'all' ? null : new Set(wanted.map(keyOf));
  const due = achievements
    .flatMap(state => Array.from({ length: state.level }, (_, index) => ({ id: state.id, level: index + 1 })))
    .filter(reward => !done.has(keyOf(reward)) && (!asked || asked.has(keyOf(reward))));
  if (due.length === 0) return [];

  const token = crypto.randomUUID();
  const guard = 'EXISTS (SELECT 1 FROM user_achievement_pack_rewards WHERE user_id = ? AND achievement_id = ? AND level = ? AND token = ?)';
  await db.batch(due.flatMap(reward => [
    db.prepare(`INSERT OR IGNORE INTO user_achievement_pack_rewards (user_id, achievement_id, level, granted_at, token)
      VALUES (?, ?, ?, ?, ?)`).bind(userId, reward.id, reward.level, now, token),
    db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
      SELECT ?, ?, 1, ? WHERE ${guard}
      ON CONFLICT(user_id, item_key) DO UPDATE SET
        quantity = user_inventory.quantity + excluded.quantity, updated_at = excluded.updated_at`)
      .bind(userId, achievementRewardKey(reward.level), now, userId, reward.id, reward.level, token),
  ]));
  const mine = await db.prepare('SELECT achievement_id, level FROM user_achievement_pack_rewards WHERE user_id = ? AND token = ?')
    .bind(userId, token).all<{ achievement_id: string; level: number }>();
  return mine.results.map(row => ({ id: row.achievement_id, level: Number(row.level) }));
}

export async function loadShowcase(db: D1Database, userId: string): Promise<ShowcaseItem[]> {
  const row = await db.prepare('SELECT showcase_json FROM profiles WHERE user_id = ?').bind(userId).first<{ showcase_json: string | null }>();
  try {
    return sanitizeShowcase(JSON.parse(String(row?.showcase_json ?? '[]'))) ?? [];
  } catch {
    return [];
  }
}

/**
 * Stores a new showcase after checking the player really holds every pinned
 * item: an unlocked achievement, an owned album card, or a verified record on that difficulty.
 */
export async function saveShowcase(db: D1Database, userId: string, raw: unknown): Promise<{ items: ShowcaseItem[] } | { error: string }> {
  const items = sanitizeShowcase(raw);
  if (!items) return { error: 'invalid_showcase' };
  const achievements = new Map((await loadAchievements(db, userId)).map(state => [state.id, state.level]));
  const recordKeys = new Set((await db.prepare(`SELECT DISTINCT difficulty_id, category FROM competition_records
    WHERE user_id = ? AND verified = 1`).bind(userId).all<{ difficulty_id: string; category: string }>())
    .results.map(row => `r:${row.difficulty_id}:${row.category}`));
  const cardIds = items.filter((item): item is Extract<ShowcaseItem, { type: 'card' }> => item.type === 'card').map(item => item.cardId);
  const ownedCards = cardIds.length > 0
    ? new Set((await db.prepare(`SELECT card_id FROM user_stickers WHERE user_id = ? AND copies > 0 AND card_id IN (${cardIds.map(() => '?').join(',')})`)
      .bind(userId, ...cardIds).all<{ card_id: string }>()).results.map(row => row.card_id))
    : new Set<string>();
  for (const item of items) {
    const owned = item.type === 'achievement'
      ? (achievements.get(item.id) ?? 0) > 0
      : item.type === 'record' ? recordKeys.has(showcaseKey(item)) : ownedCards.has(item.cardId);
    if (!owned) return { error: 'showcase_item_not_owned' };
  }
  await db.prepare('UPDATE profiles SET showcase_json = ?, updated_at = ? WHERE user_id = ?')
    .bind(JSON.stringify(items), Date.now(), userId).run();
  return { items };
}

/**
 * The mural actually shown: the player's own pick, or — while they have not
 * chosen anything — their highest and rarest achievements, then the records of
 * the hardest difficulty they hold records on.
 */
export function automaticShowcase(
  achievements: AchievementState[],
  rarity: AchievementRarity,
  recordKeys: Array<{ difficultyId: string; category: string }>,
  /** The account's best album cards, best first: they fill the places that achievements and records leave empty. */
  cards: Array<Extract<ShowcaseItem, { type: 'card' }>> = [],
): ShowcaseItem[] {
  const unlocked = achievements
    .filter(state => state.level > 0)
    .sort((a, b) => b.level - a.level
      || (rarity.percentByAchievement[a.id]?.[a.level - 1] ?? 100) - (rarity.percentByAchievement[b.id]?.[b.level - 1] ?? 100)
      || ACHIEVEMENTS.findIndex(d => d.id === a.id) - ACHIEVEMENTS.findIndex(d => d.id === b.id));
  const items: ShowcaseItem[] = unlocked.slice(0, SHOWCASE_MAX_ITEMS).map(state => ({ type: 'achievement', id: state.id }));
  const hardest = [...RANKED_DIFFICULTY_IDS].reverse().find(id => recordKeys.some(record => record.difficultyId === id));
  if (hardest) {
    for (const record of recordKeys.filter(record => record.difficultyId === hardest)) {
      if (items.length >= SHOWCASE_MAX_ITEMS) break;
      const item = sanitizeShowcase([{ type: 'record', difficultyId: record.difficultyId, category: record.category }]);
      if (item?.[0]) items.push(item[0]);
    }
  }
  for (const card of cards) {
    if (items.length >= SHOWCASE_MAX_ITEMS) break;
    items.push(card);
  }
  return items;
}

export function isKnownAchievement(id: string): boolean {
  return ACHIEVEMENT_BY_ID.has(id);
}
