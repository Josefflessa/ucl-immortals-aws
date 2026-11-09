// The competition's rankings (goals, assists, ratings, keepers, tackles, discipline) as pure functions.
// Every ranking comes out of here, so the screen never depends on the order the players come in, on a stat that
// is missing or NaN, or on the same card being on two teams (bot teams do share cards: the key is team + card).
// There are no tied positions: each category breaks a tie with a cascade of criteria (listed in RULES), and the last
// two (name, then team + card) only make the order deterministic. Position 1, 2, 3, 4... is always unique.
import { MIN_MATCHES_FOR_RATING_LEADER, type PlayerSeasonStats } from '@shared/game/engine/tournament';

export type LeaderCategory = 'goals' | 'assists' | 'ratings' | 'keepers' | 'tackles' | 'cards';
export const LEADER_CATEGORIES: readonly LeaderCategory[] = ['goals', 'assists', 'ratings', 'keepers', 'tackles', 'cards'];

/** What a ranking needs to know about a player: the card, the team it plays for and its season numbers. */
export interface LeaderSubject {
  id: string;
  teamId: string;
  shortName: string;
  position: string;
  stats: Partial<PlayerSeasonStats> | null | undefined;
}

export interface LeaderEntry<T extends LeaderSubject> {
  /** Unique per team and card: the same card can be on two teams. */
  key: string;
  /** 1-based position in the final order, unique in a ranking (there are no ties). */
  rank: number;
  player: T;
  /** The numbers the ranking used, always finite. */
  stats: PlayerSeasonStats;
}

export type Leaderboards<T extends LeaderSubject> = Record<LeaderCategory, LeaderEntry<T>[]>;

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
const amount = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);

/** The season numbers with every field finite and non negative (missing, NaN or negative become 0). */
export function normalizeSeasonStats(raw: Partial<PlayerSeasonStats> | null | undefined): PlayerSeasonStats {
  const played = count(raw?.played);
  const ratingSum = amount(raw?.ratingSum);
  const stored = amount(raw?.ratingAvg);
  const ratingAvg = Math.min(10, stored > 0 ? stored : played > 0 ? ratingSum / played : 0);
  return {
    played,
    goals: count(raw?.goals),
    assists: count(raw?.assists),
    ratingSum,
    ratingAvg: Math.round(ratingAvg * 100) / 100,
    shots: count(raw?.shots),
    shotsOnTarget: count(raw?.shotsOnTarget),
    keyPasses: count(raw?.keyPasses),
    tackles: count(raw?.tackles),
    interceptions: count(raw?.interceptions),
    saves: count(raw?.saves),
    fouls: count(raw?.fouls),
    yellowCards: count(raw?.yellowCards),
    redCards: count(raw?.redCards),
  };
}

interface Rule {
  /** Who can be on the list. */
  eligible: (subject: LeaderSubject, stats: PlayerSeasonStats) => boolean;
  /**
   * The criteria in order, each one a number where HIGHER is better (fewer games is -played). The next criterion is
   * only looked at when every earlier one is equal. Name and then team + card come after these, so the order is
   * always the same whatever order the players arrive in.
   */
  criteria: ((stats: PlayerSeasonStats) => number)[];
}

const rating = (s: PlayerSeasonStats) => Math.round(s.ratingAvg * 100);
const fewerGames = (s: PlayerSeasonStats) => -s.played;

const RULES: Record<LeaderCategory, Rule> = {
  // Goals, then assists, then fewer games (a better rate), then the average rating.
  goals: { eligible: (_, s) => s.goals > 0, criteria: [s => s.goals, s => s.assists, fewerGames, rating] },
  // Assists, then goals, then fewer games, then the average rating.
  assists: { eligible: (_, s) => s.assists > 0, criteria: [s => s.assists, s => s.goals, fewerGames, rating] },
  // Average rating (2 decimals), then MORE games (a steadier rating), then goals + assists.
  ratings: { eligible: (_, s) => s.played >= MIN_MATCHES_FOR_RATING_LEADER && s.ratingAvg > 0, criteria: [rating, s => s.played, s => s.goals + s.assists] },
  // Saves, then more games, then the average rating. Goals conceded are not in the season numbers, so they cannot be used.
  keepers: { eligible: (subject, s) => subject.position === 'GK' && s.played > 0, criteria: [s => s.saves, s => s.played, rating] },
  // Tackles, then fewer games, then the average rating.
  tackles: { eligible: (_, s) => s.tackles > 0, criteria: [s => s.tackles, fewerGames, rating] },
  // Reds first (one red counts more than any number of yellows), then yellows, then fewer games.
  cards: { eligible: (_, s) => s.yellowCards + s.redCards > 0, criteria: [s => s.redCards, s => s.yellowCards, fewerGames] },
};

