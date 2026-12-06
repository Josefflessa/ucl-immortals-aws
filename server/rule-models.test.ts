import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MAX_RULE_MODELS, createStandardRules } from '../shared/game/ruleset';
import { deleteRuleModel, listRuleModels, saveRuleModel } from './rule-models';

// D1 mínimo sobre node:sqlite (como em album.test.ts).
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type Param = string | number | null;
class Stmt {
  constructor(private readonly db: SqliteDatabase, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new Stmt(this.db, this.sql, params as Param[]); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { const r = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(r.changes) } }; }
}
function setup() {
  const db = new DatabaseSync(':memory:');
  const dir = join(__dirname, '..', 'migrations');
  for (const file of readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, file), 'utf8'));
  for (const id of ['u1', 'u2']) db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('${id}', '${id}@x', 0, 0, 0)`);
  return { raw: db, d1: { prepare: (sql: string) => new Stmt(db, sql) } as unknown as D1Database };
}

describe('modelos de regras salvos', () => {
  it('salva, lista, atualiza e apaga', async () => {
    const { d1 } = setup();
    const rules = createStandardRules();
    rules.build.vetoes = 10;
    const saved = await saveRuleModel(d1, 'u1', 'modelo_1', '  Meu   modelo ', rules, 100);
    expect(saved.ok).toBe(true);
    const list = await listRuleModels(d1, 'u1');
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Meu modelo');
    expect(list[0].rules.build.vetoes).toBe(10);
    rules.build.vetoes = 2;
    await saveRuleModel(d1, 'u1', 'modelo_1', 'Renomeado', rules, 200);
    const again = await listRuleModels(d1, 'u1');
    expect(again).toHaveLength(1);
    expect(again[0].name).toBe('Renomeado');
    expect(again[0].rules.build.vetoes).toBe(2);
    expect(await deleteRuleModel(d1, 'u1', 'modelo_1')).toBe(true);
    expect(await listRuleModels(d1, 'u1')).toHaveLength(0);
  });

  it('rejeita id, nome e regras inválidos sem gravar nada', async () => {
    const { d1, raw } = setup();
    const rules = createStandardRules();
    expect((await saveRuleModel(d1, 'u1', 'x', 'Nome', rules)).ok).toBe(false);
    expect((await saveRuleModel(d1, 'u1', 'modelo_ok', '   ', rules)).ok).toBe(false);
    expect((await saveRuleModel(d1, 'u1', 'modelo_ok', 'a'.repeat(41), rules)).ok).toBe(false);
    rules.build.vetoes = 101;
    const bad = await saveRuleModel(d1, 'u1', 'modelo_ok', 'Nome', rules);
    expect(bad.ok).toBe(false);
    expect(await saveRuleModel(d1, 'u1', 'modelo_ok', 'Nome', { lixo: true })).toMatchObject({ ok: false, error: 'invalid_rules' });
    expect(raw.prepare('SELECT COUNT(*) AS n FROM user_rule_models').get()).toEqual({ n: 0 });
  });

  it('limita a 20 modelos mas deixa editar um existente', async () => {
    const { d1 } = setup();
    const rules = createStandardRules();
    for (let i = 0; i < MAX_RULE_MODELS; i++) expect((await saveRuleModel(d1, 'u1', `modelo_${String(i).padStart(2, '0')}`, `M${i}`, rules)).ok).toBe(true);
    expect(await saveRuleModel(d1, 'u1', 'modelo_extra', 'Extra', rules)).toMatchObject({ ok: false, error: 'too_many_models' });
    expect((await saveRuleModel(d1, 'u1', 'modelo_00', 'Editado', rules)).ok).toBe(true);
    expect((await saveRuleModel(d1, 'u2', 'modelo_extra', 'Outra conta', rules)).ok).toBe(true);
    expect(await listRuleModels(d1, 'u1')).toHaveLength(MAX_RULE_MODELS);
  });

  it('isola contas e ajusta modelo antigo com aviso em vez de quebrar', async () => {
    const { d1, raw } = setup();
    await saveRuleModel(d1, 'u1', 'modelo_1', 'Meu', createStandardRules());
    expect(await listRuleModels(d1, 'u2')).toHaveLength(0);
    expect(await deleteRuleModel(d1, 'u2', 'modelo_1')).toBe(true);
    expect(await listRuleModels(d1, 'u1')).toHaveLength(1);
    raw.exec(`UPDATE user_rule_models SET rules_json = '{"build":{"vetoes":999}}' WHERE id = 'modelo_1'`);
    const [model] = await listRuleModels(d1, 'u1');
    expect(model.rules.build.vetoes).toBe(100);
    expect(model.adjusted.length).toBeGreaterThan(0);
  });
});
