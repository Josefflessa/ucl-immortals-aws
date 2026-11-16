import { describe, expect, it } from 'vitest';
import type { AchievementsPayload } from '../../contexts/AccountContext';
import { ACHIEVEMENTS } from '@shared/game/achievements';
import { achievementRewards, organizeRewards } from './achievementRewardList';

const payloadWith = (levels: number[], claimed: Array<{ id: string; level: number }> = []) => ({
  achievements: levels.map((level, index) => ({ id: ACHIEVEMENTS[index].id, level, unlockedAt: level > 0 ? 1000 + index : null })),
  claimedRewards: claimed,
  rarity: {},
  showcase: [],
}) as unknown as AchievementsPayload;

describe('organizeRewards', () => {
  it('separates claimed from pending and pages the result', () => {
    const rewards = achievementRewards(payloadWith([5, 5, 2], [{ id: ACHIEVEMENTS[0].id, level: 1 }]));
    expect(rewards).toHaveLength(12);
    const pending = organizeRewards(rewards, 'pending', 'all', 0);
    expect(pending.pendingCount).toBe(11);
    expect(pending.doneCount).toBe(1);
    expect(pending.items).toHaveLength(8);
    expect(pending.pageCount).toBe(2);
    expect(organizeRewards(rewards, 'pending', 'all', 1).items).toHaveLength(3);
    expect(organizeRewards(rewards, 'done', 'all', 0).items.every(reward => reward.claimed)).toBe(true);
  });

  it('filters by pack tier and counts tiers inside the current status', () => {
    const rewards = achievementRewards(payloadWith([3, 1]));
    const gold = organizeRewards(rewards, 'pending', 'gold', 0);
    expect(gold.items.map(reward => reward.level)).toEqual([3]);
    expect(gold.tierCounts.get('bronze')).toBe(2);
    expect(gold.tierCounts.has('legendary')).toBe(false);
  });

  it('falls back when the selection empties after claiming', () => {
    const all = payloadWith([2], [{ id: ACHIEVEMENTS[0].id, level: 1 }, { id: ACHIEVEMENTS[0].id, level: 2 }]);
    const view = organizeRewards(achievementRewards(all), 'pending', 'silver', 4);
    expect(view.status).toBe('done');
    expect(view.tier).toBe('silver');
    expect(view.page).toBe(0);
    expect(organizeRewards(achievementRewards(all), 'done', 'gold', 0).tier).toBe('all');
  });

  it('clamps the page and survives an empty account', () => {
    expect(organizeRewards([], 'pending', 'all', 3)).toMatchObject({ page: 0, pageCount: 1, total: 0, items: [] });
    expect(organizeRewards(achievementRewards(payloadWith([1])), 'pending', 'all', 9).page).toBe(0);
  });
});
