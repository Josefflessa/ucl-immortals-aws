// Whether the player's club can still play a match. Missions only advance by playing, so once a club is out of the
// knockout (or the final has been played) the missions have nothing left to offer and the hub stops showing them.
import { getActiveKnockoutMatches, isKnockoutTeamAlive, type KnockoutBracket } from '@shared/game/gameEngine';

export function canStillPlay(bracket: KnockoutBracket | null, teamId: string | null | undefined): boolean {
  // The league phase (or a viewer with no club) never closes the missions: every round is still to play.
  if (!bracket || !teamId) return true;
  const ties = getActiveKnockoutMatches(bracket);
  const finalPlayed = bracket.currentRound === 'final' && ties.length > 0 && ties.every(tie => tie.played && !!tie.result);
  return !finalPlayed && isKnockoutTeamAlive(bracket, teamId);
}
