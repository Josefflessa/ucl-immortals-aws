ALTER TABLE competition_history ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE custom_competition_history ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
CREATE INDEX idx_history_user_favorite_date ON competition_history(user_id, favorite, completed_at DESC);
CREATE INDEX idx_custom_history_user_favorite_date ON custom_competition_history(user_id, favorite, completed_at DESC);
