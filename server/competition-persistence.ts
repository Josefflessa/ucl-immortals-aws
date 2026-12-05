import type { D1Database } from '@cloudflare/workers-types';
import { computeGroupQualifiedStandings, createKnockoutBracket, generateImmortalReport, getAllPlayedMatchResults, getPlayerSeasonStats, getTeamEffectiveStats, isKnockoutTeamAlive, MIN_MATCHES_FOR_RATING_LEADER } from '../shared/game/gameEngine.js';
import { competitionFinishStage, competitionStagePoints, isRankedDifficulty } from '../shared/game/competitionRanking.js';
import type { MatchResult, PlayerCard, Team } from '../shared/game/gameEngine.js';
import { buildCareerSummary } from '../shared/game/careerSummary.js';
import { completedMissionCount } from '../shared/game/missions.js';
import { ensureAchievementsCurrent, syncAchievements } from './achievements.js';
import { syncEventRewards } from './events.js';
import { syncMainEventCompetitionCredits } from './main-events.js';
import { recordOnlineEventCardStarts } from './event-card-progression.js';
import { eventCardStarts } from '../shared/game/album.js';
import { amuletMultiplier, buildAmuletReport, normalizeAmulets, type AmuletId } from '../shared/game/amulets.js';
import { armedAmuletsUpdateStatement, armedWithout, refundAmulets, spendAmulets } from './inventory.js';
import { buildCardCompetitionCareerStats } from '../shared/game/cardCareerStats.js';
import { buildCompetitionSeasonRows } from '../shared/game/competitionSeasonRows.js';
import { MAIN_EVENTS } from '../shared/game/mainEvents.js';
import { cardCareerStatUpserts } from './card-career-stats.js';
import type { RoomPlayer, RoomState } from './handlers.js';
import { saveCustomHistory } from './custom-history.js';
import { recordOnlineRivalries } from './rivalry.js';

interface PersistenceEnv { DB: D1Database; }

function parseArmed(value: string | null): unknown {
  try { return value ? JSON.parse(value) : null; } catch { return null; }
}

function humanTeams(room: RoomState): Array<{ player: RoomPlayer; team: Team }> {
  return room.players.flatMap(player => player.team ? [{ player, team: player.team }] : []);
}

function teamResults(teamId: string, results: MatchResult[]): MatchResult[] {
  return results.filter(result => result.homeTeamId === teamId || result.awayTeamId === teamId);
}

function teamGoals(teamId: string, result: MatchResult): { scored: number; conceded: number } {
  return result.homeTeamId === teamId
    ? { scored: result.homeGoals, conceded: result.awayGoals }
    : { scored: result.awayGoals, conceded: result.homeGoals };
}

function placementFor(room: RoomState, teamId: string): number | null {
  const index = room.leagueStandings.findIndex(row => row.teamId === teamId);
  return index >= 0 ? index + 1 : null;
}

/**
 * Persists only completed online campaigns. The room is authoritative here:
 * no browser-provided totals are accepted, and public records are marked
 * verified only after this server-side calculation.
 */
export async function persistCompletedCompetition(env: PersistenceEnv, room: RoomState): Promise<void> {
  await persistCompetitionForPlayers(env, room);
}

