// The league table as one online viewer may see it while the round is still being watched. A played match of the
// current round whose result is not open to this viewer (isMatchRevealedFor) does not count: its two teams keep the
// numbers they had. Everything else, including every earlier round, counts as always.
import { computeStandings, type LeagueFixture, type StandingsEntry, type Team } from '@shared/game/gameEngine';
import { isMatchRevealedFor } from '@shared/game/onlineReadiness';

type Viewer = { id: string; connected?: boolean; team?: unknown | null };

/** The played matches of `round` that `viewerId` cannot see yet. */
export function hiddenRoundFixtures(
  fixtures: readonly LeagueFixture[],
  round: number,
  viewerId: string | null,
  players: readonly Viewer[],
  pendingIds: readonly string[],
): LeagueFixture[] {
  if (pendingIds.length === 0) return [];
  return fixtures.filter(fixture => fixture.round === round && fixture.played && !!fixture.result
    && !isMatchRevealedFor(viewerId, fixture, [...players], pendingIds));
}

/** The server's table when nothing is hidden, otherwise the table without the hidden matches. */
export function visibleStandings(
  teams: Team[],
  fixtures: readonly LeagueFixture[],
  hidden: readonly LeagueFixture[],
  serverStandings: StandingsEntry[],
  pointsConfig?: { win: number; draw: number; loss: number },
  tieBreak?: 'goalDifference' | 'goalsFor' | 'wins',
): StandingsEntry[] {
  if (hidden.length === 0) return serverStandings;
  return computeStandings(teams, fixtures.filter(fixture => fixture.played && !hidden.includes(fixture)), pointsConfig, tieBreak);
}
