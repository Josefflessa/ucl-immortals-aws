// UCL Immortals — goal screen skins ("Tela de gol" cosmetic).
// The account owns goal skins (won in the season pass or in events) and picks one. The goal screen (client
// components/game/match/GoalCelebration) draws the same skeleton and the same information with every skin and only
// changes the surface (background scene, lettering, plates). The look of each skin lives on the client (same keys);
// this file is what the server needs to grant and validate them. Spec: docs/design/features/skins-da-tela-de-gol.md.

import { ASCENSAO_GODS, ascensaoKey } from './ascensaoCatalog';

export interface GoalSkin {
  key: string;
  name: string;
  /** Account coins to buy it in the shop. Absent when it is only earned. */
  shopPrice?: number;
  /** Earned only in an event or in the season pass; says which. */
  earnedIn?: string;
}

/** The default goal screen: every account has it, it is never bought or stored. */
export const DEFAULT_GOAL_SKIN_KEY = 'default';

export const GOAL_SKINS: readonly GoalSkin[] = [
  { key: 'valhalla-salao', name: 'Salão de Valhalla', earnedIn: 'Passe da Temporada 1, trilha Premium' },
  { key: 'valhalla-fiorde', name: 'Fiorde dos Corvos', earnedIn: 'Passe da Temporada 1, trilha Premium' },
  { key: 'olimpo-trovao', name: 'Trovão do Olimpo', earnedIn: 'Panteão do Olimpo, 10 selos' },
  ...ASCENSAO_GODS.map(god => ({ key: ascensaoKey(god.id), name: god.title, earnedIn: 'Ascensão dos Deuses, nível III' })),
];

export const GOAL_SKIN_BY_KEY = new Map(GOAL_SKINS.map(skin => [skin.key, skin]));

/** A goal skin an account can own (the default one is not stored). */
export function isGoalSkinKey(key: unknown): key is string {
  return typeof key === 'string' && GOAL_SKIN_BY_KEY.has(key);
}
