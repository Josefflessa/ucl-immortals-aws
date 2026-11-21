// Modelos de regras do Modo Personalizado: a única coisa que o modo grava na conta.
// Custo: listar 1 consulta (até 20 linhas), salvar 1 consulta de contagem + 1 gravação, apagar 1 gravação.
import { MAX_RULE_MODELS, RULE_MODEL_NAME_MAX, normalizeRuleSet, validateRuleSet, type SavedRuleModel } from '../shared/game/ruleset/index.js';

export type RuleModel = SavedRuleModel;

type Row = { id: string; name: string; rules_json: string; created_at: number; updated_at: number };

const MODEL_ID = /^[A-Za-z0-9_-]{6,40}$/;
export const isRuleModelId = (value: unknown): value is string => typeof value === 'string' && MODEL_ID.test(value);

/** Lê um modelo salvo no modo gentil: um modelo antigo nunca deve quebrar nem sumir, só ser ajustado com aviso. */
function toModel(row: Row): RuleModel {
  let raw: unknown = null;
  try { raw = JSON.parse(row.rules_json); } catch { /* modelo ilegível volta ao padrão */ }
  const { rules, adjusted } = normalizeRuleSet(raw);
  return { id: row.id, name: row.name, rules, adjusted, createdAt: Number(row.created_at), updatedAt: Number(row.updated_at) };
}

export async function listRuleModels(db: D1Database, userId: string): Promise<RuleModel[]> {
  const { results } = await db.prepare('SELECT id, name, rules_json, created_at, updated_at FROM user_rule_models WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?')
    .bind(userId, MAX_RULE_MODELS).all<Row>();
  return (results ?? []).map(toModel);
}

export type SaveRuleModelResult =
  | { ok: true; model: RuleModel }
  | { ok: false; error: 'invalid_id' | 'invalid_name' | 'invalid_rules' | 'too_many_models'; message: string };

export async function saveRuleModel(db: D1Database, userId: string, id: unknown, name: unknown, rules: unknown, now = Date.now()): Promise<SaveRuleModelResult> {
  if (!isRuleModelId(id)) return { ok: false, error: 'invalid_id', message: 'Modelo inválido.' };
  const cleanName = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : '';
  if (cleanName.length < 1 || cleanName.length > RULE_MODEL_NAME_MAX) return { ok: false, error: 'invalid_name', message: `O nome deve ter de 1 a ${RULE_MODEL_NAME_MAX} letras.` };
  const checked = validateRuleSet(rules);
  if (checked.errors.length > 0) return { ok: false, error: 'invalid_rules', message: checked.errors[0].message };
  const current = await db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(id = ?), 0) AS mine FROM user_rule_models WHERE user_id = ?')
    .bind(id, userId).first<{ total: number; mine: number }>();
  if (Number(current?.mine ?? 0) === 0 && Number(current?.total ?? 0) >= MAX_RULE_MODELS) {
    return { ok: false, error: 'too_many_models', message: `Você pode guardar até ${MAX_RULE_MODELS} modelos. Apague um para salvar outro.` };
  }
  await db.prepare(`INSERT INTO user_rule_models (user_id, id, name, rules_json, rules_version, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, id) DO UPDATE SET name = excluded.name, rules_json = excluded.rules_json,
      rules_version = excluded.rules_version, updated_at = excluded.updated_at`)
    .bind(userId, id, cleanName, JSON.stringify({ ...checked.rules, pool: { ...checked.rules.pool, albumIds: undefined } }), checked.rules.version, now, now).run();
  return { ok: true, model: { id, name: cleanName, rules: checked.rules, adjusted: [], createdAt: now, updatedAt: now } };
}

export async function deleteRuleModel(db: D1Database, userId: string, id: unknown): Promise<boolean> {
  if (!isRuleModelId(id)) return false;
  await db.prepare('DELETE FROM user_rule_models WHERE user_id = ? AND id = ?').bind(userId, id).run();
  return true;
}
