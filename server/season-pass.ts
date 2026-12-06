// Season pass on the server (docs/design/features/proxima-temporada.md). XP is derived from the
// competition history (shared/game/seasonMissions.ts). What is stored is the purchase of the Imortal
// track and the level rewards already collected, both idempotent by primary key.

import { currentSeason, seasonBounds } from '../shared/game/seasons.js';
import { amuletMultiplierFromReport } from '../shared/game/amulets.js';
import {
  isCompetitionFinishStage, isRankedDifficulty, type CompetitionFinishStage,
} from '../shared/game/competitionRanking.js';
import {
  seasonMissionBoard, seasonMissionXp, SEASON_MISSIONS_FIRST_SEASON, type SeasonMissionBoardPart, type SeasonMissionRow,
} from '../shared/game/seasonMissions.js';
import {
  passLevelForXp, passItemKey, passReward, PASS_TRACKS, seasonPassFor, type PassReward, type PassTrack, type SeasonPass,
} from '../shared/game/seasonPass.js';

type Statement = ReturnType<D1Database['prepare']>;

export type SeasonPassError =
  | 'no_pass' | 'season_not_started' | 'season_over' | 'invalid_claim' | 'level_locked' | 'premium_required'
  | 'already_owned' | 'already_claimed' | 'not_enough_coins';

export type SeasonPassResult<T = void> = { ok: true; value: T } | { ok: false; error: SeasonPassError };

interface HistoryRow {
  mode: string;
  difficulty_id: string;
  finish_stage: string | null;
  champion: number;
  competition_points: number;
  completed_at: number;
  amulet_goals: unknown;
  amulet_wins: unknown;
  amulet_competitions: unknown;
}

/** Competitions the account completed inside the season, in the shape the missions read. */
export async function loadSeasonMissionRows(db: D1Database, userId: string, season: number): Promise<SeasonMissionRow[]> {
  const bounds = seasonBounds(season);
  const result = await db.prepare(`SELECT mode, difficulty_id, finish_stage, champion, competition_points, completed_at,
      CASE WHEN json_valid(report_json) THEN json_extract(report_json, '$.amulets.goals') END AS amulet_goals,
      CASE WHEN json_valid(report_json) THEN json_extract(report_json, '$.amulets.wins') END AS amulet_wins,
      CASE WHEN json_valid(report_json) THEN json_extract(report_json, '$.amulets.competitions') END AS amulet_competitions
    FROM competition_history WHERE user_id = ? AND completed_at >= ? AND completed_at < ?
      AND COALESCE(CASE WHEN json_valid(report_json) THEN json_extract(report_json, '$.interrupted') END, 0) <> 1`)
    .bind(userId, bounds.start, bounds.end).all<HistoryRow>();
  return result.results.flatMap((row): SeasonMissionRow[] => {
    if (!isRankedDifficulty(row.difficulty_id) || (row.mode !== 'solo' && row.mode !== 'online')) return [];
    const stage: CompetitionFinishStage | null = row.champion === 1 ? 'champion' : isCompetitionFinishStage(row.finish_stage) ? row.finish_stage : null;
    return [{
      mode: row.mode, difficultyId: row.difficulty_id, finishStage: stage, champion: row.champion === 1,
      points: Number(row.competition_points) || 0, completedAt: Number(row.completed_at),
      weight: Math.max(amuletMultiplierFromReport(row.amulet_goals), amuletMultiplierFromReport(row.amulet_wins), amuletMultiplierFromReport(row.amulet_competitions)),
    }];
  });
}

function publicPart(part: SeasonMissionBoardPart) {
  return {
    key: part.period.key,
    start: part.period.start,
    end: part.period.end,
    missions: part.missions.map(status => ({ id: status.mission.id, extra: status.extra, progress: status.progress, target: status.target, done: status.done })),
  };
}

export interface SeasonPassState {
  season: number;
  start: number;
  end: number;
  now: number;
  xp: number;
  level: number;
  premium: boolean;
  claims: { track: PassTrack; level: number }[];
  board: { daily: ReturnType<typeof publicPart>; weekly: ReturnType<typeof publicPart> };
}

/** The viewer's pass for a season, or null when that season has no pass (season 0 or not defined yet). */
export async function loadSeasonPassState(db: D1Database, userId: string, season: number, now = Date.now()): Promise<SeasonPassState | null> {
  const pass = seasonPassFor(season);
  if (!pass || season < SEASON_MISSIONS_FIRST_SEASON || season > currentSeason(now)) return null;
  const bounds = seasonBounds(season);
  const [rows, purchase, claims] = await Promise.all([
    loadSeasonMissionRows(db, userId, season),
    db.prepare('SELECT 1 AS owned FROM season_pass_purchases WHERE season = ? AND user_id = ?').bind(season, userId).first(),
    db.prepare('SELECT track, level FROM season_pass_claims WHERE season = ? AND user_id = ? ORDER BY level ASC').bind(season, userId).all<{ track: PassTrack; level: number }>(),
  ]);
  const premium = Boolean(purchase);
  const xp = seasonMissionXp(season, rows, now, premium);
  const board = seasonMissionBoard(season, rows, now, premium);
  return {
    season, start: bounds.start, end: bounds.end, now, xp,
    level: passLevelForXp(pass, xp),
    premium,
    claims: claims.results,
    board: { daily: publicPart(board.daily), weekly: publicPart(board.weekly) },
  };
}

