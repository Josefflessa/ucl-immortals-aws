-- Recompensa diária com sequência (docs/design/features/recompensa-diaria-sequencia.md).
-- Toda conta começa do zero: user_weekly_pack_claims (migração 0021) fica intacta e não é lida.

CREATE TABLE IF NOT EXISTS user_daily_streak (
  user_id TEXT PRIMARY KEY,
  current_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  -- Data de São Paulo (AAAA-MM-DD) do último resgate.
  last_claim_date TEXT,
  freezes INTEGER NOT NULL DEFAULT 0 CHECK (freezes >= 0),
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Um resgate por dia. O token é único por pedido: o pacote e a sequência só andam enquanto a linha guarda o token do próprio pedido.
CREATE TABLE IF NOT EXISTS user_daily_claims (
  user_id TEXT NOT NULL,
  claim_date TEXT NOT NULL,
  streak INTEGER NOT NULL,
  item_key TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  token TEXT NOT NULL,
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, claim_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
