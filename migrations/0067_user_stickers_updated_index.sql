-- Leitura incremental do Álbum (GET /api/account/album?since=): lê só as cartas alteradas desde a última sincronização
-- em vez das ~1.000 da conta. O índice leva a consulta direto às linhas novas.
CREATE INDEX IF NOT EXISTS idx_user_stickers_user_updated ON user_stickers(user_id, updated_at);
