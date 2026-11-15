-- Reações ganhas (shared/reactions.ts, as que não são das 8 iniciais): prêmio do passe da temporada ou de eventos.
-- A conta guarda as que ganhou, e a escolha das 8 da bandeja continua em profiles.reaction_keys.

CREATE TABLE IF NOT EXISTS user_reactions (
  user_id TEXT NOT NULL,
  reaction_key TEXT NOT NULL,
  -- O evento ou o passe que concedeu.
  event_id TEXT,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, reaction_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
