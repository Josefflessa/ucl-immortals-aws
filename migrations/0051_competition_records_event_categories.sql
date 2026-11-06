-- Event progress reads only goals and assists for each competition.
CREATE INDEX IF NOT EXISTS idx_competition_records_comp_category_value
  ON competition_records(competition_id, category, value);
