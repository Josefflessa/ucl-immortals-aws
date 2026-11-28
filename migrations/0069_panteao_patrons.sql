-- Deus patrono do Panteão do Olimpo (shared/game/panteao.ts): escolha única e definitiva da conta.
-- O patrono dá +20% de Ambrosia nas provas do próprio deus, aplicado no momento em que o crédito é gravado.

CREATE TABLE IF NOT EXISTS panteao_patrons (
  user_id TEXT PRIMARY KEY,
  god_id TEXT NOT NULL,
  chosen_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
