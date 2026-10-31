import { describe, expect, it } from 'vitest';
import { ALL_UNIQUE_CARDS, PLAYERS, type Player } from '@shared/game/gameData';
import { applyShopVariant, stripSpecificVariant } from '@shared/game/gameEngine';
import { traitChangeApplied } from './traitChange';

describe('traitChangeApplied', () => {
  const card = PLAYERS[0];

  it('waits until the state has the added trait', () => {
    expect(traitChangeApplied('add', card, 'coringa')).toBe(false);
    expect(traitChangeApplied('add', applyShopVariant(card, 'coringa'), 'coringa')).toBe(true);
  });

  it('waits until the removed trait is gone, keeping the other one of a Única', () => {
    const unique = { ...ALL_UNIQUE_CARDS[0], coringa: true, garcom: true } as Player;
    expect(traitChangeApplied('remove', unique, 'coringa')).toBe(false);
    const after = stripSpecificVariant(unique, 'coringa');
    expect(traitChangeApplied('remove', after, 'coringa')).toBe(true);
    expect(traitChangeApplied('add', after, 'garcom')).toBe(true);
  });

  it('never reports a change for a card that is not in the squad', () => {
    expect(traitChangeApplied('remove', null, 'coringa')).toBe(false);
    expect(traitChangeApplied('add', undefined, 'coringa')).toBe(false);
  });
});
