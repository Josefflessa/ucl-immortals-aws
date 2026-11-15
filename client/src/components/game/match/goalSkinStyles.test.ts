import { describe, expect, it } from 'vitest';
import { DEFAULT_GOAL_SKIN_KEY, GOAL_SKINS, isGoalSkinKey } from '@shared/game/goalSkins';
import { GOAL_SKIN_STYLES, goalSkinStyleFor } from './goalSkinStyles';

describe('skins da tela de gol', () => {
  it('toda skin do catálogo tem o seu visual e todo visual está no catálogo', () => {
    expect(Object.keys(GOAL_SKIN_STYLES).sort()).toEqual(GOAL_SKINS.map(skin => skin.key).sort());
    expect(new Set(GOAL_SKINS.map(skin => skin.key)).size).toBe(GOAL_SKINS.length);
  });

  it('a tela padrão não é uma skin guardada e chave desconhecida volta para ela', () => {
    expect(isGoalSkinKey(DEFAULT_GOAL_SKIN_KEY)).toBe(false);
    expect(goalSkinStyleFor(null)).toBeNull();
    expect(goalSkinStyleFor(undefined)).toBeNull();
    expect(goalSkinStyleFor('nao-existe')).toBeNull();
    expect(goalSkinStyleFor('valhalla-salao')).not.toBeNull();
  });

  it('as skins ganhas no passe não estão à venda', () => {
    for (const skin of GOAL_SKINS) expect(skin.shopPrice).toBeUndefined();
  });
});
