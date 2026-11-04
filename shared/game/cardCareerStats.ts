import type { MatchResult, Team } from './gameEngine';
import { getPlayerSeasonStats, type PlayerSeasonStats } from './engine/tournament';

/** Totals for one exact catalog card during one completed competition. */
export interface CardCareerTotals {
  matchesPlayed: number;
  goals: number;
  assists: number;
  /** Sum of match ratings multiplied by 100, preserving two decimal places. */
  ratingSumCenti: number;
  shots: number;
  shotsOnTarget: number;
  keyPasses: number;
  tackles: number;
  interceptions: number;
  saves: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
}

export interface CardCompetitionCareerStats extends CardCareerTotals {
  cardId: string;
}

export interface CardCareerStatsView extends Omit<CardCareerTotals, 'ratingSumCenti'> {
  /** Null when this card has not appeared in any saved match. */
  ratingAverage: number | null;
}

const CAREER_COUNT_FIELDS = [
  'goals', 'assists', 'shots', 'shotsOnTarget', 'keyPasses', 'tackles', 'interceptions',
  'saves', 'fouls', 'yellowCards', 'redCards',
] as const satisfies ReadonlyArray<keyof CardCareerTotals>;
const ALLOWED_CARD_STAT_FIELDS = new Set<string>(['cardId', 'matchesPlayed', 'ratingSumCenti', ...CAREER_COUNT_FIELDS]);

/** Uses the match engine's established participation and stat attribution rules. */
export function buildCardCompetitionCareerStats(
  team: Pick<Team, 'id' | 'players'>,
  results: readonly MatchResult[],
): CardCompetitionCareerStats[] {
  // A reserve may have played and then been sold during the campaign. Keep
  // those exact card IDs from match statlines as well as the final roster.
  const cardIds = new Set(team.players.map(card => card.id));
  for (const result of results) {
    for (const stat of Object.values(result.playerStats ?? {})) {
      if (stat.teamId === team.id && stat.playerId) cardIds.add(stat.playerId);
    }
  }

  return Array.from(cardIds)
    .map(cardId => ({ cardId, ...totalsFromSeason(getPlayerSeasonStats(cardId, team.id, results)) }))
    .filter(stats => stats.matchesPlayed > 0)
    .sort((a, b) => a.cardId.localeCompare(b.cardId));
}

function totalsFromSeason(stats: PlayerSeasonStats): CardCareerTotals {
  return {
    matchesPlayed: stats.played,
    goals: stats.goals,
    assists: stats.assists,
    ratingSumCenti: Math.round(stats.ratingSum * 100),
    shots: stats.shots,
    shotsOnTarget: stats.shotsOnTarget ?? 0,
    keyPasses: stats.keyPasses ?? 0,
    tackles: stats.tackles,
    interceptions: stats.interceptions ?? 0,
    saves: stats.saves,
    fouls: stats.fouls,
    yellowCards: stats.yellowCards,
    redCards: stats.redCards,
  };
}

/** Validates the compact solo report before its totals are written to D1. */
export function parseCardCompetitionCareerStats(
  value: unknown,
  knownCardIds: ReadonlySet<string>,
): CardCompetitionCareerStats[] | null {
  if (!Array.isArray(value) || value.length > 40) return null;
  const seen = new Set<string>();
  const parsed: CardCompetitionCareerStats[] = [];

  for (const candidate of value) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null;
    const raw = candidate as Record<string, unknown>;
    if (Object.keys(raw).some(key => !ALLOWED_CARD_STAT_FIELDS.has(key))) return null;
    const cardId = raw.cardId;
    if (typeof cardId !== 'string' || cardId.length === 0 || cardId.length > 100
      || !knownCardIds.has(cardId) || seen.has(cardId)) return null;

    const matchesPlayed = raw.matchesPlayed;
    const ratingSumCenti = raw.ratingSumCenti;
    if (!Number.isSafeInteger(matchesPlayed) || (matchesPlayed as number) < 1 || (matchesPlayed as number) > 100
      || !Number.isSafeInteger(ratingSumCenti) || (ratingSumCenti as number) < 0
      || (ratingSumCenti as number) > (matchesPlayed as number) * 1_000) return null;

    const totals: CardCareerTotals = {
      matchesPlayed: matchesPlayed as number,
      ratingSumCenti: ratingSumCenti as number,
      goals: 0, assists: 0, shots: 0, shotsOnTarget: 0, keyPasses: 0,
      tackles: 0, interceptions: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0,
    };
    for (const field of CAREER_COUNT_FIELDS) {
      const count = raw[field];
      if (!Number.isSafeInteger(count) || (count as number) < 0 || (count as number) > 20_000) return null;
      totals[field] = count as number;
    }

    seen.add(cardId);
    parsed.push({ cardId, ...totals });
  }
  return parsed;
}

export function cardCareerStatsView(totals: CardCareerTotals): CardCareerStatsView {
  const { ratingSumCenti, ...counts } = totals;
  return {
    ...counts,
    ratingAverage: totals.matchesPlayed > 0
      ? Number((ratingSumCenti / 100 / totals.matchesPlayed).toFixed(2))
      : null,
  };
}
