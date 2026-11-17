-- Cancel live trades before removing their offered cards, so no in-flight trade can restore them.
UPDATE album_friend_trades
SET status = 'cancelled', requester_ready = 0, addressee_ready = 0, ready_at = NULL,
    revision = revision + 1, updated_at = unixepoch() * 1000
WHERE status IN ('pending', 'processing')
  AND id IN (
    SELECT trade_id FROM album_friend_trade_items
    WHERE card_id IN ('brasileirao_78081551', 'brasileirao_14242680', 'brasileirao_2000044526', 'brasileirao_76038736')
  );

DELETE FROM user_stickers
WHERE card_id IN ('brasileirao_78081551', 'brasileirao_14242680', 'brasileirao_2000044526', 'brasileirao_76038736');
