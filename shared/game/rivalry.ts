export type RivalryKind = 'standard' | 'custom';

export interface RivalryMatchItem {
  myGoals: number;
  theirGoals: number;
  outcome: 'win' | 'draw' | 'loss';
  playedAt: number;
}

export interface RivalrySummary {
  matches: number;
  myWins: number;
  theirWins: number;
  draws: number;
  myGoals: number;
  theirGoals: number;
  competitionsTogether: number;
  myTitles: number;
  theirTitles: number;
  recentMatches: RivalryMatchItem[];
}

export interface RivalrySplit {
  standard: RivalrySummary | null;
  custom: RivalrySummary | null;
}

/** Ordered canonical pair so (A, B) and (B, A) always map to the same row. */
export function canonicalRivalryPair(user1: string, user2: string): { userA: string; userB: string; flipped: boolean } {
  return user1 < user2
    ? { userA: user1, userB: user2, flipped: false }
    : { userA: user2, userB: user1, flipped: true };
}
