// What the phone draft board needs to know about the other players of an online room.
import type { Player } from '@shared/game/gameData';

/** One player of the room (me included), with the cards drafted so far. */
export interface DraftSeat {
  id: string;
  name: string;
  crestId?: string | null;
  formationId: string;
  /** One entry per slot of the formation (the starting XI first, then the bench). */
  drafted: readonly (Player | null | undefined)[];
  connected: boolean;
}

/** A pick already made, in the order it happened. */
export interface DraftPick {
  round: number;
  seatId: string;
  playerId: string;
  playerName: string;
  position: string;
  overall: number;
}

/** The card behind a pick, as its owner has it (their Album level and bonuses), not as the viewer's own account would show it. */
export function cardOfPick(seat: DraftSeat | undefined, playerId: string): Player | undefined {
  return seat?.drafted.find(card => card?.id === playerId) ?? undefined;
}

/** How many picks come between the turn on the clock and the viewer's next one (0 = next), or null when they have no turn left. */
export function turnsUntilMine(order: readonly DraftTurn[], myId: string): number | null {
  const index = order.findIndex((turn, i) => i > 0 && turn.seatId === myId);
  return index < 0 ? null : index - 1;
}

/** A turn still to come: whose it is and in which round. */
export interface DraftTurn {
  seatId: string;
  round: number;
}

export interface DraftOnline {
  seats: readonly DraftSeat[];
  myId: string;
  activeId: string;
  /** Every turn still to come (the snake order reverses each round), the one on the clock first. */
  order: readonly DraftTurn[];
  /** Every pick of the room so far, oldest first. */
  history: readonly DraftPick[];
}
