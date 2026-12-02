import { describe, expect, it } from 'vitest';
import { canPlayDraftPosition, draftSlotIndex, getNeededPositions } from '../engine/draft';
import { PLAYERS, type Player } from '../gameData';
import { seededRandom, withRandomSource } from '../random';
import { createStandardRules } from './types';
import { draftOptionsForRules } from './engine';
import { minimumSquadCost } from './pool';

describe('orçamento ao escolher opções caras', () => {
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
  it('mantém o teto durante a montagem completa', () => {
    const rules = createStandardRules();
    rules.build.overallCap = 975;
    for (let seed = 1; seed <= 20; seed++) withRandomSource(seededRandom(seed), () => {
      const slots: (Player | undefined)[] = Array(13).fill(undefined);
      for (let pick = 0; pick < 13; pick++) {
        const ids = slots.filter((player): player is Player => !!player).map(player => player.id);
        const options = draftOptionsForRules(rules, getNeededPositions('4-3-3', slots), ids);
        const chosen = options.filter(player => draftSlotIndex('4-3-3', slots, player) >= 0).sort((a, b) => b.overall - a.overall)[0];
        expect(chosen).toBeDefined();
        slots[draftSlotIndex('4-3-3', slots, chosen)] = chosen;
      }
      expect(slots.reduce((sum, player) => sum + (player?.overall ?? 0), 0), `seed ${seed}`).toBeLessThanOrEqual(rules.build.overallCap);
    });
  });

  it('considera cartas já escolhidas por outros times sem somá-las ao orçamento próprio', () => {
    const rules = createStandardRules();
    rules.build.overallCap = 975;
    const squads: (Player | undefined)[][] = [Array(13).fill(undefined), Array(13).fill(undefined)];
    withRandomSource(seededRandom(19), () => {
      for (let round = 0; round < 13; round++) for (const slots of squads) {
        const ids = (cards: (Player | undefined)[]) => cards.filter((player): player is Player => !!player).map(player => player.id);
        const own = ids(slots), all = squads.flatMap(ids);
        const choices = draftOptionsForRules(rules, getNeededPositions('4-3-3', slots), all, 0, own);
        const chosen = choices.filter(player => draftSlotIndex('4-3-3', slots, player) >= 0).sort((a, b) => b.overall - a.overall)[0];
        expect(chosen).toBeDefined();
        expect(all).not.toContain(chosen.id);
        slots[draftSlotIndex('4-3-3', slots, chosen)] = chosen;
      }
    });
    for (const slots of squads) expect(slots.reduce((sum, player) => sum + (player?.overall ?? 0), 0)).toBeLessThanOrEqual(975);
  });
});
