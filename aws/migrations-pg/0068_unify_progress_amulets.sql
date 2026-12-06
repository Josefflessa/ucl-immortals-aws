-- Versão PostgreSQL de migrations/0068_unify_progress_amulets.sql. Única diferença: o CASE que devolve booleano usa ELSE FALSE
-- (o SQLite aceita ELSE 0, o PostgreSQL não mistura boolean com inteiro). Testada contra o SQLite em server/node/migrate.test.ts.
-- Gols, Vitórias e Competição em Dobro viram um consumível único (shared/game/amulets.ts).
-- Converte estoque, itens aplicados e o snapshot de novidades sem perder cópias nem ordem.

INSERT INTO user_inventory (user_id, item_key, quantity, updated_at)
SELECT user_id, 'consumable:progresso', SUM(quantity), MAX(updated_at)
FROM user_inventory
WHERE item_key IN ('consumable:gols', 'consumable:vitorias', 'consumable:competicao')
GROUP BY user_id
ON CONFLICT(user_id, item_key) DO UPDATE SET
  quantity = user_inventory.quantity + excluded.quantity,
  updated_at = MAX(user_inventory.updated_at, excluded.updated_at);

UPDATE profiles
SET armed_amulets = (
  SELECT json_group_array(mapped.id)
  FROM (
    SELECT CASE
      WHEN type = 'text' AND value IN ('gols', 'vitorias', 'competicao') THEN 'progresso'
      ELSE value
    END AS id
    FROM json_each(CASE
      WHEN json_valid(profiles.armed_amulets) THEN
        CASE WHEN json_type(profiles.armed_amulets) = 'array' THEN profiles.armed_amulets ELSE '[]' END
      ELSE '[]'
    END)
    ORDER BY CAST(key AS INTEGER)
  ) AS mapped
)
WHERE CASE
  WHEN json_valid(armed_amulets) THEN json_type(armed_amulets) = 'array'
  ELSE FALSE
END
AND EXISTS (
  SELECT 1 FROM json_each(CASE
    WHEN json_valid(profiles.armed_amulets) THEN
      CASE WHEN json_type(profiles.armed_amulets) = 'array' THEN profiles.armed_amulets ELSE '[]' END
    ELSE '[]'
  END)
  WHERE type = 'text' AND value IN ('gols', 'vitorias', 'competicao')
);

UPDATE user_inventory_seen
SET quantities = json_set(
  json_remove(
    quantities,
    '$."consumable:gols"',
    '$."consumable:vitorias"',
    '$."consumable:competicao"'
  ),
  '$."consumable:progresso"',
  COALESCE(CASE WHEN json_type(quantities, '$."consumable:progresso"') = 'integer' THEN json_extract(quantities, '$."consumable:progresso"') END, 0)
  + COALESCE(CASE WHEN json_type(quantities, '$."consumable:gols"') = 'integer' THEN json_extract(quantities, '$."consumable:gols"') END, 0)
  + COALESCE(CASE WHEN json_type(quantities, '$."consumable:vitorias"') = 'integer' THEN json_extract(quantities, '$."consumable:vitorias"') END, 0)
  + COALESCE(CASE WHEN json_type(quantities, '$."consumable:competicao"') = 'integer' THEN json_extract(quantities, '$."consumable:competicao"') END, 0)
)
WHERE CASE
  WHEN json_valid(quantities) THEN json_type(quantities) = 'object' AND (
    json_type(quantities, '$."consumable:progresso"') IS NOT NULL
    OR json_type(quantities, '$."consumable:gols"') IS NOT NULL
    OR json_type(quantities, '$."consumable:vitorias"') IS NOT NULL
    OR json_type(quantities, '$."consumable:competicao"') IS NOT NULL
  )
  ELSE FALSE
END;

DELETE FROM user_inventory
WHERE item_key IN ('consumable:gols', 'consumable:vitorias', 'consumable:competicao');
