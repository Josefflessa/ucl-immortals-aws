-- Modo Personalizado: histórico das competições personalizadas, separado do histórico padrão.
-- Não alimenta ranking, recordes, conquistas, eventos nem estatísticas: só guarda o que a pessoa jogou e com quais regras.
-- Cada linha leva as regras completas (rules_json) e o relatório completo (report_json), sem arquivar as antigas (~14 KB cada).
CREATE TABLE IF NOT EXISTS custom_competition_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('solo', 'online')),
  format_id TEXT NOT NULL,
  team_name TEXT NOT NULL,
  crest_id TEXT,
  coach_id TEXT,
  champion INTEGER NOT NULL DEFAULT 0,
  finish_stage TEXT,
  rules_json TEXT NOT NULL,
  report_json TEXT NOT NULL,
  source_key TEXT NOT NULL,
  completed_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_history_source ON custom_competition_history(user_id, source_key);
CREATE INDEX IF NOT EXISTS idx_custom_history_user_completed ON custom_competition_history(user_id, completed_at DESC, id DESC);
