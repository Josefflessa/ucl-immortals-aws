-- Time dos Sonhos da conta (docs/design/features/roadmap-laboratorio-e-dream-team.md):
-- JSON com nome, escudo, formação, técnico, tática, 11 titulares do Álbum, funções e níveis de estrela, ou NULL.
-- Vem junto da linha do perfil (próprio e público), sem leitura extra no D1.
ALTER TABLE profiles ADD COLUMN dream_team TEXT;
