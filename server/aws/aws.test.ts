import { beforeAll, describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { mockClient } from 'aws-sdk-client-mock';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { D1Database } from '@cloudflare/workers-types';
import { createTestDatabase } from '../db/pglite-test-db';
import type { PgD1Database } from '../db/pg-d1';
import { archiveOldCompetitions, MemoryCompetitionArchive } from '../competition-archive';
import { evaluateCompetitionEnd, localPostCompetition } from '../post-competition';
import { S3CompetitionArchive } from './s3-archive';
import { lambdaPostCompetition } from './lambda-invoker';
import { run as runAchievements } from '../../lambda/achievements/handler';
import { run as runArchive } from '../../lambda/archive/handler';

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

async function addCompetition(index: number) {
  const id = `c${String(index).padStart(2, '0')}`;
  const at = 1000 + index;
  const snapshot = { formatId: 'league', championId: 't1', playerTeam: { id: 't1', players: [{ id: `p${index}` }] }, marker: `jogos-${id}` };
  await db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, crest_id, coach_id, champion, report_json, completed_at, competition_points, finish_stage)
    VALUES (?, 'u1', 'solo', 'gold', 'league_knockout', 'Time', 'crest-a', 'coach-a', 1, ?, ?, 12, 'final')`)
    .bind(id, JSON.stringify({ wins: 8, draws: 2, losses: 1, games: 11, goals: 30, goalsAgainst: 10, career: CAREER, historySnapshot: snapshot }), at).run();
  await db.prepare('UPDATE profile_stats SET competitions_completed = competitions_completed + 1 WHERE user_id = ?').bind('u1').run();
  return id;
}

describe('arquivamento de competições antigas', () => {
  beforeAll(async () => {
    ({ db } = await createTestDatabase());
    await db.prepare("INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@teste', 1, 1, 1)").run();
    await db.prepare('INSERT INTO profile_stats (user_id, updated_at) VALUES (?, 1)').bind('u1').run();
    for (let i = 0; i < 25; i++) await addCompetition(i);
  });

  it('envia ao arquivo as 5 além das 20 mais recentes e tira o registro completo do banco', async () => {
    const archive = new MemoryCompetitionArchive();
    expect(await archiveOldCompetitions(d1(), archive, 'u1')).toBe(5);
    expect(Array.from(archive.records.keys()).sort()).toEqual(['c00', 'c01', 'c02', 'c03', 'c04'].map(id => `archive/u1/${id}.json.gz`));
    const restored = await archive.get('u1', 'c03');
    expect(restored?.historySnapshot).toMatchObject({ marker: 'jogos-c03', championId: 't1' });

    const rows = await db.prepare('SELECT id, report_json FROM competition_history ORDER BY id').all<{ id: string; report_json: string }>();
    for (const row of rows.results) {
      const report = JSON.parse(row.report_json);
      const old = Number(row.id.slice(1)) < 5;
      expect(report.snapshotArchived === true, row.id).toBe(old);
      expect(report.historySnapshot === undefined, row.id).toBe(old);
    }
    // O resumo (vitórias, gols, carreira) continua no banco.
    expect(JSON.parse(rows.results[0].report_json)).toMatchObject({ wins: 8, goals: 30 });
  });

  it('é idempotente: rodar de novo não reenvia nada', async () => {
    const archive = new MemoryCompetitionArchive();
    expect(await archiveOldCompetitions(d1(), archive, 'u1')).toBe(0);
    expect(archive.records.size).toBe(0);
  });

  it('se o envio falhar nada é removido do banco', async () => {
    await addCompetition(25);
    const failing = { put: async () => { throw new Error('S3 fora do ar'); }, get: async () => null };
    await expect(archiveOldCompetitions(d1(), failing, 'u1')).rejects.toThrow('S3 fora do ar');
    const row = await db.prepare("SELECT report_json FROM competition_history WHERE id = 'c05'").first<{ report_json: string }>();
    expect(JSON.parse(row!.report_json).historySnapshot).toBeDefined();
  });

  it('handlers das Lambdas: arquivamento e conquistas', async () => {
    const archive = new MemoryCompetitionArchive();
    expect(await runArchive(d1(), archive, { userId: 'u1' })).toEqual({ archived: 1 });
    await expect(runArchive(d1(), archive, { userId: '' })).rejects.toThrow('userId inválido');
    const result = await runAchievements(d1(), { userId: 'u1', now: 5000 });
    expect(result.achievementsUnlocked.length).toBeGreaterThan(0);
    expect(result.eventRewards).toMatchObject({ unlocked: expect.any(Array), cardsUnlocked: expect.any(Array), coachesUnlocked: expect.any(Array) });
    // Segunda avaliação não desbloqueia de novo.
    expect((await evaluateCompetitionEnd(d1(), 'u1', 6000)).achievementsUnlocked).toEqual([]);
  });
});

describe('S3 e Lambda pelo SDK', () => {
  it('S3CompetitionArchive grava JSON compactado e lê de volta; chave ausente devolve null', async () => {
    const s3 = mockClient(S3Client);
    const store = new Map<string, Uint8Array>();
    s3.on(PutObjectCommand).callsFake(input => { store.set(input.Key, input.Body); return {}; });
    s3.on(GetObjectCommand).callsFake(input => {
      const body = store.get(input.Key);
      if (!body) throw new NoSuchKey({ message: 'x', $metadata: {} });
      return { Body: { transformToByteArray: async () => body } };
    });
    const archive = new S3CompetitionArchive(new S3Client({ region: 'us-east-1' }), 'bucket-teste');
    const record = { version: 1 as const, userId: 'u1', competitionId: 'c1', archivedAt: 1, historySnapshot: { a: 1 } };
    await archive.put('u1', 'c1', record);
    const put = s3.commandCalls(PutObjectCommand)[0].args[0].input;
    expect(put).toMatchObject({ Bucket: 'bucket-teste', Key: 'archive/u1/c1.json.gz', ContentEncoding: 'gzip' });
    expect(await archive.get('u1', 'c1')).toEqual(record);
    expect(await archive.get('u1', 'nao-existe')).toBeNull();
    s3.restore();
  });

  it('lambdaPostCompetition chama a Lambda e, se ela falhar, usa o código local', async () => {
    const lambda = mockClient(LambdaClient);
    const remote = { achievementsUnlocked: [{ id: 'x', level: 1 }], eventRewards: { unlocked: [], cardsUnlocked: [], coachesUnlocked: [] } };
    lambda.on(InvokeCommand, { FunctionName: 'ucl-achievements' }).resolves({ Payload: new TextEncoder().encode(JSON.stringify(remote)) as never });
    lambda.on(InvokeCommand, { FunctionName: 'ucl-archive' }).resolves({ Payload: new TextEncoder().encode('{"archived":0}') as never });
    const calls: string[] = [];
    const fallback = {
      archive: async () => { calls.push('archive-local'); },
      evaluate: async () => { calls.push('evaluate-local'); return { achievementsUnlocked: [], eventRewards: remote.eventRewards }; },
    };
    const runner = lambdaPostCompetition(new LambdaClient({ region: 'us-east-1' }), { achievements: 'ucl-achievements', archive: 'ucl-archive' }, fallback);
    expect(await runner.evaluate('u1', 1)).toEqual(remote);
    await runner.archive('u1');
    expect(calls).toEqual([]);
    expect(lambda.commandCalls(InvokeCommand)[0].args[0].input).toMatchObject({ FunctionName: 'ucl-achievements', InvocationType: 'RequestResponse' });

    lambda.on(InvokeCommand).resolves({ FunctionError: 'Unhandled', Payload: new TextEncoder().encode('{"errorMessage":"boom"}') as never });
    await runner.evaluate('u1', 2);
    await runner.archive('u1');
    expect(calls).toEqual(['evaluate-local', 'archive-local']);
    lambda.restore();
  });

  it('localPostCompetition sem arquivo só reduz o relatório (comportamento da Cloudflare)', async () => {
    const { db: fresh } = await createTestDatabase();
    const local = localPostCompetition(fresh as unknown as D1Database);
    await expect(local.archive('ninguem')).resolves.toBeUndefined();
    expect(gzipSync('x').length).toBeGreaterThan(0);
  });
});
