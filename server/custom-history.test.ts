import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { RULE_PRESETS, botTeamFor, createStandardRules, normalizeRuleSet, presetNameFor } from '../shared/game/ruleset';
import { persistCompletedCompetition } from './competition-persistence';
import type { RoomState } from './handlers';
import { CUSTOM_HISTORY_PAGE_SIZE, customHistoryInsert, listCustomHistory, saveCustomHistory, saveSoloCustomHistory } from './custom-history';

// D1 mínimo sobre node:sqlite (como em rule-models.test.ts), com batch.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type Param = string | number | null;
class Stmt {
  constructor(private readonly db: SqliteDatabase, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new Stmt(this.db, this.sql, params as Param[]); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { const r = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(r.changes) } }; }
  exec() { return this.db.prepare(this.sql).run(...this.params); }
}
function setup() {
  const db = new DatabaseSync(':memory:');
  const dir = join(__dirname, '..', 'migrations');
  for (const file of readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, file), 'utf8'));
  for (const id of ['u1', 'u2']) db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('${id}', '${id}@x', 0, 0, 0)`);
  const d1 = { prepare: (sql: string) => new Stmt(db, sql), batch: async (list: Stmt[]) => { for (const stmt of list) stmt.exec(); return []; } } as unknown as D1Database;
  return { raw: db, d1 };
}
const entry = (sourceKey: string, rules = createStandardRules()) => ({
  mode: 'solo' as const, formatId: 'league', teamName: 'Time', crestId: null, coachId: null, champion: false,
  finishStage: null, rules, report: { games: 3, historySnapshot: { version: 1 } }, sourceKey,
});

describe('histórico das personalizadas', () => {
  it('grava uma vez por chave de origem e lista só as da própria conta', async () => {
    const { d1 } = setup();
    await saveCustomHistory(d1, 'u1', entry('solo:a'));
    await saveCustomHistory(d1, 'u1', entry('solo:a'));
    await saveCustomHistory(d1, 'u2', entry('solo:a'));
    const mine = await listCustomHistory(d1, 'u1', 1);
    expect(mine.total).toBe(1);
    expect(mine.history[0].rules).toMatchObject({ version: expect.any(Number) });
    expect((await listCustomHistory(d1, 'u2', 1)).total).toBe(1);
  });

  it('pagina em 10 e guarda o relatório completo de todas, sem arquivar as antigas', async () => {
    const { d1, raw } = setup();
    const total = 33;
    for (let i = 0; i < total; i += 1) await d1.batch([customHistoryInsert(d1, 'u1', entry(`solo:${i}`), 1000 + i)]);
    const last = await listCustomHistory(d1, 'u1', 99);
    expect(last.total).toBe(total);
    expect(last.pageSize).toBe(CUSTOM_HISTORY_PAGE_SIZE);
    expect(last.page).toBe(Math.ceil(total / CUSTOM_HISTORY_PAGE_SIZE));
    expect(last.history).toHaveLength(total % CUSTOM_HISTORY_PAGE_SIZE);
    const withSnapshot = raw.prepare("SELECT COUNT(*) AS n FROM custom_competition_history WHERE json_type(report_json, '$.historySnapshot') IS NOT NULL").get() as { n: number };
    expect(withSnapshot.n).toBe(total);
  });

  it('filtra e ordena o histórico completo antes da paginação', async () => {
    const { d1, raw } = setup();
    for (let i = 0; i < 14; i++) await d1.batch([customHistoryInsert(d1, 'u1', entry(`solo:filter:${i}`), 1000 + i)]);
    raw.prepare("UPDATE custom_competition_history SET mode = 'online', favorite = 1 WHERE source_key = ?").run('solo:filter:1');
    const filtered = await listCustomHistory(d1, 'u1', 1, null, new URLSearchParams('mode=online&outcome=favorite'));
    expect(filtered.total).toBe(1);
    expect(filtered.history[0].favorite).toBe(1);
    const oldest = await listCustomHistory(d1, 'u1', 1, null, new URLSearchParams('sort=oldest'));
    expect(oldest.history[0].completed_at).toBe(1000);
  });

  it('solo: valida as regras e o corpo, e não deixa as estatísticas de carreira entrarem', async () => {
    const { d1, raw } = setup();
    const body = { ...entry('solo:x'), rules: createStandardRules(), report: { games: 1, cardCareerStats: [{ x: 1 }], career: { a: 1 } } };
    expect(await saveSoloCustomHistory(d1, 'u1', { ...body, rules: { nonsense: true } })).toMatchObject({ ok: false, error: 'invalid_rules' });
    expect(await saveSoloCustomHistory(d1, 'u1', { ...body, sourceKey: '' })).toMatchObject({ ok: false, error: 'invalid_history' });
    expect(await saveSoloCustomHistory(d1, 'u1', body)).toEqual({ ok: true });
    const row = raw.prepare('SELECT report_json FROM custom_competition_history').get() as { report_json: string };
    expect(JSON.parse(row.report_json)).toEqual({ games: 1, finishStage: null });
  });

  it('não toca no histórico padrão, nos perfis nem nos recordes', async () => {
    const { d1, raw } = setup();
    await saveSoloCustomHistory(d1, 'u1', { ...entry('solo:y'), champion: true });
    for (const table of ['competition_history', 'competition_records', 'profile_stats']) {
      expect((raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n).toBe(0);
    }
  });
});

describe('rótulo do modelo no histórico', () => {
  it('reconhece cada modelo pronto depois de ir e voltar do servidor, e chama de própria a regra alterada', () => {
    for (const preset of RULE_PRESETS) {
      const saved = normalizeRuleSet(JSON.parse(JSON.stringify(preset.rules))).rules;
      expect(presetNameFor(saved)).toBe(preset.name);
    }
    const changed = createStandardRules();
    changed.build.vetoes = 11;
    expect(presetNameFor(changed)).toBeNull();
  });
});

describe('online personalizado', () => {
  it('o servidor grava só na tabela das personalizadas, uma vez por jogador com conta, e nada na conta', async () => {
    const { d1, raw } = setup();
    const rules = createStandardRules();
    const team = botTeamFor(rules, 'Meu time');
    const room = {
      code: 'ABCD', roomEpoch: 1, difficulty: 'gold', phase: 'report', champion: team.id, ruleSet: rules, competitionFormat: rules.format,
      players: [{ id: 'p1', name: 'Ana', accountId: 'u1', team, points: 0 }, { id: 'p2', name: 'Visitante', team: botTeamFor(rules, 'Outro'), points: 0 }],
      botTeams: [], leagueFixtures: [], leagueStandings: [], knockoutBracket: null, leagueRound: 0,
    } as unknown as RoomState;
    await persistCompletedCompetition({ DB: d1 }, room);
    await persistCompletedCompetition({ DB: d1 }, room);
    const rows = raw.prepare('SELECT user_id, mode, team_name, champion, source_key FROM custom_competition_history').all();
    expect(rows).toEqual([{ user_id: 'u1', mode: 'online', team_name: 'Meu time', champion: 1, source_key: 'online:ABCD:1' }]);
    const saved = JSON.parse((raw.prepare('SELECT report_json FROM custom_competition_history').get() as { report_json: string }).report_json);
    expect(saved.participants).toEqual([
      expect.objectContaining({ name: 'Ana', teamName: 'Meu time', games: 0, wins: 0, draws: 0, losses: 0 }),
      expect.objectContaining({ name: 'Visitante', teamName: 'Outro', games: 0, wins: 0, draws: 0, losses: 0 }),
    ]);
    for (const table of ['competition_history', 'competition_records', 'profile_stats']) {
      expect((raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n).toBe(0);
    }
  });
});

describe('histórico das personalizadas por temporada', () => {
  it('filtra pela temporada e conta só ela', async () => {
    const { d1 } = setup();
    const { seasonBounds, currentSeason } = await import('../shared/game/seasons');
    const now = seasonBounds(currentSeason());
    await d1.batch([customHistoryInsert(d1, 'u1', entry('a'), now.start + 1000), customHistoryInsert(d1, 'u1', entry('b'), now.start - 1000)]);
    expect((await listCustomHistory(d1, 'u1', 1)).total).toBe(2);
    expect((await listCustomHistory(d1, 'u1', 1, currentSeason())).total).toBe(1);
  });
});

describe('posição na liga das personalizadas', () => {
  it('guarda a posição quando há tabela e devolve vazio quando não há', async () => {
    const { d1 } = setup();
    await saveSoloCustomHistory(d1, 'u1', { ...entry('solo:p'), placement: 3 });
    await saveSoloCustomHistory(d1, 'u1', { ...entry('solo:q') });
    const rows = (await listCustomHistory(d1, 'u1', 1)).history;
    expect(rows.map(row => row.placement).sort()).toEqual([3, null]);
  });
});
