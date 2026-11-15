-- Achievement packs are collected on the achievements screen instead of arriving on their own
-- (docs/design/features/conquistas-resgate.md). user_achievement_pack_rewards is now the claim ledger:
-- rows written before this migration were already delivered, so those levels stay collected and every
-- reached level without a row becomes collectable. The token is unique per claim request: the inventory
-- grant of a claim runs only while its own token is the stored one (same pattern as season_pass_claims).
ALTER TABLE user_achievement_pack_rewards ADD COLUMN token TEXT;
