import { describe, expect, it } from 'vitest';
import { SHOWCASE_MAX_ITEMS, type ShowcaseItem } from '../shared/game/achievements';
import { automaticShowcase } from './achievements';

const rarity = { players: 0, percentByAchievement: {} };
const cards = Array.from({ length: 9 }, (_, index) => ({ type: 'card' as const, cardId: `card_${index}`, albumLevel: 1 as const }));

describe('automatic mural', () => {
  it('fills with the best album cards when there is no achievement or record', () => {
    const items = automaticShowcase([], rarity, [], cards);
    expect(items).toHaveLength(SHOWCASE_MAX_ITEMS);
    expect(items.every(item => item.type === 'card')).toBe(true);
    expect((items as Extract<ShowcaseItem, { type: 'card' }>[])[0].cardId).toBe('card_0');
  });

  it('stays empty without anything to show', () => {
    expect(automaticShowcase([], rarity, [])).toEqual([]);
  });
});
