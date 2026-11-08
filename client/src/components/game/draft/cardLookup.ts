import { ALL_UNIQUE_CARDS, PLAYERS, type Player } from '@shared/game/gameData';

const BY_ID = new Map<string, Player>([...PLAYERS, ...ALL_UNIQUE_CARDS].map(player => [player.id, player]));

/** The card behind a draft history entry (which only keeps its id). */
export function cardById(playerId: string): Player | undefined {
  return BY_ID.get(playerId);
}
