import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import type { CardCompetitionCareerStats } from '../shared/game/cardCareerStats.js';
import type { RankedDifficultyId } from '../shared/game/competitionRanking.js';

/**
 * Adds one completed competition to each participating card, inside its history transaction. Only cards already
 * in the account's album count (a user_stickers row, or an event card in user_event_cards, which not every grant
 * mirrors into stickers), checked in the same statement: no extra read.
 */
export function cardCareerStatUpserts(
  db: D1Database,
  userId: string,
  difficultyId: RankedDifficultyId,
  stats: readonly CardCompetitionCareerStats[],
  now: number,
): D1PreparedStatement[] {
  return stats.map(entry => db.prepare(`INSERT INTO player_card_career_stats
    (user_id, card_id, difficulty_id, matches_played, goals, assists, rating_sum_centi, shots,
     shots_on_target, key_passes, tackles, interceptions, saves, fouls, yellow_cards, red_cards, updated_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE EXISTS (SELECT 1 FROM user_stickers WHERE user_id = ? AND card_id = ?)
      OR EXISTS (SELECT 1 FROM user_event_cards WHERE user_id = ? AND card_id = ?)
    ON CONFLICT(user_id, card_id, difficulty_id) DO UPDATE SET
      matches_played = player_card_career_stats.matches_played + excluded.matches_played,
      goals = player_card_career_stats.goals + excluded.goals,
      assists = player_card_career_stats.assists + excluded.assists,
      rating_sum_centi = player_card_career_stats.rating_sum_centi + excluded.rating_sum_centi,
      shots = player_card_career_stats.shots + excluded.shots,
      shots_on_target = player_card_career_stats.shots_on_target + excluded.shots_on_target,
      key_passes = player_card_career_stats.key_passes + excluded.key_passes,
      tackles = player_card_career_stats.tackles + excluded.tackles,
      interceptions = player_card_career_stats.interceptions + excluded.interceptions,
      saves = player_card_career_stats.saves + excluded.saves,
      fouls = player_card_career_stats.fouls + excluded.fouls,
      yellow_cards = player_card_career_stats.yellow_cards + excluded.yellow_cards,
      red_cards = player_card_career_stats.red_cards + excluded.red_cards,
      updated_at = excluded.updated_at`)
    .bind(userId, entry.cardId, difficultyId, entry.matchesPlayed, entry.goals, entry.assists, entry.ratingSumCenti,
      entry.shots, entry.shotsOnTarget, entry.keyPasses, entry.tackles, entry.interceptions, entry.saves, entry.fouls,
      entry.yellowCards, entry.redCards, now, userId, entry.cardId, userId, entry.cardId));
}
