import type { D1Database } from '@cloudflare/workers-types';
import { eventCardStarts, isEventUniqueCard } from '../shared/game/album.js';
import { getAllPlayedMatchResults, type KnockoutBracket, type MatchResult } from '../shared/game/gameEngine.js';
import type { RoomState } from './handlers.js';

export async function recordEventCardStarts(
  db: D1Database, userId: string, campaignKey: string, teamId: string, results: readonly MatchResult[],
  startsMultiplier?: number,
): Promise<void> {
  await recordEventCardStartCounts(db, userId, campaignKey, eventCardStarts(results, teamId, startsMultiplier));
}

export async function recordEventCardStartCounts(
  db: D1Database, userId: string, campaignKey: string, counts: ReadonlyMap<string, number>,
): Promise<void> {
  const starts = Array.from(counts).filter(([id, n]) => isEventUniqueCard(id) && Number.isSafeInteger(n) && n > 0 && n <= 200);
  if (!starts.length) return;
  // D1's transaction and triggers apply only the positive delta. An older save
  // cannot undo progress, and concurrent submissions cannot grant it twice.
  await db.batch(starts.map(([cardId, matches]) => db.prepare(`
    INSERT INTO user_event_card_campaign_matches (user_id, campaign_key, card_id, matches)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, campaign_key, card_id) DO UPDATE SET matches = excluded.matches
    WHERE excluded.matches > user_event_card_campaign_matches.matches
  `).bind(userId, campaignKey, cardId, matches)));
}

export async function recordSoloEventCardStarts(db: D1Database, userId: string, state: Record<string, unknown>): Promise<void> {
  if (typeof state.soloCampaignId !== 'string' || state.soloCampaignId.length > 100) return;
  const team = state.playerTeam as { id?: unknown } | null;
  if (!team || typeof team.id !== 'string' || !Array.isArray(state.leagueResults)) return;
  const results = getAllPlayedMatchResults(state.leagueResults as MatchResult[], state.knockoutBracket as KnockoutBracket | null);
  await recordEventCardStarts(db, userId, `solo:${state.soloCampaignId}`, team.id, results);
}

/** `startsMultiplierByPlayer`: Titularidade em Dobro already spent by each player (room player id to multiplier). */
export async function recordOnlineEventCardStarts(db: D1Database, room: RoomState, startsMultiplierByPlayer?: ReadonlyMap<string, number>): Promise<void> {
  if (room.ruleSet) return; // Modo Personalizado não conta partida de carta de evento
  const results = getAllPlayedMatchResults(room.leagueFixtures.filter(f => f.played && f.result).map(f => f.result!), room.knockoutBracket);
  await Promise.all(room.players.filter(p => p.accountId && p.team).map(p => {
    const multiplier = startsMultiplierByPlayer?.get(p.id) ?? 1;
    return recordEventCardStarts(db, p.accountId!, `online:${room.code}:${room.roomEpoch}`, p.team!.id, results, multiplier);
  }));
}