export const subjectKey = (subject: Pick<LeaderSubject, 'id' | 'teamId'>) => `${subject.teamId}:${subject.id}`;

/** One ranking: filtered, ordered by the category's cascade of criteria and numbered 1, 2, 3... with no ties. */
export function buildLeaderboard<T extends LeaderSubject>(category: LeaderCategory, subjects: readonly T[]): LeaderEntry<T>[] {
  const rule = RULES[category];
  const seen = new Set<string>();
  const entries = subjects.flatMap(player => {
    const key = subjectKey(player);
    if (seen.has(key)) return [];
    seen.add(key);
    const stats = normalizeSeasonStats(player.stats);
    return rule.eligible(player, stats) ? [{ key, player, stats, values: rule.criteria.map(criterion => criterion(stats)) }] : [];
  });
  entries.sort((a, b) => {
    for (let index = 0; index < a.values.length; index++) if (a.values[index] !== b.values[index]) return b.values[index] - a.values[index];
    return a.player.shortName.localeCompare(b.player.shortName, 'pt-BR') || a.key.localeCompare(b.key);
  });
  return entries.map((entry, index) => ({ key: entry.key, rank: index + 1, player: entry.player, stats: entry.stats }));
}

export function buildLeaderboards<T extends LeaderSubject>(subjects: readonly T[]): Leaderboards<T> {
  return {
    goals: buildLeaderboard('goals', subjects),
    assists: buildLeaderboard('assists', subjects),
    ratings: buildLeaderboard('ratings', subjects),
    keepers: buildLeaderboard('keepers', subjects),
    tackles: buildLeaderboard('tackles', subjects),
    cards: buildLeaderboard('cards', subjects),
  };
}

/** Rows shown on the screen: the first `limit`. */
export function visibleEntries<T extends LeaderSubject>(entries: readonly LeaderEntry<T>[], limit = 15): LeaderEntry<T>[] {
  return entries.slice(0, limit);
}

/** The podium is always the first three of the final order (fewer only when there are fewer players); the rest go to the list. */
export function splitPodium<T extends LeaderSubject>(entries: readonly LeaderEntry<T>[]): { podium: LeaderEntry<T>[]; rest: LeaderEntry<T>[] } {
  return { podium: entries.slice(0, 3), rest: entries.slice(3) };
}

/** Your best-placed player, and whether the list on screen already shows him. */
export function bestOfTeam<T extends LeaderSubject>(entries: readonly LeaderEntry<T>[], shown: readonly LeaderEntry<T>[], teamId: string | null | undefined): { entry: LeaderEntry<T>; inList: boolean } | null {
  if (!teamId) return null;
  const entry = entries.find(item => item.player.teamId === teamId);
  if (!entry) return null;
  return { entry, inList: shown.some(item => item.key === entry.key) };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The same words for screen readers, one line per player. */
export function describeStats(category: LeaderCategory, stats: PlayerSeasonStats): string {
  switch (category) {
    case 'goals': return `${stats.goals} ${plural(stats.goals, 'gol', 'gols')}`;
    case 'assists': return `${stats.assists} ${plural(stats.assists, 'assistência', 'assistências')}`;
    case 'ratings': return `nota média ${stats.ratingAvg.toFixed(2)} em ${stats.played} ${plural(stats.played, 'jogo', 'jogos')}`;
    case 'keepers': return `${stats.saves} ${plural(stats.saves, 'defesa', 'defesas')}`;
    case 'tackles': return `${stats.tackles} ${plural(stats.tackles, 'desarme', 'desarmes')}`;
    case 'cards': return `${stats.yellowCards} ${plural(stats.yellowCards, 'amarelo', 'amarelos')} e ${stats.redCards} ${plural(stats.redCards, 'vermelho', 'vermelhos')}`;
  }
}