/** Authoritative elimination check shared by leave handling and persistence. */
export function isEliminatedCompetition(room: RoomState, playerId: string): boolean {
  const player = room.players.find(candidate => candidate.id === playerId);
  if (!player?.team) return false;

  if (room.phase === 'knockout' && room.knockoutBracket) {
    // A player who lost the semifinal can leave while the finalists are still
    // resolving their final. Finalists themselves remain in the competition.
    const final = room.knockoutBracket.final;
    const isFinalist = !!final && (final.homeTeamId === player.team.id || final.awayTeamId === player.team.id);
    return !isFinalist && !isKnockoutTeamAlive(room.knockoutBracket, player.team.id);
  } else if (room.phase === 'league' && room.competitionFormat.id !== 'league' && room.competitionFormat.id !== 'knockout') {
    // The server may not have opened the bracket yet if the host has not
    // advanced. Validate the completed final league/group round and calculate
    // qualification from authoritative standings before accepting the exit.
    const stageRounds = room.competitionFormat.id === 'groups_knockout'
      ? room.competitionFormat.groupRounds
      : room.competitionFormat.leagueRounds;
    const finalRoundFixtures = room.leagueFixtures.filter(fixture => fixture.round === stageRounds);
    if (room.leagueRound !== stageRounds || finalRoundFixtures.length === 0
      || finalRoundFixtures.some(fixture => !fixture.played || !fixture.result)) return false;

    const allTeams = [...humanTeams(room).map(({ team }) => team), ...room.botTeams];
    const standings = room.competitionFormat.id === 'groups_knockout'
      ? computeGroupQualifiedStandings(allTeams, room.leagueFixtures, room.competitionFormat, room.ruleSet?.tablePoints, room.ruleSet?.tableTieBreak)
      : room.leagueStandings;
    const bracket = createKnockoutBracket(standings, room.competitionFormat);
    return !isKnockoutTeamAlive(bracket, player.team.id);
  } else {
    return false;
  }
}

/** Persists an eliminated player's completed run without waiting for the room's champion. */
export async function persistEliminatedCompetition(env: PersistenceEnv, room: RoomState, playerId: string): Promise<void> {
  if (!isEliminatedCompetition(room, playerId)) return;
  await persistCompetitionForPlayers(env, room, playerId, true);
}

/** Saves completed matches before an unfinished room is reset, closed, or cleaned up. */
export async function persistInterruptedCompetition(env: PersistenceEnv, room: RoomState): Promise<void> {
  // Modo Personalizado: competição interrompida não entra nem no histórico das personalizadas.
  if (room.ruleSet || room.phase === 'report' || room.champion) return;
  await persistCompetitionForPlayers(env, room, undefined, true, true);
}

