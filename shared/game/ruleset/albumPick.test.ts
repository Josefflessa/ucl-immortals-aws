import { describe, expect, it, vi } from 'vitest';
import type { Player } from '../gameData';
import type { RuleSet } from './types';
import { getFormation } from '../formationVariants';

const fixtures = vi.hoisted(() => ({ cards: [] as Array<{ id: string; roles: string[] }> }));
vi.mock('./engine', () => ({ poolFor: () => fixtures.cards }));
vi.mock('../engine/draft', async importOriginal => ({
  ...await importOriginal<typeof import('../engine/draft')>(),
  canPlayDraftPosition: (player: { roles: string[] }, role: string) => player.roles.includes(role),
}));

import { autofillAlbumPick } from './albumPick';

describe('preenchimento automático do Álbum', () => {
  it('realoca escolhas automáticas para preencher vagas concorrentes sem mover cartas já escolhidas', () => {
    const formation = getFormation('4-3-3')!;
    const slots = formation.positions.map((position, slot) => ({ role: position.role, slot }));
    const distinct = slots.filter((item, index) => slots.findIndex(other => other.role === item.role) === index).slice(0, 3);
    expect(distinct).toHaveLength(3);
    const [a, b, c] = distinct;
    const card = (id: string, overall: number, roles: string[]) => ({ id, shortName: id, overall, position: roles[0], roles } as unknown as Player);
    const versatile = card('versatile', 99, [a.role, b.role, c.role]);
    const onlyA = card('only-a', 80, [a.role]);
    const sharedBC = card('shared-bc', 90, [b.role, c.role]);
    fixtures.cards = [versatile, onlyA, sharedBC] as unknown as typeof fixtures.cards;
    const fixed = card('fixed', 85, []);
    const draft = Array.from({ length: 13 }, () => fixed as Player | undefined);
    for (const { slot } of distinct) draft[slot] = undefined;

    const result = autofillAlbumPick({ build: { reserves: 2 } } as RuleSet, '4-3-3', draft);
    expect(distinct.map(({ slot }) => result[slot]?.id).sort()).toEqual(['only-a', 'shared-bc', 'versatile']);
    expect(result.every((player, slot) => distinct.some(item => item.slot === slot) || player === fixed)).toBe(true);
  });
});
