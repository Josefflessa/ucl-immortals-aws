import { beforeAll, describe, expect, it } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, NotFound, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { D1Database } from '@cloudflare/workers-types';
import { createTestDatabase } from '../db/pglite-test-db';
import type { PgD1Database } from '../db/pg-d1';
import { evaluateCompetitionEnd } from '../post-competition';
import { lambdaPostCompetition } from './lambda-invoker';
import { S3BackupStore } from './s3-backup';
import { createHost } from '../node/host';
import { backupKey, buildSnapshot, runDailyBackup, type BackupStore } from '../backup';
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

  it('ucl-scheduled: apaga o que venceu, mantém o resto e grava a foto do dia uma vez só', async () => {
    const now = 10 * 24 * 60 * 60 * 1000;
    await db.prepare("INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at) VALUES ('f1', 'u1', 'u2', 'accepted', 1, 1)").run();
    await db.prepare(`INSERT INTO friend_messages (id, friendship_id, sender_id, body, created_at, expires_at) VALUES
      ('m-velha', 'f1', 'u1', 'oi', 1, ${now - 1}), ('m-nova', 'f1', 'u1', 'oi', 1, ${now + 1})`).run();
    await db.prepare(`INSERT INTO auth_rate_limits (key, failed_count, window_started_at, blocked_until) VALUES
      ('antigo', 5, ${now - 25 * 60 * 60 * 1000}, 0), ('recente', 5, ${now - 1000}, 0), ('bloqueado', 5, ${now - 25 * 60 * 60 * 1000}, ${now + 1000})`).run();
    const store = memoryStore();
    expect(await runScheduled(d1(), now, store)).toEqual({ ok: true, backup: 'created' });
    expect(await runScheduled(d1(), now, store)).toEqual({ ok: true, backup: 'exists' });
    expect(await runScheduled(d1(), now)).toEqual({ ok: true });
    expect([...store.files.keys()]).toEqual(['backups/1970-01-11.json']);
    const messages = await db.prepare('SELECT id FROM friend_messages ORDER BY id').all<{ id: string }>();
    expect(messages.results.map(row => row.id)).toEqual(['m-nova']);
    const limits = await db.prepare('SELECT key FROM auth_rate_limits ORDER BY key').all<{ key: string }>();
    expect(limits.results.map(row => row.key)).toEqual(['bloqueado', 'recente']);
  });
});

function memoryStore() {
  const files = new Map<string, string>();
  const store: BackupStore & { files: Map<string, string> } = {
    files,
    exists: async key => files.has(key),
    put: async (key, body) => { files.set(key, body); },
    latest: async () => { const key = [...files.keys()].sort().at(-1); return key ? { key, body: files.get(key)! } : null; },
  };
  return store;
}

describe('foto diária do jogo', () => {
  it('contém só totais (usuários, competições por modo, títulos, vitórias, gols)', async () => {
    const snapshot = await buildSnapshot(d1(), Date.UTC(2026, 11, 6, 3, 0));
    expect(snapshot).toEqual({ date: '2026-12-06', generatedAt: Date.UTC(2026, 11, 6, 3, 0), users: 2, competitions: { solo: 1 }, titles: 0, wins: 0, goals: 0 });
  });

  it('só o primeiro cron do dia grava; no dia seguinte grava outra', async () => {
    const store = memoryStore();
    const day = Date.UTC(2026, 11, 6, 3, 0);
    expect(await runDailyBackup(d1(), store, day)).toBe('created');
    expect(await runDailyBackup(d1(), store, day + 3 * 60 * 60 * 1000)).toBe('exists');
    expect(await runDailyBackup(d1(), store, day + 24 * 60 * 60 * 1000)).toBe('created');
    expect([...store.files.keys()]).toEqual([backupKey('2026-12-06'), backupKey('2026-12-07')]);
  });

  it('S3BackupStore usa o SDK: existe (HEAD), grava, lista e lê a mais recente', async () => {
    const s3 = mockClient(S3Client);
    const files = new Map<string, string>();
    s3.on(HeadObjectCommand).callsFake(input => { if (!files.has(input.Key)) throw new NotFound({ message: 'x', $metadata: {} }); return {}; });
    s3.on(PutObjectCommand).callsFake(input => { files.set(input.Key, input.Body); return {}; });
    s3.on(ListObjectsV2Command).callsFake(() => ({ Contents: [...files.keys()].map(Key => ({ Key })) }));
    s3.on(GetObjectCommand).callsFake(input => ({ Body: { transformToString: async () => files.get(input.Key) } }));
    const store = new S3BackupStore(new S3Client({ region: 'us-east-1' }), 'bucket-teste');
    expect(await store.latest()).toBeNull();
    expect(await store.exists('backups/2026-12-06.json')).toBe(false);
    await store.put('backups/2026-12-06.json', '{"users":1}');
    await store.put('backups/2026-12-07.json', '{"users":2}');
    expect(await store.exists('backups/2026-12-06.json')).toBe(true);
    expect(await store.latest()).toEqual({ key: 'backups/2026-12-07.json', body: '{"users":2}' });
    expect(s3.commandCalls(PutObjectCommand)[0].args[0].input).toMatchObject({ Bucket: 'bucket-teste', ContentType: 'application/json' });
    s3.restore();
  });
});

describe('rota de leitura da foto na EC2', () => {
  it('GET /api/aws/backup/latest lê a foto mais recente do S3 pelo SDK e devolve 404 sem nenhuma', async () => {
    const s3 = mockClient(S3Client);
    s3.on(ListObjectsV2Command).resolvesOnce({ Contents: [] }).resolves({ Contents: [{ Key: 'backups/2026-12-05.json' }, { Key: 'backups/2026-12-06.json' }] });
    s3.on(GetObjectCommand).callsFake(input => ({ Body: { transformToString: async () => JSON.stringify({ date: input.Key.slice(8, 18), users: 7 }) } }));
    const host = await createHost({ db, storage: 'memory', aws: { backupBucket: 'bucket-teste', s3Client: new S3Client({ region: 'us-east-1' }) } });
    const port = await host.listen(0, '127.0.0.1');
    try {
      expect((await fetch(`http://127.0.0.1:${port}/api/aws/backup/latest`)).status).toBe(404);
      const response = await fetch(`http://127.0.0.1:${port}/api/aws/backup/latest`);
      expect(await response.json()).toEqual({ key: 'backups/2026-12-06.json', date: '2026-12-06', users: 7 });
    } finally {
      await host.close();
      s3.restore();
    }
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
