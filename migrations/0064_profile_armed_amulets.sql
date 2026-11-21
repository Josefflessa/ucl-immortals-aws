-- Amuletos aplicados no Inventário (docs/design/features/amuletos-de-competicao.md).
-- JSON com até 2 ids de amuleto, ou NULL. Vale para a próxima competição salva: o servidor gasta o que rende e deixa o resto.
ALTER TABLE profiles ADD COLUMN armed_amulets TEXT;
