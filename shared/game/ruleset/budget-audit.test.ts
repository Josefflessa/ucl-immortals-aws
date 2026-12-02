import { describe, expect, it } from 'vitest';
import { canPlayDraftPosition, draftSlotIndex, getNeededPositions } from '../engine/draft';
import { PLAYERS } from '../gameData';
import { minimumSquadCost } from './pool';

describe('custo mínimo de montagem', () => {
  it('calcula vagas com cartas distintas e identifica quando não há cartas suficientes', () => {
    const keepers = PLAYERS.filter(player => player.position === 'GK').sort((a, b) => a.overall - b.overall).slice(0, 2);
    expect(minimumSquadCost(keepers, ['GK', 'GK'], 0)).toBe(keepers[0].overall + keepers[1].overall);
    expect(minimumSquadCost(keepers.slice(0, 1), ['GK', 'GK'], 0)).toBe(Infinity);
  });

  it('encontra o menor custo mesmo quando posições disputam a mesma carta', () => {
    const template = PLAYERS.find(player => player.position === 'CM')!;
    const cards = [
      { ...template, id: 'multi', position: 'CM' as const, secondaryPositions: ['CB'], overall: 50 },
      { ...template, id: 'mid', position: 'CM' as const, secondaryPositions: [], overall: 60 },
      { ...template, id: 'def', position: 'CB' as const, secondaryPositions: [], overall: 80 },
    ];
    const possible = cards.flatMap(first => cards.filter(second => second.id !== first.id && canPlayDraftPosition(first, 'CM') && canPlayDraftPosition(second, 'CB')).map(second => first.overall + second.overall));
    expect(minimumSquadCost(cards, ['CM', 'CB'], 0)).toBe(Math.min(...possible));
    expect(minimumSquadCost(cards, ['CM', 'CB'], 0)).toBe(110);
  });
});
