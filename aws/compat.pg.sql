-- Funções JSON do SQLite recriadas no PostgreSQL. As colunas JSON do jogo são TEXT, como no D1.
-- json_extract devolve TEXT: escalar sem aspas, objeto/array como texto JSON, booleano como 1/0, ausente como NULL.

CREATE OR REPLACE FUNCTION json_path_compat(path text) RETURNS text[] AS $$
  SELECT CASE WHEN path = '$' THEN ARRAY[]::text[]
              ELSE string_to_array(regexp_replace(regexp_replace(path, '^\$\.?', ''), '\[(\d+)\]', '.\1', 'g'), '.') END
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_valid(doc text) RETURNS boolean AS $$
BEGIN
  IF doc IS NULL THEN RETURN NULL; END IF;
  PERFORM doc::jsonb;
  RETURN true;
EXCEPTION WHEN others THEN
  RETURN false;
END $$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_extract(doc text, path text) RETURNS text AS $$
DECLARE v jsonb;
BEGIN
  IF doc IS NULL THEN RETURN NULL; END IF;
  v := doc::jsonb #> json_path_compat(path);
  IF v IS NULL THEN RETURN NULL; END IF;
  RETURN CASE jsonb_typeof(v)
    WHEN 'string' THEN v #>> '{}'
    WHEN 'boolean' THEN CASE WHEN v = 'true'::jsonb THEN '1' ELSE '0' END
    WHEN 'null' THEN NULL
    ELSE v::text END;
END $$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_extract_num(doc text, path text) RETURNS double precision AS $$
DECLARE v jsonb;
BEGIN
  IF doc IS NULL THEN RETURN NULL; END IF;
  v := doc::jsonb #> json_path_compat(path);
  IF v IS NULL THEN RETURN NULL; END IF;
  RETURN CASE jsonb_typeof(v)
    WHEN 'number' THEN (v #>> '{}')::double precision
    WHEN 'boolean' THEN CASE WHEN v = 'true'::jsonb THEN 1 ELSE 0 END
    ELSE NULL END;
END $$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_type(doc text, path text) RETURNS text AS $$
DECLARE v jsonb;
BEGIN
  IF doc IS NULL THEN RETURN NULL; END IF;
  v := doc::jsonb #> json_path_compat(path);
  IF v IS NULL THEN RETURN NULL; END IF;
  RETURN CASE jsonb_typeof(v)
    WHEN 'number' THEN CASE WHEN (v #>> '{}') ~ '^-?[0-9]+$' THEN 'integer' ELSE 'real' END
    WHEN 'string' THEN 'text'
    WHEN 'boolean' THEN CASE WHEN v = 'true'::jsonb THEN 'true' ELSE 'false' END
    ELSE jsonb_typeof(v) END;
END $$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_set(doc text, path text, newval json) RETURNS text AS $$
  SELECT jsonb_set(doc::jsonb, json_path_compat(path), newval::jsonb, true)::text
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_remove(doc text, path text) RETURNS text AS $$
  SELECT (doc::jsonb #- json_path_compat(path))::text
$$ LANGUAGE sql IMMUTABLE;

-- json_each(x): linhas (key, value, type). value segue a regra de json_extract (texto para escalar).
CREATE OR REPLACE FUNCTION json_each_compat(doc text) RETURNS TABLE(key text, value text, type text) AS $$
DECLARE d jsonb := doc::jsonb;
BEGIN
  IF jsonb_typeof(d) = 'array' THEN
    RETURN QUERY SELECT (e.ord - 1)::text,
      CASE jsonb_typeof(e.v) WHEN 'string' THEN e.v #>> '{}' WHEN 'boolean' THEN CASE WHEN e.v = 'true'::jsonb THEN '1' ELSE '0' END WHEN 'null' THEN NULL ELSE e.v::text END,
      jsonb_typeof(e.v)
      FROM jsonb_array_elements(d) WITH ORDINALITY AS e(v, ord);
  ELSIF jsonb_typeof(d) = 'object' THEN
    RETURN QUERY SELECT e.k,
      CASE jsonb_typeof(e.v) WHEN 'string' THEN e.v #>> '{}' WHEN 'boolean' THEN CASE WHEN e.v = 'true'::jsonb THEN '1' ELSE '0' END WHEN 'null' THEN NULL ELSE e.v::text END,
      jsonb_typeof(e.v)
      FROM jsonb_each(d) AS e(k, v);
  END IF;
END $$ LANGUAGE plpgsql IMMUTABLE;

-- changes(): linhas alteradas pela instrução anterior do mesmo lote (batch). A camada pg-d1 grava o valor
-- na variável de transação app.changes depois de cada instrução do lote.
CREATE OR REPLACE FUNCTION changes() RETURNS bigint AS $$
  SELECT COALESCE(NULLIF(current_setting('app.changes', true), ''), '0')::bigint
$$ LANGUAGE sql STABLE;
