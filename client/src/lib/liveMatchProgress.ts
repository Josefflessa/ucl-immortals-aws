// Where a match that is on screen right now has got to, so someone joining as a spectator can start from the same
// point instead of the kick-off. The replay screen of the person playing registers a reader here; the server asks
// for it only when a spectator arrives (see "match_progress_ask"), so nothing is sent while nobody watches.

export type LiveProgressPhase = 'live' | 'shootout' | 'over';

export interface LiveProgress {
  /** The last minute the broadcast has reached (the replay's own minute). */
  minute: number;
  phase: LiveProgressPhase;
}

/** One key per tie and leg, the same on the player's screen and in the spectator's request. */
export function liveMatchKey(matchId: string, leg?: number): string {
  return `${matchId}|${leg ?? 0}`;
}

/** Id of a league fixture in a progress request; the server builds the same text to find the fixture (handlers.ts, tieOf). */
export function leagueMatchId(round: number, homeTeamId: string, awayTeamId: string): string {
  return `league-${round}-${homeTeamId}-${awayTeamId}`;
}

const readers = new Map<string, () => LiveProgress>();

/** The match screen of a player calls this on mount. Returns the function that unregisters it. */
export function registerLiveMatch(key: string, read: () => LiveProgress): () => void {
  readers.set(key, read);
  return () => { if (readers.get(key) === read) readers.delete(key); };
}

/** null when this device is not showing that match. */
export function readLiveMatch(key: string): LiveProgress | null {
  return readers.get(key)?.() ?? null;
}

/**
 * The minute a spectator's replay starts from, given what the player's screen reported. The replay clock is
 * about to play minute `minute` there, so everything before it is behind the broadcast. A shootout starts after
 * the full time, and a finished or unknown match is watched from the start.
 */
export function spectatorStartMinute(progress: LiveProgress | null, fullTimeMinute: number): number {
  if (!progress) return 0;
  if (progress.phase === 'over') return 0;
  if (progress.phase === 'shootout') return fullTimeMinute;
  return Math.min(Math.max(0, progress.minute - 1), fullTimeMinute);
}
