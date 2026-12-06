// Joining a match that is already being watched: what the replay screen would have on it, minute by minute, if
// it had run from the kick-off with no scene on screen. The replay clock (MatchSimPage) reveals the result's
// events one minute at a time and applies the shots after their scene; this repeats those same rules in one
// pass, so a spectator who arrives at minute 63 starts with the events, the score and the momentum the
// broadcast has at minute 62 and carries on live from there. Presentation only: it reads the result, never
// changes it and never draws randomness.
import type { MatchEvent } from './gameEngine';

export interface ReplayCatchUp {
  /** The events already revealed, in the order the live replay reveals them. */
  events: MatchEvent[];
  homeScore: number;
  awayScore: number;
  /** 0 to 100, 100 = the home side dominates. */
  momentum: number;
  momentumHistory: number[];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** How much a played-out scene moves the momentum bar (the same numbers the live replay uses). */
function sceneMomentumShift(event: MatchEvent, homeTeamId: string): number {
  const home = event.teamId === homeTeamId;
  switch (event.type) {
    case 'goal': return home ? 22 : -22;
    // A save is recorded on the defending side: the attack belongs to the other team, and was stopped.
    case 'save': return home ? 8 : -8;
    case 'miss': return home ? -3 : 3;
    case 'red': return home ? -10 : 10;
    case 'injury': return home ? -4 : 4;
    default: return home ? 5 : -5; // a tackle scene
  }
}

/**
 * @param events the result's events, in recorded order.
 * @param isScene whether an event is played out as a scene (goal, save, miss, red card and the few tackles).
 * @param upToMinute the last minute that is already behind the broadcast. 0 gives the kick-off state.
 */
export function catchUpReplay(
  events: readonly MatchEvent[],
  homeTeamId: string,
  upToMinute: number,
  isScene: (event: MatchEvent, index: number) => boolean,
): ReplayCatchUp {
  const revealed: MatchEvent[] = [];
  let homeScore = 0;
  let awayScore = 0;
  let momentum = 50;
  const momentumHistory = [50];

  for (let minute = 1; minute <= upToMinute; minute += 1) {
    const atMinute = events.flatMap((event, index) => (event.minute === minute ? [{ event, index }] : []));
    if (atMinute.length === 0) {
      momentumHistory.push(momentum);
      continue;
    }
    const scenes = atMinute.filter(({ event, index }) => isScene(event, index));
    // The shootout summary is withheld until the kicks are over (see MatchSimPage): it never joins the feed here.
    const others = atMinute.filter(({ event, index }) => !isScene(event, index) && event.type !== 'penalty');

    if (others.length > 0) {
      revealed.push(...others.map(({ event }) => event));
      const delta = others.reduce((sum, { event }) => sum + (event.type === 'momentum' ? (event.teamId === homeTeamId ? 6 : -6) : 0), 0);
      if (delta !== 0) {
        momentum = clamp(momentum + delta, 5, 95);
        momentumHistory.push(momentum);
      }
    } else if (scenes.length === 0) {
      momentumHistory.push(momentum);
    }

    for (const { event } of scenes) {
      revealed.push(event);
      if (event.type === 'goal') {
        if (event.teamId === homeTeamId) homeScore += 1;
        else awayScore += 1;
      }
      momentum = clamp(momentum + sceneMomentumShift(event, homeTeamId), 0, 100);
      momentumHistory.push(momentum);
    }
  }

  return { events: revealed, homeScore, awayScore, momentum, momentumHistory };
}