/** Buys the Imortal track with account coins. Only while the season runs, once per season. */
export async function purchasePassPremium(db: D1Database, userId: string, season: number, now = Date.now(), pass: SeasonPass | null = seasonPassFor(season)): Promise<SeasonPassResult<{ price: number }>> {
  if (!pass) return { ok: false, error: 'no_pass' };
  const bounds = seasonBounds(season);
  if (now < bounds.start) return { ok: false, error: 'season_not_started' };
  if (now >= bounds.end) return { ok: false, error: 'season_over' };
  const owned = await db.prepare('SELECT 1 AS owned FROM season_pass_purchases WHERE season = ? AND user_id = ?').bind(season, userId).first();
  if (owned) return { ok: false, error: 'already_owned' };
  // The debit and the purchase row share one batch: the row is written only when the debit changed a row,
  // and the debit never runs for an account that already owns the track.
  const results = await db.batch([
    db.prepare(`UPDATE user_album SET coins = coins - ?, updated_at = ?
      WHERE user_id = ? AND coins >= ? AND NOT EXISTS (SELECT 1 FROM season_pass_purchases WHERE season = ? AND user_id = ?)`)
      .bind(pass.premiumPrice, now, userId, pass.premiumPrice, season, userId),
    db.prepare(`INSERT OR IGNORE INTO season_pass_purchases (season, user_id, price, purchased_at)
      SELECT ?, ?, ?, ? WHERE changes() = 1`).bind(season, userId, pass.premiumPrice, now),
  ]);
  if (Number(results[0]?.meta?.changes ?? 0) !== 1) return { ok: false, error: 'not_enough_coins' };
  return { ok: true, value: { price: pass.premiumPrice } };
}

/** The statements that grant one reward, each guarded by the claim row still holding this request's token. */
function grantStatements(db: D1Database, userId: string, season: number, track: PassTrack, level: number, token: string, reward: PassReward, now: number): Statement[] {
  const guard = 'EXISTS (SELECT 1 FROM season_pass_claims WHERE season = ? AND user_id = ? AND track = ? AND level = ? AND token = ?)';
  const guardBinds = [season, userId, track, level, token];
  const source = `season-${season}-pass`;
  switch (reward.kind) {
    case 'coins':
      return [db.prepare(`INSERT INTO user_album (user_id, coins, created_at, updated_at)
        SELECT ?, ?, ?, ? WHERE ${guard}
        ON CONFLICT(user_id) DO UPDATE SET coins = user_album.coins + excluded.coins, updated_at = excluded.updated_at`)
        .bind(userId, reward.amount, now, now, ...guardBinds)];
    case 'pack':
    case 'envelope':
      return [db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
        SELECT ?, ?, 1, ? WHERE ${guard}
        ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = user_inventory.quantity + excluded.quantity, updated_at = excluded.updated_at`)
        .bind(userId, passItemKey(reward), now, ...guardBinds)];
    case 'cosmetic': {
      const table = {
        'name-style': ['user_name_styles', 'style_key', 'event_id'],
        'avatar-frame': ['user_frames', 'frame_key', 'event_id'],
        'profile-cover': ['user_covers', 'cover_key', 'source'],
        pitch: ['user_pitches', 'pitch_key', 'event_id'],
        'goal-skin': ['user_goal_skins', 'skin_key', 'event_id'],
        'clash-skin': ['user_clash_skins', 'skin_key', 'event_id'],
        reaction: ['user_reactions', 'reaction_key', 'event_id'],
      }[reward.cosmetic];
      return [db.prepare(`INSERT OR IGNORE INTO ${table[0]} (user_id, ${table[1]}, ${table[2]}, unlocked_at)
        SELECT ?, ?, ?, ? WHERE ${guard}`).bind(userId, reward.key, source, now, ...guardBinds)];
    }
  }
}

/** Collects the reward of one level. Levels reached stay collectable after the season ends. */
export async function claimPassLevel(
  db: D1Database, userId: string, season: number, track: unknown, level: unknown, now = Date.now(),
  pass: SeasonPass | null = seasonPassFor(season),
): Promise<SeasonPassResult<{ reward: PassReward }>> {
  if (!pass) return { ok: false, error: 'no_pass' };
  if (season > currentSeason(now)) return { ok: false, error: 'season_not_started' };
  if (!PASS_TRACKS.includes(track as PassTrack) || typeof level !== 'number') return { ok: false, error: 'invalid_claim' };
  const reward = passReward(pass, track as PassTrack, level);
  if (!reward) return { ok: false, error: 'invalid_claim' };
  const [rows, purchase] = await Promise.all([
    loadSeasonMissionRows(db, userId, season),
    db.prepare('SELECT 1 AS owned FROM season_pass_purchases WHERE season = ? AND user_id = ?').bind(season, userId).first(),
  ]);
  if (passLevelForXp(pass, seasonMissionXp(season, rows, now, Boolean(purchase))) < level) return { ok: false, error: 'level_locked' };
  if (track === 'premium' && !purchase) return { ok: false, error: 'premium_required' };
  const token = crypto.randomUUID();
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO season_pass_claims (season, user_id, track, level, token, claimed_at)
      VALUES (?, ?, ?, ?, ?, ?)`).bind(season, userId, track, level, token, now),
    ...grantStatements(db, userId, season, track as PassTrack, level, token, reward, now),
  ]);
  const stored = await db.prepare('SELECT token FROM season_pass_claims WHERE season = ? AND user_id = ? AND track = ? AND level = ?')
    .bind(season, userId, track, level).first<{ token: string }>();
  return stored?.token === token ? { ok: true, value: { reward } } : { ok: false, error: 'already_claimed' };
}
