-- Skins do Confronto, a abertura da partida (shared/game/clashSkins.ts): ganhas no passe da temporada ou em mini-eventos.
-- A conta guarda as skins que tem e joga com a que escolheu (profiles.clash_skin_key). Mesmo desenho das skins de tela de gol.

CREATE TABLE IF NOT EXISTS user_clash_skins (
  user_id TEXT NOT NULL,
  skin_key TEXT NOT NULL,
  -- O evento ou o passe que concedeu.
  event_id TEXT,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, skin_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- A skin com que a abertura é desenhada para esta conta (NULL = a abertura padrão).
ALTER TABLE profiles ADD COLUMN clash_skin_key TEXT;
