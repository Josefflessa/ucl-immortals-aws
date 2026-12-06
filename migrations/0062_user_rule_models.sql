-- Modo Personalizado: modelos de regras que a pessoa salvou para usar de novo (solo e online).
-- É a única coisa que o modo grava na conta. A competição personalizada não gera histórico, ranking nem recompensa.
CREATE TABLE IF NOT EXISTS user_rule_models (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  rules_json TEXT NOT NULL,
  rules_version INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);
