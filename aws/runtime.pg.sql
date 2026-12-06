-- Tabelas do servidor Node (não vêm das migrações do D1): storage dos objetos de sala e alarmes.
-- do_storage guarda o checkpoint de cada sala (substitui o storage dos Durable Objects) para a sala
-- sobreviver a um reinício do Node. do_alarms guarda o próximo timer de cada sala.

CREATE TABLE IF NOT EXISTS do_storage (
  object_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value BYTEA NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (object_id, key)
);

CREATE TABLE IF NOT EXISTS do_alarms (
  object_id TEXT PRIMARY KEY,
  at BIGINT NOT NULL
);

-- Migrações do jogo (migrations/*.sql) já aplicadas neste banco. Ver server/node/migrate.ts.
CREATE TABLE IF NOT EXISTS aws_migrations (
  name TEXT PRIMARY KEY,
  applied_at BIGINT NOT NULL
);
