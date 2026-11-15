import { WEEKLY_PACK_REWARDS } from '../shared/game/dailyRewards.js';
import {
  EMPTY_DAILY_STREAK, saoPauloDate, streakAfterClaim, streakDayIndex, streakReward, streakWeek,
  type DailyStreakReward, type DailyStreakState,
} from '../shared/game/dailyStreak.js';

interface StreakRow { current_streak: number; best_streak: number; last_claim_date: string | null; freezes: number }
interface ClaimRow { claim_date: string; item_key: string; claimed_at: number }

export interface DailyRewardsView {
  date: string;
  streak: DailyStreakState;
  claimedToday: boolean;
  /** Sequência que vale hoje: a atual se já resgatou, senão a que o resgate de hoje produziria. */
  todayStreak: number;
  week: number;
  dayIndex: number;
  reward: DailyStreakReward;
  /** Ontem foi resgatado e hoje ainda não. */
  atRisk: boolean;
  /** Dias perdidos que o resgate de hoje cobriria com folga, ou que fariam a sequência cair. */
  missedDays: number;
  willFall: boolean;
  // Campos antigos (`WEEKLY_PACK_REWARDS`), mantidos por uma versão para o app em cache.
  weekStart: string;
  todayIndex: number;
  rewards: typeof WEEKLY_PACK_REWARDS;
  claims: { dayIndex: number; itemKey: string; claimedAt: number }[];
}

export async function loadStreak(db: D1Database, userId: string): Promise<DailyStreakState> {
  const row = await db.prepare('SELECT current_streak, best_streak, last_claim_date, freezes FROM user_daily_streak WHERE user_id = ?')
    .bind(userId).first<StreakRow>();
  return row ? { current: row.current_streak, best: row.best_streak, lastClaimDate: row.last_claim_date, freezes: row.freezes } : EMPTY_DAILY_STREAK;
}

export async function dailyRewardsView(db: D1Database, userId: string, now: number): Promise<DailyRewardsView> {
  const date = saoPauloDate(now);
  const [streak, claim] = await Promise.all([
    loadStreak(db, userId),
    db.prepare('SELECT claim_date, item_key, claimed_at FROM user_daily_claims WHERE user_id = ? AND claim_date = ?').bind(userId, date).first<ClaimRow>(),
  ]);
  const claimedToday = streak.lastClaimDate === date;
  const preview = claimedToday ? null : streakAfterClaim(streak, date);
  const todayStreak = preview ? preview.state.current : streak.current;
  const dayIndex = streakDayIndex(todayStreak);
  const claimedAt = claim?.claimed_at ?? 0;
  return {
    date, streak, claimedToday, todayStreak,
    week: streakWeek(todayStreak),
    dayIndex,
    reward: streakReward(todayStreak),
    atRisk: !claimedToday && streak.current > 0 && !preview?.fell && (preview?.missedDays ?? 0) === 0,
    missedDays: preview?.missedDays ?? 0,
    willFall: preview?.fell ?? false,
    weekStart: date,
    todayIndex: dayIndex,
    rewards: WEEKLY_PACK_REWARDS,
    claims: WEEKLY_PACK_REWARDS.filter(item => item.dayIndex < dayIndex || (claimedToday && item.dayIndex === dayIndex))
      .map(item => ({ dayIndex: item.dayIndex, itemKey: item.itemKey, claimedAt: item.dayIndex === dayIndex ? claimedAt : 0 })),
  };
}

/**
 * Resgata o pacote do dia. O pedido insere a linha do dia com um token novo e só então a sequência e o
 * pacote andam, cada um guardado pelo EXISTS do token. Com a chave (usuário, dia), pedidos repetidos ou
 * concorrentes não pagam duas vezes: o perdedor relê a linha e vê o token alheio.
 */
export async function claimDailyReward(db: D1Database, userId: string, now: number): Promise<{ ok: true; reward: DailyStreakReward } | { ok: false; error: 'already_claimed' }> {
  const date = saoPauloDate(now);
  const streak = await loadStreak(db, userId);
  const result = streakAfterClaim(streak, date);
  if (!result) return { ok: false, error: 'already_claimed' };
  const { state, reward } = result;
  const token = crypto.randomUUID();
  const guard = 'EXISTS (SELECT 1 FROM user_daily_claims WHERE user_id = ? AND claim_date = ? AND token = ?)';
  const guardBinds = [userId, date, token];
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO user_daily_claims (user_id, claim_date, streak, item_key, quantity, token, claimed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(userId, date, state.current, reward.itemKey, reward.quantity, token, now),
    db.prepare(`INSERT INTO user_daily_streak (user_id, current_streak, best_streak, last_claim_date, freezes, updated_at)
      SELECT ?, ?, ?, ?, ?, ? WHERE ${guard}
      ON CONFLICT(user_id) DO UPDATE SET current_streak = excluded.current_streak, best_streak = excluded.best_streak,
        last_claim_date = excluded.last_claim_date, freezes = excluded.freezes, updated_at = excluded.updated_at`)
      .bind(userId, state.current, state.best, date, state.freezes, now, ...guardBinds),
    db.prepare(`INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
      SELECT ?, ?, ?, ? WHERE ${guard}
      ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = user_inventory.quantity + excluded.quantity, updated_at = excluded.updated_at`)
      .bind(userId, reward.itemKey, reward.quantity, now, ...guardBinds),
  ]);
  const stored = await db.prepare('SELECT token FROM user_daily_claims WHERE user_id = ? AND claim_date = ?').bind(userId, date).first<{ token: string }>();
  return stored?.token === token ? { ok: true, reward } : { ok: false, error: 'already_claimed' };
}
