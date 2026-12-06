import type { D1Database } from '@cloudflare/workers-types';
import type { MatchResult } from '../shared/game/gameEngine.js';
import { canonicalRivalryPair, type RivalryKind, type RivalrySplit, type RivalrySummary } from '../shared/game/rivalry.js';

type StoredMatch = { goalsA: number; goalsB: number; winner: 'a' | 'b' | null; playedAt: number };

const MAX_RECENT = 5;

function parseRecent(raw: unknown): StoredMatch[] {
  if (typeof raw !== 'string') return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(-MAX_RECENT) : [];
  } catch { return []; }
}

function toSummary(r: Record<string, unknown>, flipped: boolean): RivalrySummary | null {
  const matches = Number(r.matches ?? 0);
  const competitionsTogether = Number(r.rooms_together ?? 0);
  if (!matches && !competitionsTogether) return null;
  return {
    matches,
    myWins: Number(flipped ? r.wins_b : r.wins_a),
    theirWins: Number(flipped ? r.wins_a : r.wins_b),
    draws: Number(r.draws ?? 0),
    myGoals: Number(flipped ? r.goals_b : r.goals_a),
    theirGoals: Number(flipped ? r.goals_a : r.goals_b),
    competitionsTogether,
    myTitles: Number(flipped ? r.titles_b : r.titles_a),
    theirTitles: Number(flipped ? r.titles_a : r.titles_b),
    recentMatches: parseRecent(r.last_matches_json).map(m => ({
      myGoals: flipped ? m.goalsB : m.goalsA,
      theirGoals: flipped ? m.goalsA : m.goalsB,
      outcome: m.winner === null ? 'draw' : ((m.winner === 'a') !== flipped ? 'win' : 'loss'),
      playedAt: m.playedAt,
    })),
  };
}

export async function loadRivalry(db: D1Database, viewerId: string, targetId: string): Promise<RivalrySplit | null> {
  if (!viewerId || !targetId || viewerId === targetId) return null;
  const { userA, userB, flipped } = canonicalRivalryPair(viewerId, targetId);
  const { results } = await db.prepare('SELECT * FROM user_rivalries WHERE user_a = ? AND user_b = ?')
    .bind(userA, userB).all<Record<string, unknown>>();
  let standard: RivalrySummary | null = null;
  let custom: RivalrySummary | null = null;
  for (const row of results) {
    if (row.kind === 'custom') custom = toSummary(row, flipped);
    else standard = toSummary(row, flipped);
  }
  return standard || custom ? { standard, custom } : null;
}

export async function recordOnlineRivalries(
  db: D1Database,
  roomKey: string,
  kind: RivalryKind,
  participants: ReadonlyArray<{ accountId: string; teamId: string }>,
  results: readonly MatchResult[],
  championTeamId: string | null,
  now = Date.now(),
): Promise<void> {
  const unique = Array.from(new Map(participants.filter(p => p.accountId).map(p => [p.accountId, p])).values());
  if (unique.length < 2) return;
  const claimed = await db.prepare('INSERT OR IGNORE INTO rivalry_room_ledger (room_key, recorded_at) VALUES (?, ?)').bind(roomKey, now).run();
  if (!claimed.meta.changes) return;

  const stmts = [];
  for (let i = 0; i < unique.length; i += 1) {
    for (let j = i + 1; j < unique.length; j += 1) {
      const { userA, userB, flipped } = canonicalRivalryPair(unique[i].accountId, unique[j].accountId);
      const teamA = flipped ? unique[j].teamId : unique[i].teamId;
      const teamB = flipped ? unique[i].teamId : unique[j].teamId;

      let matches = 0, winsA = 0, winsB = 0, draws = 0, goalsA = 0, goalsB = 0;
      const added: StoredMatch[] = [];
      for (const r of results) {
        const aHome = r.homeTeamId === teamA && r.awayTeamId === teamB;
        const bHome = r.homeTeamId === teamB && r.awayTeamId === teamA;
        if (!aHome && !bHome) continue;
        const gA = aHome ? r.homeGoals : r.awayGoals;
        const gB = aHome ? r.awayGoals : r.homeGoals;
        const winner: 'a' | 'b' | null = r.winner === teamA ? 'a' : r.winner === teamB ? 'b' : null;
        matches += 1; goalsA += gA; goalsB += gB;
        if (winner === 'a') winsA += 1; else if (winner === 'b') winsB += 1; else draws += 1;
        added.push({ goalsA: gA, goalsB: gB, winner, playedAt: now });
      }

      const prev = await db.prepare('SELECT last_matches_json FROM user_rivalries WHERE user_a = ? AND user_b = ? AND kind = ?')
        .bind(userA, userB, kind).first<{ last_matches_json: string }>();
      const recent = JSON.stringify([...parseRecent(prev?.last_matches_json), ...added].slice(-MAX_RECENT));

      stmts.push(db.prepare(`INSERT INTO user_rivalries
        (user_a, user_b, kind, matches, wins_a, wins_b, draws, goals_a, goals_b, rooms_together, titles_a, titles_b, last_matches_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
        ON CONFLICT(user_a, user_b, kind) DO UPDATE SET
          matches = matches + excluded.matches, wins_a = wins_a + excluded.wins_a, wins_b = wins_b + excluded.wins_b,
          draws = draws + excluded.draws, goals_a = goals_a + excluded.goals_a, goals_b = goals_b + excluded.goals_b,
          rooms_together = rooms_together + 1, titles_a = titles_a + excluded.titles_a, titles_b = titles_b + excluded.titles_b,
          last_matches_json = excluded.last_matches_json, updated_at = excluded.updated_at`)
        .bind(userA, userB, kind, matches, winsA, winsB, draws, goalsA, goalsB, championTeamId === teamA ? 1 : 0, championTeamId === teamB ? 1 : 0, recent, now));
    }
  }
  if (stmts.length) await db.batch(stmts);
}
