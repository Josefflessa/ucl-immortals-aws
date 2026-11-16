// UCL Immortals — pure list logic for the achievement rewards tab (which rewards exist, filters, pages).

import { tierForLevel, type AchievementTier } from '@shared/game/achievements';
import type { AchievementsPayload } from '../../contexts/AccountContext';

export const tierOf = (level: number) => tierForLevel(level)!;

export interface AchievementReward {
  id: string;
  level: number;
  claimed: boolean;
  /** When the achievement reached its current level: only known for the highest level. */
  completedAt: number | null;
}

/** Every reward the account has earned (one pack per level reached), highest levels first within each group. */
export function achievementRewards(payload: AchievementsPayload): AchievementReward[] {
  const claimed = new Set(payload.claimedRewards.map(reward => `${reward.id}:${reward.level}`));
  return payload.achievements
    .flatMap(state => Array.from({ length: state.level }, (_, index) => ({
      id: state.id,
      level: index + 1,
      claimed: claimed.has(`${state.id}:${index + 1}`),
      completedAt: index + 1 === state.level ? state.unlockedAt : null,
    })))
    .sort((a, b) => b.level - a.level || (b.completedAt ?? 0) - (a.completedAt ?? 0));
}

export const REWARDS_PAGE_SIZE = 8;
export type RewardStatus = 'pending' | 'done';
export type RewardTierFilter = 'all' | AchievementTier;

/**
 * The slice of rewards the list shows: one status (to claim / claimed), optionally one pack tier, one page.
 * A filter that no longer has anything (everything was just claimed, or the tier emptied) falls back so the
 * list is never left on an empty selection, and the page is clamped to what exists.
 */
export function organizeRewards(rewards: AchievementReward[], status: RewardStatus, tier: RewardTierFilter, page: number, pageSize = REWARDS_PAGE_SIZE) {
  const pendingCount = rewards.filter(reward => !reward.claimed).length;
  const doneCount = rewards.length - pendingCount;
  const activeStatus: RewardStatus = status === 'pending' && pendingCount === 0 && doneCount > 0 ? 'done' : status === 'done' && doneCount === 0 && pendingCount > 0 ? 'pending' : status;
  const inStatus = rewards.filter(reward => reward.claimed === (activeStatus === 'done'));
  const tierCounts = new Map<AchievementTier, number>();
  for (const reward of inStatus) tierCounts.set(tierOf(reward.level), (tierCounts.get(tierOf(reward.level)) ?? 0) + 1);
  const activeTier: RewardTierFilter = tier !== 'all' && !tierCounts.has(tier) ? 'all' : tier;
  const filtered = activeTier === 'all' ? inStatus : inStatus.filter(reward => tierOf(reward.level) === activeTier);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const activePage = Math.min(Math.max(0, page), pageCount - 1);
  return {
    status: activeStatus, tier: activeTier, page: activePage, pageCount, total: filtered.length, pendingCount, doneCount, tierCounts,
    items: filtered.slice(activePage * pageSize, (activePage + 1) * pageSize),
  };
}
