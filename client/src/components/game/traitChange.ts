// UCL Immortals — has a Turbinar/Remover purchase reached the authoritative state yet?
// The shop flow waits for this before playing the ceremony; it never decides the outcome.
import type { Player } from '@shared/game/gameData';

export type TraitChangeKind = 'add' | 'remove';

/** True once `player` (from state) shows the trait added or gone. */
export function traitChangeApplied(kind: TraitChangeKind, player: Player | null | undefined, traitKey: string): boolean {
  if (!player) return false;
  const has = !!(player as unknown as Record<string, unknown>)[traitKey];
  return kind === 'add' ? has : !has;
}
