-- Reações da partida (docs/design/features/reacoes-na-partida-online.md): as 8 que a conta leva para o jogo, em ordem.
-- JSON com ids de shared/reactions.ts. NULL = o conjunto padrão.
ALTER TABLE profiles ADD COLUMN reaction_keys TEXT;
