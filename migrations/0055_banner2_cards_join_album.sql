-- The Banner 2 Únicas joined the general Única pool (2026-11-14): they are regular album stickers now, so the
-- account-exclusive ownership rows the Banner 2 used to write are obsolete. The stickers themselves
-- (user_stickers, with their copies) are untouched, and no page reward is granted retroactively: a page is only
-- checked when a new card of that page arrives.
DELETE FROM user_event_cards WHERE event_id LIKE 'banner-2-%';
