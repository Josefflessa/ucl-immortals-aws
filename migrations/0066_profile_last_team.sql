-- Último time da conta (docs/design/features/ultimo-time.md): JSON {"official": {...}, "custom": {...}}
-- com nome, escudo, técnico e formação da última competição iniciada, ou NULL. Vem junto da linha do perfil, sem leitura extra.
ALTER TABLE profiles ADD COLUMN last_team TEXT;
