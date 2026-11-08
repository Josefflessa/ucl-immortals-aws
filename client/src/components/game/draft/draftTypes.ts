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

/** A turn still to come: whose it is and in which round. */
export interface DraftTurn {
  seatId: string;
  round: number;
}

export interface DraftOnline {
  seats: readonly DraftSeat[];
  myId: string;
  activeId: string;
  /** The turns still to come, the one on the clock first. */
  order: readonly DraftTurn[];
  /** Every pick of the room so far, oldest first. */
  history: readonly DraftPick[];
}