async function persistCompetitionForPlayers(
  env: PersistenceEnv,
  room: RoomState,
  onlyPlayerId?: string,
  partial = false,
  interrupted = false,
): Promise<void> {
  const participants = humanTeams(room).filter(({ player }) => !!player.accountId && (!onlyPlayerId || player.id === onlyPlayerId));
  if (participants.length === 0) return;

  // League results live on their fixtures; knockout legs live in the bracket.
  const leagueResults = room.leagueFixtures
    .filter(fixture => fixture.played && !!fixture.result)
    .map(fixture => fixture.result!);
  const results = getAllPlayedMatchResults(leagueResults, room.knockoutBracket);
  const savedParticipants = interrupted
    ? participants.filter(({ team }) => teamResults(team.id, results).length > 0)
    : participants;
  if (savedParticipants.length === 0) return;
  const sourceKeyForAmulets = `online:${room.code}:${room.roomEpoch}`;
  const accountIds = savedParticipants.map(({ player }) => player.accountId!);
  // One read for every human: the username and the amulets each one applied in the Inventory.
  const profiles = room.ruleSet ? { results: [] } : await env.DB.prepare(`SELECT user_id, username, armed_amulets FROM profiles WHERE user_id IN (${accountIds.map(() => '?').join(',')})`)
    .bind(...accountIds)
    .all<{ user_id: string; username: string; armed_amulets: string | null }>();
  const usernames = new Map(profiles.results.map(profile => [profile.user_id, profile.username]));
  const armedByAccount = new Map(profiles.results.map(profile => [profile.user_id, normalizeAmulets(parseArmed(profile.armed_amulets))]));
  const armedRawByAccount = new Map(profiles.results.map(profile => [profile.user_id, profile.armed_amulets]));
  // Amuletos (docs/design/features/amuletos-de-competicao.md): the ones applied are spent here, before the history, and
  // only the ones that pay. An interrupted competition or one already saved spends nothing. One write per amulet spent.
  const spentAmulets = new Map<string, AmuletId[]>();
  if (!room.ruleSet && isRankedDifficulty(room.difficulty)) {
    try {
      for (const { player, team } of savedParticipants) {
        const armed = armedByAccount.get(player.accountId!) ?? [];
        if (armed.length === 0) continue;
        const eliminated = player.partialReportRequested === true || isEliminatedCompetition(room, player.id);
        if (interrupted && !eliminated) continue;
        const alreadySaved = await env.DB.prepare('SELECT 1 AS saved FROM competition_history WHERE user_id = ? AND source_key = ?')
          .bind(player.accountId, sourceKeyForAmulets).first();
        if (alreadySaved) continue;
        const played = teamResults(team.id, results);
        const spentNow = Date.now();
        const spent = await spendAmulets(env.DB, player.accountId!, armed, {
          difficultyId: room.difficulty,
          goals: played.reduce((sum, result) => sum + teamGoals(team.id, result).scored, 0),
          wins: played.filter(result => result.winner === team.id).length,
          eventStarts: eventCardStarts(results, team.id).size > 0,
          now: spentNow,
        }, spentNow);
        if (spent.length > 0) spentAmulets.set(player.id, spent);
      }
    } catch (error) {
      for (const { player } of savedParticipants) {
        const spent = spentAmulets.get(player.id);
        if (spent?.length) await refundAmulets(env.DB, player.accountId!, spent, Date.now()).catch(refundError => console.error('[amulets] refund failed:', refundError));
      }
      throw error;
    }
  }
  // Modo Personalizado só grava o histórico próprio: nada de evento, ranking, recordes, perfil ou conquistas.
  if (!room.ruleSet) {
    try {
      await recordOnlineEventCardStarts(env.DB, room, new Map(Array.from(spentAmulets, ([playerId, spent]) => [playerId, amuletMultiplier(spent, 'starts')])));
    } catch (error) {
      for (const { player } of savedParticipants) {
        const spent = spentAmulets.get(player.id);
        if (spent?.length) await refundAmulets(env.DB, player.accountId!, spent, Date.now()).catch(refundError => console.error('[amulets] refund failed:', refundError));
      }
      throw error;
    }
  }
  const allTeams = [...humanTeams(room).map(({ team }) => team), ...room.botTeams];
  const allSeasonRows = buildCompetitionSeasonRows(
    allTeams,
    results,
    (playerId, teamId) => getPlayerSeasonStats(playerId, teamId, results),
  ).map(({ pl: card, team, stats }) => ({ card, team, stats }));
  const leader = (metric: 'goals' | 'assists' | 'ratingAvg' | 'saves' | 'tackles') => {
    const minimumPlayed = metric === 'ratingAvg' ? MIN_MATCHES_FOR_RATING_LEADER : 0;
    const minimumValue = metric === 'ratingAvg' ? -Infinity : 0;
    const row = allSeasonRows
      .filter(candidate => candidate.stats.played >= minimumPlayed
        && candidate.stats[metric] > minimumValue
        && (metric !== 'saves' || candidate.stats.played > 0))
      .sort((a, b) => b.stats[metric] - a.stats[metric])[0];
    return row ? {
      player: {
        id: row.card.id,
        shortName: row.card.shortName,
        photoUrl: row.card.photoUrl,
        rarity: row.card.rarity,
      },
      teamName: row.team.name,
      value: row.stats[metric],
      ...(metric === 'ratingAvg' ? { played: row.stats.played } : {}),
    } : null;
  };
  const leaders = {
    topScorer: leader('goals'),
    topRating: leader('ratingAvg'),
    topAssister: leader('assists'),
    topSaver: leader('saves'),
    topTackler: leader('tackles'),
    topCards: (() => {
      const row = allSeasonRows
        .filter(candidate => candidate.stats.yellowCards + candidate.stats.redCards > 0)
        .sort((a, b) => (b.stats.redCards * 10 + b.stats.yellowCards) - (a.stats.redCards * 10 + a.stats.yellowCards))[0];
      return row ? {
        player: {
          id: row.card.id,
          shortName: row.card.shortName,
          photoUrl: row.card.photoUrl,
          rarity: row.card.rarity,
        },
        teamName: row.team.name,
        value: row.stats.redCards * 10 + row.stats.yellowCards,
        yellowCards: row.stats.yellowCards,
        redCards: row.stats.redCards,
      } : null;
    })(),
  };
  const championTeam = allTeams.find(team => team.id === room.champion);
  const championPlayer = room.players.find(player => player.id === room.champion);
  const championName = championTeam?.name ?? championPlayer?.name ?? (room.champion ? 'Campeão' : '');
  const finalResult: MatchResult | undefined = partial ? undefined : room.knockoutBracket?.final?.result;
  const sourceKey = `online:${room.code}:${room.roomEpoch}`;
  const now = Date.now();
  // Snapshot only facts already played at this save point. Eliminated players may be saved
  // before the rest of the room finishes, so later results must not be implied here.
  const participantSummary = humanTeams(room).map(({ player, team }) => {
    const matches = teamResults(team.id, results);
    const wins = matches.filter(result => result.winner === team.id).length;
    const draws = matches.filter(result => result.winner === null).length;
    return {
      name: player.name, teamName: team.name, crestId: team.crestId ?? null,
      games: matches.length, wins, draws, losses: matches.length - wins - draws,
      goals: matches.reduce((sum, result) => sum + teamGoals(team.id, result).scored, 0),
      goalsAgainst: matches.reduce((sum, result) => sum + teamGoals(team.id, result).conceded, 0),
    };
  });

  for (const { player, team } of savedParticipants) {
    const playerPartial = partial || player.partialReportRequested === true;
    const playerEliminated = player.partialReportRequested === true || isEliminatedCompetition(room, player.id);
    const playerInterrupted = interrupted && !playerEliminated;
    const playerRecordEligible = !playerInterrupted && (!playerPartial || playerEliminated);
    const accountId = player.accountId!;
    const existing = room.ruleSet ? null : await env.DB.prepare('SELECT id FROM competition_history WHERE user_id = ? AND source_key = ?')
      .bind(accountId, sourceKey)
      .first<{ id: string }>();
    if (existing) continue;

    const played = teamResults(team.id, results);
    const cardCareerStats = buildCardCompetitionCareerStats(team, played);
    const wins = played.filter(result => result.winner === team.id).length;
    const draws = played.filter(result => result.winner === null).length;
    const losses = Math.max(0, played.length - wins - draws);
    const goals = played.reduce((sum, result) => sum + teamGoals(team.id, result).scored, 0);
    const goalsAgainst = played.reduce((sum, result) => sum + teamGoals(team.id, result).conceded, 0);
    const allPlayers = team.players as PlayerCard[];
    const seasonRows = allSeasonRows.filter(row => row.team.id === team.id);
    const totalAssists = seasonRows.reduce((sum, row) => sum + row.stats.assists, 0);
    const totalSaves = seasonRows.reduce((sum, row) => sum + row.stats.saves, 0);
    const topGoals = seasonRows.filter(row => row.stats.goals > 0).sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const topAssists = seasonRows.filter(row => row.stats.assists > 0).sort((a, b) => b.stats.assists - a.stats.assists)[0];
    const topSaves = seasonRows.filter(row => row.stats.saves > 0).sort((a, b) => b.stats.saves - a.stats.saves)[0];
    const effective = getTeamEffectiveStats(team, {
      playStyle: team.playStyle,
      isKnockout: !!room.knockoutBracket,
      isFinal: !playerPartial,
      isLosing: !playerPartial && room.champion !== team.id,
    });
    const effectiveStatsByPlayerId = Object.fromEntries(team.players.map(card => {
      const stats = effective[card.id];
      return [card.id, {
        overall: Math.round(stats?.overall ?? card.overall),
        pace: Math.round(stats?.pace ?? card.pace),
        shooting: Math.round(stats?.shooting ?? card.shooting),
        passing: Math.round(stats?.passing ?? card.passing),
        dribbling: Math.round(stats?.dribbling ?? card.dribbling),
        defending: Math.round(stats?.defending ?? card.defending),
        physical: Math.round(stats?.physical ?? card.physical),
        vision: Math.round(stats?.vision ?? card.vision),
        composure: Math.round(stats?.composure ?? card.composure),
      }] as const;
    }));
    const effectiveOverallByPlayerId = Object.fromEntries(team.players.map(card => [
      card.id,
      effectiveStatsByPlayerId[card.id].overall,
    ]));
    const topEffective = allPlayers
      .map(card => ({ card, value: effectiveStatsByPlayerId[card.id].overall }))
      .sort((a, b) => b.value - a.value)[0];
    const champion = !playerPartial && room.champion === team.id;
    // Online rooms are server-authoritative: stage and difficulty come from the room itself.
    const computedFinishStage = competitionFinishStage(team.id, playerPartial ? null : room.champion, room.knockoutBracket);
    const finishStage = playerInterrupted ? null : computedFinishStage;
    const competitionPoints = !playerInterrupted && isRankedDifficulty(room.difficulty) ? competitionStagePoints(computedFinishStage, room.difficulty) : 0;
    // Human players in the room (Arena Lotada counts crowded rooms).
    const humanPlayers = humanTeams(room).length;
    const historyId = `cmp_${crypto.randomUUID().replaceAll('-', '')}`;
    const playerFinalResult = !playerPartial && finalResult && (finalResult.homeTeamId === team.id || finalResult.awayTeamId === team.id)
      ? {
          homeTeamId: finalResult.homeTeamId,
          awayTeamId: finalResult.awayTeamId,
          homeGoals: finalResult.homeGoals,
          awayGoals: finalResult.awayGoals,
          winner: finalResult.winner,
        }
      : null;
    const playStyle = finalResult
      ? finalResult.events
        .filter(event => event.type === 'tactic' && event.teamId === team.id && event.tacticAction)
        .sort((a, b) => a.minute - b.minute)
        .at(-1)?.tacticAction ?? team.playStyle
      : team.playStyle;
    const report = {
      version: 1,
      source: 'server',
      games: played.length,
      wins,
      draws,
      losses,
      goals,
      goalsAgainst,
      champion,
      competitionPoints,
      finishStage,
      ...(playerPartial ? { partial: true } : {}),
      ...(playerInterrupted ? { interrupted: true } : {}),
      ...(spentAmulets.has(player.id) ? { amulets: buildAmuletReport(spentAmulets.get(player.id)!) } : {}),
      humanPlayers,
      participants: participantSummary,
      // The XI that started this team's final (events count it); none when it did not play one.
      finalStarterIds: playerFinalResult ? team.players.slice(0, 11).map(card => card.id) : [],
      // Compact facts for the achievements (the match snapshot below is archived later).
      career: buildCareerSummary({
        teamId: team.id,
        leagueResults,
        bracket: room.knockoutBracket,
        leagueStandings: room.competitionFormat.id === 'league' || room.competitionFormat.id === 'league_knockout' ? room.leagueStandings : undefined,
        finalStarters: playerFinalResult ? team.players.slice(0, 11) : [],
        finalChemistry: team.totalChemistry,
        finalCredits: player.points,
        // An older room snapshot cannot prove a no-recruit run.
        reinforcementsUsed: player.reinforcementsUsed ?? 1,
        missionsCompleted: player.missions ? completedMissionCount(player.missions) : 0,
        bets: player.bets,
        humanTeamIds: humanTeams(room).map(entry => entry.team.id).filter(id => id !== team.id),
      }),
      ...(!playerPartial ? { season: {
        topScorer: topGoals ? { playerId: topGoals.card.id, playerName: topGoals.card.shortName, value: topGoals.stats.goals } : null,
        topAssister: topAssists ? { playerId: topAssists.card.id, playerName: topAssists.card.shortName, value: topAssists.stats.assists } : null,
        topSaver: topSaves ? { playerId: topSaves.card.id, playerName: topSaves.card.shortName, value: topSaves.stats.saves } : null,
        highestEffectiveOverall: topEffective ? { playerId: topEffective.card.id, playerName: topEffective.card.shortName, value: topEffective.value } : null,
      } } : {}),
      historySnapshot: {
        version: 1,
        playerTeam: team,
        effectiveStatsByPlayerId,
        effectiveOverallByPlayerId,
        matches: played.map(result => ({
          homeTeamId: result.homeTeamId,
          awayTeamId: result.awayTeamId,
          homeGoals: result.homeGoals,
          awayGoals: result.awayGoals,
          winner: result.winner,
        })),
        championId: playerPartial ? null : room.champion,
        championName: playerPartial ? '' : championName,
        championCrestId: playerPartial ? null : championTeam?.crestId ?? null,
        formatId: room.competitionFormat.id,
        finalResult: playerFinalResult,
        playStyle,
        report: playerPartial ? null : generateImmortalReport(team, results, championName),
        leaders: playerPartial ? {
          topScorer: null,
          topRating: null,
          topAssister: null,
          topSaver: null,
          topTackler: null,
          topCards: null,
        } : leaders,
      },
    };
    if (room.ruleSet) {
      // Idempotente: a chave de origem barra a segunda gravação (eliminado e depois campeão guardam a primeira).
      await saveCustomHistory(env.DB, accountId, {
        mode: 'online', formatId: room.competitionFormat.id, teamName: team.name, crestId: team.crestId ?? null, coachId: team.coachId ?? null,
        champion, finishStage, rules: room.ruleSet, report, sourceKey,
        placement: playerInterrupted ? null : placementFor(room, team.id),
      });
      continue;
    }
    const statements = [env.DB.prepare(`INSERT INTO competition_history
      (id, user_id, mode, difficulty_id, format_id, team_name, crest_id, coach_id, champion, placement, competition_points, finish_stage, report_json, source_key, completed_at)
      VALUES (?, ?, 'online', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(historyId, accountId, room.difficulty, room.competitionFormat.id, team.name, team.crestId ?? null, team.coachId ?? null, champion ? 1 : 0, playerInterrupted ? null : placementFor(room, team.id), competitionPoints, finishStage, JSON.stringify(report), sourceKey, now)
    ];
    if (isRankedDifficulty(room.difficulty)) {
      statements.push(...cardCareerStatUpserts(env.DB, accountId, room.difficulty, cardCareerStats, now));
    }

    const username = usernames.get(accountId) ?? player.name;
    const records: Array<[string, Pick<PlayerCard, 'id' | 'shortName'> & Partial<Pick<PlayerCard, 'photoUrl'>>, number] | null> = playerRecordEligible ? [
      topGoals && topGoals.stats.goals > 0 ? ['goals', topGoals.card, topGoals.stats.goals] : null,
      topAssists && topAssists.stats.assists > 0 ? ['assists', topAssists.card, topAssists.stats.assists] : null,
      topSaves && topSaves.stats.saves > 0 ? ['saves', topSaves.card, topSaves.stats.saves] : null,
      topEffective ? ['effective_overall', topEffective.card, topEffective.value] : null,
    ] : [];
    for (const record of records) {
      if (!record) continue;
      const [category, card, value] = record;
      statements.push(env.DB.prepare(`INSERT INTO competition_records
        (id, competition_id, user_id, category, difficulty_id, player_id, player_name, player_photo_url, value,
         username_snapshot, team_name_snapshot, crest_id_snapshot, mode, format_id, completed_at, player_card_json, verified, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'online', ?, ?, ?, 1, ?)`)
        .bind(`rec_${crypto.randomUUID().replaceAll('-', '')}`, historyId, accountId, category, room.difficulty, card.id,
          card.shortName, card.photoUrl ?? null, value, username, team.name, team.crestId ?? null, room.competitionFormat.id,
          now, JSON.stringify({ ...card, effectiveStats: effectiveStatsByPlayerId[card.id] }), now));
    }

    statements.push(env.DB.prepare(`INSERT INTO profile_stats
      (user_id, competitions_completed, titles, wins, draws, losses, goals, assists, saves, highest_effective_overall, highest_difficulty_id, updated_at)
      VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        competitions_completed = profile_stats.competitions_completed + 1,
        titles = profile_stats.titles + excluded.titles,
        wins = profile_stats.wins + excluded.wins,
        draws = profile_stats.draws + excluded.draws,
        losses = profile_stats.losses + excluded.losses,
        goals = profile_stats.goals + excluded.goals,
        assists = profile_stats.assists + excluded.assists,
        saves = profile_stats.saves + excluded.saves,
        highest_effective_overall = MAX(profile_stats.highest_effective_overall, excluded.highest_effective_overall),
        highest_difficulty_id = CASE WHEN excluded.highest_effective_overall > profile_stats.highest_effective_overall THEN excluded.highest_difficulty_id ELSE profile_stats.highest_difficulty_id END,
        updated_at = excluded.updated_at`)
      .bind(accountId, champion ? 1 : 0, wins, draws, losses, goals, totalAssists, totalSaves, topEffective?.value ?? 0, room.difficulty, now));
    // Make the history row, records, and profile aggregates one idempotent
    // commit. If persistence is retried, the source key skips this whole set.
    try {
      await ensureAchievementsCurrent(env.DB, accountId);
    } catch (error) {
      const spent = spentAmulets.get(player.id);
      if (spent?.length) await refundAmulets(env.DB, accountId, spent, Date.now()).catch(refundError => console.error('[amulets] refund failed:', refundError));
      throw error;
    }
    const spentHere = spentAmulets.get(player.id);
    if (spentHere?.length) {
      statements.push(armedAmuletsUpdateStatement(
        env.DB,
        accountId,
        armedRawByAccount.get(accountId) ?? null,
        armedWithout(armedByAccount.get(accountId) ?? [], spentHere),
      ));
    }
    try {
      await env.DB.batch(statements);
    } catch (error) {
      const spent = spentAmulets.get(player.id);
      if (spent?.length) await refundAmulets(env.DB, accountId, spent, Date.now()).catch(refundError => console.error('[amulets] refund failed:', refundError));
      throw error;
    }
    // What was spent leaves the applied list, the rest stays applied for the next competition.
    // The main-event wallet derives goals only from the authoritative saved report;
    // the ledger key makes this safe when the room persistence is retried.
    await Promise.all(MAIN_EVENTS.map(event => syncMainEventCompetitionCredits(env.DB, accountId, now, event.id)
      .catch(error => console.error(`[main event] credit sync failed for ${event.id}:`, error))));
    // A failed evaluation is retried on the next profile access.
    await syncAchievements(env.DB, accountId).catch(error => console.error('[achievements] evaluation after online save failed:', error));
    await syncEventRewards(env.DB, accountId).catch(error => console.error('[events] evaluation after online save failed:', error));
  }

  if (!partial && !interrupted) {
    const allHumans = humanTeams(room)
      .filter(({ player }) => !!player.accountId)
      .map(({ player, team }) => ({ accountId: player.accountId!, teamId: team.id }));
    await recordOnlineRivalries(env.DB, sourceKeyForAmulets, room.ruleSet ? 'custom' : 'standard', allHumans, results, room.champion ?? null)
      .catch(error => console.error('[rivalry] recording failed:', error));
  }
}
