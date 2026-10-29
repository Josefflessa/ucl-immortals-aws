/**
 * Dev only: the match harness can play a chosen lance (`#partida?lance=kind/variant/finish`),
 * to check a rare play end to end (narration against the pitch) without waiting for it.
 * In production builds this always returns undefined.
 */
import type { MatchEvent, PlayKind } from '@shared/game/engine/teamModel';
import { duelStylesFor, epicFinishesFor, finishesFor, PLAY_VARIANTS, type FinishStyle, type Outcome, type PlayVariant } from '@shared/game/playVariants';

export type ForcedOutcome = Outcome | 'duel';
export interface ForcedLance { kind: PlayKind; variant: PlayVariant; finish: FinishStyle; outcome: ForcedOutcome }

export function forcedLance(): ForcedLance | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const match = window.location.hash.match(/[?&]lance=([a-z_]+)\/([a-z]+)\/([a-z]+)/);
  if (!match) return null;
  const [, kind, variant, finish] = match as unknown as [string, PlayKind, PlayVariant, FinishStyle];
  if (!(PLAY_VARIANTS[kind] as readonly string[] | undefined)?.includes(variant)) return null;
  const outcomes: ForcedOutcome[] = (['goal', 'save', 'miss'] as const).filter(outcome =>
    [...finishesFor(kind, variant, outcome), ...epicFinishesFor(kind, variant, outcome)].includes(finish),
  );
  if (duelStylesFor(kind, variant).some(style => style === finish)) outcomes.push('duel');
  if (outcomes.length !== 1) return null;
  const outcome = outcomes[0];
  return { kind, variant, finish, outcome };
}

/** The forced variant and finish for this event, when it is the forced lance's kind and outcome. */
export function forcedPlayFor(event: MatchEvent, outcome: ForcedOutcome): { variant: PlayVariant; finish: FinishStyle } | undefined {
  const lance = forcedLance();
  if (!lance || event.play?.kind !== lance.kind || outcome !== lance.outcome) return undefined;
  return { variant: lance.variant, finish: lance.finish };
}
