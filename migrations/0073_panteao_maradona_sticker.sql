-- A Única de Maradona (marco do Panteão) era liberada só em user_event_cards, sem figurinha: no álbum aparecia "conquistada", sem nível.
-- Cria a figurinha de quem já a ganhou, como os outros prêmios de evento (copia aplicada, ★1).
INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at)
SELECT user_id, card_id, 1, 0, unlocked_at, unlocked_at
FROM user_event_cards
WHERE card_id = 'maradona_olimpo_unico'
ON CONFLICT(user_id, card_id) DO NOTHING;
