// Ordering "Minhas cartas" by what a card has done in the account's competitions (goals, assists...).
// Pure rules, so the order and the label under each card are tested apart from the screen.
import type { CardCareerStatsView } from '@shared/game/cardCareerStats';

/** A rating from one or two matches says little: below this, a card has no rating to order by. */
export const MIN_MATCHES_FOR_RATING = 5;

export const CARD_STAT_SORTS = [
  { value: 'goals', label: 'Gols' },
  { value: 'assists', label: 'Assistências' },
  { value: 'rating', label: 'Nota média' },
  { value: 'matches', label: 'Partidas' },
  { value: 'tackles', label: 'Desarmes' },
  { value: 'saves', label: 'Defesas' },
] as const;

export type CardStatSort = (typeof CARD_STAT_SORTS)[number]['value'];

export function isCardStatSort(value: string): value is CardStatSort {
  return CARD_STAT_SORTS.some(option => option.value === value);
}

/** The number a card is ordered by, or null when it has none (never played, or too few matches for a rating). */
export function cardStatValue(sort: CardStatSort, stats: CardCareerStatsView | undefined): number | null {
  if (!stats || stats.matchesPlayed <= 0) return null;
  switch (sort) {
    case 'goals': return stats.goals;
    case 'assists': return stats.assists;
    case 'matches': return stats.matchesPlayed;
    case 'tackles': return stats.tackles;
    case 'saves': return stats.saves;
    case 'rating': return stats.matchesPlayed >= MIN_MATCHES_FOR_RATING ? stats.ratingAverage : null;
  }
}

/** Bigger first when descending. A card with no value always goes last, whichever the direction. */
export function compareStatValues(a: number | null, b: number | null, direction: 'asc' | 'desc'): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return direction === 'asc' ? a - b : b - a;
}

const RATING_FORMAT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/** The short text under a card, e.g. "12 gols" or "Nota 7,4". */
export function formatCardStat(sort: CardStatSort, value: number): string {
  const plural = (one: string, many: string) => `${value} ${value === 1 ? one : many}`;
  switch (sort) {
    case 'goals': return plural('gol', 'gols');
    case 'assists': return plural('assistência', 'assistências');
    case 'matches': return plural('partida', 'partidas');
    case 'tackles': return plural('desarme', 'desarmes');
    case 'saves': return plural('defesa', 'defesas');
    case 'rating': return `Nota ${RATING_FORMAT.format(value)}`;
  }
}
