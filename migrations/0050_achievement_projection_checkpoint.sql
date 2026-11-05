-- Tracks whether persisted achievement levels have been evaluated through the
-- competition count currently represented by the career projection.
ALTER TABLE profile_stats
  ADD COLUMN achievements_processed_count INTEGER NOT NULL DEFAULT 0;
