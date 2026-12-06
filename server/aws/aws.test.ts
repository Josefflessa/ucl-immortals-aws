import { beforeAll, describe, expect, it } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import type { D1Database } from '@cloudflare/workers-types';
import { createTestDatabase } from '../db/pglite-test-db';
import type { PgD1Database } from '../db/pg-d1';
import { evaluateCompetitionEnd } from '../post-competition';
import { lambdaPostCompetition } from './lambda-invoker';
import { run as runAchievements } from '../../lambda/achievements/handler';
import { run as runScheduled } from '../../lambda/scheduled/handler';

let db: PgD1Database;
const d1 = () => db as unknown as D1Database;

const CAREER = {
  version: 1, knockoutLosses: 0, knockoutMatches: 3, shootoutWins: 0, finalWinMargin: 3, finalCleanSheetWin: true,
  hatTricks: 1, bigWins: 2, cleanSheets: 3, assists: 8, leagueMatches: 8, leagueLosses: 0, leaguePosition: 1,
  ownTopScorer: true, finalChemistry: 110, finalPlainXI: true, finalMaxSameNation: 8, finalCredits: 100,
  missionsCompleted: 1, betsWon: 1, exactBets: 0, humanWins: 0, winsBy5: 1, bestWinStreak: 5, bestUnbeatenStreak: 7,
  comebackWins: 1, threeGoalComebackWins: 0, threeScorerMatches: 2, tripleAssistMatches: 0, lateWinningMatches: 1,
  fiveGoalMatches: 2, setPieceGoals: 1, longRangeGoals: 1, headerGoals: 1, counterAttackGoals: 1,
  inMatchPenaltyGoals: 0, noRedCards: true, noReinforcements: true,
};

beforeAll(async () => {
  ({ db } = await createTestDatabase());
  await db.prepare("INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@teste', 1, 1, 1), ('u2', 'u2@teste', 1, 1, 1)").run();
  await db.prepare('INSERT INTO profile_stats (user_id, updated_at) VALUES (?, 1)').bind('u1').run();
  await db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, crest_id, coach_id, champion, report_json, completed_at, competition_points, finish_stage)
    VALUES ('c1', 'u1', 'solo', 'gold', 'league_knockout', 'Time', 'crest-a', 'coach-a', 1, ?, 1001, 12, 'final')`)
    .bind(JSON.stringify({ wins: 8, draws: 2, losses: 1, games: 11, goals: 30, goalsAgainst: 10, career: CAREER })).run();
  await db.prepare('UPDATE profile_stats SET competitions_completed = 1 WHERE user_id = ?').bind('u1').run();
});

describe('Lambdas', () => {
  it('ucl-achievements: avalia, grava e não desbloqueia de novo', async () => {
    const result = await runAchievements(d1(), { userId: 'u1', now: 5000 });
    expect(result.achievementsUnlocked.length).toBeGreaterThan(0);
    expect(result.eventRewards).toMatchObject({ unlocked: expect.any(Array), cardsUnlocked: expect.any(Array), coachesUnlocked: expect.any(Array) });
    expect((await evaluateCompetitionEnd(d1(), 'u1', 6000)).achievementsUnlocked).toEqual([]);
    await expect(runAchievements(d1(), { userId: '' })).rejects.toThrow('userId inválido');
  });

  it('ucl-scheduled: apaga o que venceu e mantém o resto', async () => {
    const now = 10 * 24 * 60 * 60 * 1000;
    await db.prepare("INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) VALUES ('f1', 'u1', 'u2', 'accepted', 1, 1)").run();
    await db.prepare(`INSERT INTO friend_messages (id, friendship_id, sender_id, body, created_at, expires_at) VALUES
      ('m-velha', 'f1', 'u1', 'oi', 1, ${now - 1}), ('m-nova', 'f1', 'u1', 'oi', 1, ${now + 1})`).run();
    await db.prepare(`INSERT INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES
      ('antigo', 5, ${now - 25 * 60 * 60 * 1000}, 0), ('recente', 5, ${now - 1000}, 0), ('bloqueado', 5, ${now - 25 * 60 * 60 * 1000}, ${now + 1000})`).run();
    expect(await runScheduled(d1(), now)).toEqual({ ok: true });
    const messages = await db.prepare('SELECT id FROM friend_messages ORDER BY id').all<{ id: string }>();
    expect(messages.results.map(row => row.id)).toEqual(['m-nova']);
    const limits = await db.prepare('SELECT key FROM auth_rate_limits ORDER BY key').all<{ key: string }>();
    expect(limits.results.map(row => row.key)).toEqual(['bloqueado', 'recente']);
  });
});

describe('Lambda pelo SDK', () => {
  it('lambdaPostCompetition chama a Lambda e, se ela falhar, usa o código local', async () => {
    const lambda = mockClient(LambdaClient);
    const remote = { achievementsUnlocked: [{ id: 'x', level: 1 }], eventRewards: { unlocked: [], cardsUnlocked: [], coachesUnlocked: [] } };
    lambda.on(InvokeCommand, { FunctionName: 'ucl-achievements' }).resolves({ Payload: new TextEncoder().encode(JSON.stringify(remote)) as never });
    const calls: string[] = [];
    const fallback = { evaluate: async () => { calls.push('evaluate-local'); return { achievementsUnlocked: [], eventRewards: remote.eventRewards }; } };
    const runner = lambdaPostCompetition(new LambdaClient({ region: 'us-east-1' }), 'ucl-achievements', fallback);
    expect(await runner.evaluate('u1', 1)).toEqual(remote);
    expect(calls).toEqual([]);
    expect(lambda.commandCalls(InvokeCommand)[0].args[0].input).toMatchObject({ FunctionName: 'ucl-achievements', InvocationType: 'RequestResponse' });

    lambda.on(InvokeCommand).resolves({ FunctionError: 'Unhandled', Payload: new TextEncoder().encode('{"errorMessage":"boom"}') as never });
    await runner.evaluate('u1', 2);
    expect(calls).toEqual(['evaluate-local']);
    lambda.restore();
  });
});
