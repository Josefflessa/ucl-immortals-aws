-- Preserve Banner 2's existing guarantee under its current name and add Banner 3's separate pity.
ALTER TABLE user_album RENAME COLUMN weekly_banner_pity TO banner_2_pity;
ALTER TABLE user_album RENAME COLUMN weekly_banner_lock_token TO banner_2_lock_token;
ALTER TABLE user_album RENAME COLUMN weekly_banner_lock_until TO banner_2_lock_until;

ALTER TABLE user_album ADD COLUMN banner_3_pity INTEGER NOT NULL DEFAULT 0
  CHECK (banner_3_pity >= 0 AND banner_3_pity < 40);
ALTER TABLE user_album ADD COLUMN banner_3_lock_token TEXT;
ALTER TABLE user_album ADD COLUMN banner_3_lock_until INTEGER;
