import { ALL_UNIQUE_CARDS, PLAYERS, type Player } from './gameData';
import { statKey, type MatchResult, type Team } from './engine/teamModel';
import type { PlayerSeasonStats } from './engine/tournament';

type CompetitionTeam = Pick<Team, 'id' | 'name' | 'players'>;
export type CompetitionSeasonPlayer = Pick<Player, 'id' | 'shortName'>
  & Partial<Pick<Player, 'photoUrl' | 'rarity' | 'position'>>;

export interface CompetitionSeasonRow {
  pl: CompetitionSeasonPlayer;
  team: CompetitionTeam;
  stats: PlayerSeasonStats;
}

const CATALOG_PLAYERS_BY_ID = new Map([...PLAYERS, ...ALL_UNIQUE_CARDS].map(player => [player.id, player]));

/** Include every card that appeared, even if it was later sold or moved off the final roster. */
export function buildCompetitionSeasonRows(
  teams: readonly CompetitionTeam[],
  results: readonly MatchResult[],
  getStats: (playerId: string, teamId: string) => PlayerSeasonStats,
  additionalStatKeys: Iterable<string> = [],
): CompetitionSeasonRow[] {
  const teamsById = new Map(teams.map(team => [team.id, team]));
  const currentPlayersByKey = new Map(teams.flatMap(team => team.players.map(player => [statKey(team.id, player.id), player] as const)));
  const candidates = new Map<string, { playerId: string; teamId: string; playerName?: string }>();
  const addCandidate = (playerId: string, teamId: string, playerName?: string) => {
    const key = statKey(teamId, playerId);
    const previous = candidates.get(key);
    candidates.set(key, { playerId, teamId, playerName: playerName ?? previous?.playerName });
  };

  for (const team of teams) for (const player of team.players) addCandidate(player.id, team.id, player.shortName);
  for (const result of results) {
    for (const stat of Object.values(result.playerStats ?? {})) addCandidate(stat.playerId, stat.teamId, stat.playerName);
  }
  for (const key of Array.from(additionalStatKeys)) {
    const separator = key.indexOf('::');
    if (separator > 0 && separator < key.length - 2) {
      addCandidate(key.slice(separator + 2), key.slice(0, separator));
    }
  }

  const rows: CompetitionSeasonRow[] = [];
  for (const candidate of Array.from(candidates.values())) {
    const team = teamsById.get(candidate.teamId);
    if (!team) continue;
    const key = statKey(candidate.teamId, candidate.playerId);
    const pl = currentPlayersByKey.get(key)
      ?? CATALOG_PLAYERS_BY_ID.get(candidate.playerId)
      ?? { id: candidate.playerId, shortName: candidate.playerName ?? candidate.playerId };
    rows.push({ pl, team, stats: getStats(candidate.playerId, candidate.teamId) });
  }
  return rows;
}
