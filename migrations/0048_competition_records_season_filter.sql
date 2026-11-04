CREATE INDEX IF NOT EXISTS idx_competition_records_verified_difficulty_completed
  ON competition_records(verified, difficulty_id, completed_at);
