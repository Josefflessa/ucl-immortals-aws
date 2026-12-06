/**
 * The ways a player gets hurt. The engine tags every injury with its kind and variant (the line the feed
 * shows already says how it happened), so the narration and the live pitch tell the same story. Replays
 * recorded before the tag existed read the feed line (`injuryKindOf`).
 */

export type InjuryKind = 'contact' | 'aerial' | 'muscle';

export const INJURY_KINDS: readonly InjuryKind[] = ['contact', 'aerial', 'muscle'];

export const INJURY_VARIANTS = {
  /** A rival's challenge on the ground: a hard tackle, a stamp on the foot, a shoulder. */
  contact: ['slide', 'stamp', 'shoulder'],
  /** In the air: heads that meet, a bad landing. */
  aerial: ['heads', 'landing'],
  /** No one touches him: a pulled muscle on a sprint, a stretch for the ball, a foot that gives way. */
  muscle: ['sprint', 'stretch', 'twist'],
} as const satisfies Record<InjuryKind, readonly string[]>;

export type InjuryVariant = (typeof INJURY_VARIANTS)[InjuryKind][number];

export function isInjuryKind(value: unknown): value is InjuryKind {
  return typeof value === 'string' && (INJURY_KINDS as readonly string[]).includes(value);
}

/** Is the variant one of the kind's? (a forced or stale value falls back to a draw) */
export function isInjuryVariantOf(kind: InjuryKind, variant: string | undefined): variant is InjuryVariant {
  return !!variant && (INJURY_VARIANTS[kind] as readonly string[]).includes(variant);
}

/** A variant of the kind, from a [0, 1) draw. */
export function injuryVariantFor(kind: InjuryKind, draw: number): InjuryVariant {
  const list = INJURY_VARIANTS[kind] as readonly InjuryVariant[];
  return list[Math.min(list.length - 1, Math.floor(draw * list.length))];
}

/** The kind of an injury event; old replays carry only the feed line, so it is read for the telltale words. */
export function injuryKindOf(event: { injuryKind?: string; description?: string }): InjuryKind {
  if (isInjuryKind(event.injuryKind)) return event.injuryKind;
  const text = event.description ?? '';
  if (/choque de cabe|dividida a[ée]rea|cai mal/i.test(text)) return 'aerial';
  if (/sozinho|estira|pique|arrancada|coxa|virilha|panturrilha|pisa em falso|acelera|musculat/i.test(text)) return 'muscle';
  return 'contact';
}

/** What the injury is, said on the pitch: the icon and the caption that pop up at the moment. */
export interface InjuryLabel { icon: string; text: string }

export const INJURY_LABELS: { [K in InjuryKind]: Record<(typeof INJURY_VARIANTS)[K][number], InjuryLabel> } = {
  contact: {
    slide: { icon: '🦶', text: 'ENTRADA DURA' },
    stamp: { icon: '🦶', text: 'PISÃO NO PÉ' },
    shoulder: { icon: '💥', text: 'TRANCO' },
  },
  aerial: {
    heads: { icon: '💫', text: 'CHOQUE DE CABEÇAS' },
    landing: { icon: '🦵', text: 'CAIU MAL' },
  },
  muscle: {
    sprint: { icon: '⚡', text: 'LESÃO MUSCULAR' },
    stretch: { icon: '🦵', text: 'ESTIRAMENTO' },
    twist: { icon: '🦶', text: 'TORÇÃO' },
  },
};

export function injuryLabelOf(kind: InjuryKind, variant: InjuryVariant): InjuryLabel {
  return (INJURY_LABELS[kind] as Record<string, InjuryLabel>)[variant] ?? INJURY_LABELS.muscle.sprint;
}
