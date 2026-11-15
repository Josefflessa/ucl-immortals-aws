import { beforeAll, describe, expect, it } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { createTestDatabase } from './pglite-test-db';
import type { PgD1Database } from './pg-d1';
import { evaluateAchievements } from '../../shared/game/achievements';
import { syncAchievements, loadAchievements, loadCareer } from '../achievements';
import { retainRecentCompetitionSnapshots } from '../competition-history-retention';
import { loadCheckpoint, saveCheckpoint } from '../sync-checkpoint';

/** Roda funções reais do servidor contra PostgreSQL e confere com o resultado esperado pelas regras do jogo. */
let db: PgD1Database;
const d1 = () => db as unknown as D1Database;

async function addCompetition(id: string, at: number, extra: Record<string, unknown> = {}) {
  const career = {
    version: 1, knockoutLosses: 0, knockoutMatches: 3, shootoutWins: 0, finalWinMargin: 3, finalCleanSheetWin: true,
    hatTricks: 1, bigWins: 2, cleanSheets: 3, assists: 8, leagueMatches: 8, leagueLosses: 0, leaguePosition: 1,
    ownTopScorer: true, finalChemistry: 110, finalPlainXI: true, finalMaxSameNation: 8, finalCredits: 100,
    missionsCompleted: 1, betsWon: 1, exactBets: 0, humanWins: 0, winsBy5: 1, bestWinStreak: 5, bestUnbeatenStreak: 7,
    comebackWins: 1, threeGoalComebackWins: 0, threeScorerMatches: 2, tripleAssistMatches: 0, lateWinningMatches: 1,
    fiveGoalMatches: 2, setPieceGoals: 1, longRangeGoals: 1, headerGoals: 1, counterAttackGoals: 1,
    inMatchPenaltyGoals: 0, noRedCards: true, noReinforcements: true,
  };
  await db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, crest_id, coach_id, champion, report_json, completed_at, competition_points, finish_stage)
    VALUES (?, 'u1', 'solo', 'gold', 'league_knockout', 'Time', 'crest-a', 'coach-a', 1, ?, ?, 12, 'final')`)
    .bind(id, JSON.stringify({ wins: 8, draws: 2, losses: 1, games: 11, goals: 30, goalsAgainst: 10, career, historySnapshot: { formatId: 'league' }, ...extra }), at).run();
  await db.prepare("INSERT INTO competition_records (id, competition_id, user_id, category, difficulty_id, player_id, player_name, value, username_snapshot, team_name_snapshot, created_at, completed_at) VALUES (?, ?, 'u1', 'goals', 'gold', 'p1', 'P', 15, 'u', 't', ?, ?)")
    .bind(`r-${id}`, id, at, at).run();
  await db.prepare('UPDATE profile_stats SET competitions_completed = competitions_completed + 1 WHERE user_id = ?').bind('u1').run();
}

describe('funções reais do servidor sobre PostgreSQL', () => {
  beforeAll(async () => {
    ({ db } = await createTestDatabase());
    await db.prepare("INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@teste', 1, 1, 1)").run();
    await db.prepare('INSERT INTO profile_stats (user_id, updated_at) VALUES (?, 1)').bind('u1').run();
    for (let i = 0; i < 25; i++) await addCompetition(`c${String(i).padStart(2, '0')}`, 1000 + i);
  });

  it('syncAchievements grava o mesmo que evaluateAchievements e é idempotente', async () => {
    const first = await syncAchievements(d1(), 'u1', 5000);
    expect(first.length).toBeGreaterThan(0);
    const expected = evaluateAchievements(await loadCareer(d1(), 'u1'));
    const stored = await loadAchievements(d1(), 'u1');
    expect(stored.map(({ id, level, progress, detail }) => ({ id, level, progress, detail }))).toEqual(expected);
    expect(await syncAchievements(d1(), 'u1', 6000)).toEqual([]);
  });

  it('checkpoint grava e só reescreve quando a assinatura muda (IS NOT / DO UPDATE ... WHERE)', async () => {
    await saveCheckpoint(d1(), 'u1', 'events', 'sig-1', 10, 'payload-1');
    await saveCheckpoint(d1(), 'u1', 'events', 'sig-1', 20, 'payload-1');
    const row = await db.prepare("SELECT updated_at FROM user_sync_checkpoints WHERE user_id = 'u1'").first<{ updated_at: number }>();
    expect(row?.updated_at).toBe(10);
    await saveCheckpoint(d1(), 'u1', 'events', 'sig-2', 30, 'payload-1');
    expect((await loadCheckpoint(d1(), 'u1', 'events')).signature).toBe('sig-2');
  });

  it('retenção marca como arquivadas as competições além das 20 mais recentes', async () => {
    await retainRecentCompetitionSnapshots(d1(), 'u1');
    const rows = await db.prepare('SELECT id, report_json FROM competition_history WHERE user_id = ? ORDER BY completed_at DESC').bind('u1').all<{ id: string; report_json: string }>();
    const archived = rows.results.filter(r => JSON.parse(r.report_json).snapshotArchived === true && !JSON.parse(r.report_json).historySnapshot);
    expect(rows.results).toHaveLength(25);
    expect(archived.map(r => r.id).sort()).toEqual(['c00', 'c01', 'c02', 'c03', 'c04']);
  });

  it('gatilho de ledger atualiza a carteira do evento', async () => {
    await db.prepare("INSERT INTO main_event_wallets (user_id, event_id, created_at, updated_at) VALUES ('u1', 'e1', 1, 1)").run();
    await db.prepare("INSERT INTO main_event_ledger (user_id, event_id, entry_key, kind, amount, created_at) VALUES ('u1', 'e1', 'k1', 'competition', 7, 50)").run();
    const wallet = await db.prepare("SELECT balance, updated_at FROM main_event_wallets WHERE user_id = 'u1' AND event_id = 'e1'").first<{ balance: number; updated_at: number }>();
    expect(wallet).toEqual({ balance: 7, updated_at: 50 });
  });
});
