-- Funções JSON do SQLite recriadas no PostgreSQL. As colunas JSON do jogo são TEXT, como no D1.
-- json_extract devolve TEXT: escalar sem aspas, objeto/array como texto JSON, booleano como 1/0, ausente como NULL.

-- Caminho JSON do SQLite ($.a.b, $.a[0], $."chave:com.simbolos") como lista de chaves do PostgreSQL.
CREATE OR REPLACE FUNCTION json_path_compat(path text) RETURNS text[] AS $$
  SELECT COALESCE(array_agg(COALESCE(m[1], m[2], m[3]) ORDER BY ord), ARRAY[]::text[])
  FROM regexp_matches(path, '\.(?:"([^"]*)"|([^.\[]+))|\[(\d+)\]', 'g') WITH ORDINALITY AS t(m, ord)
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

-- json_type(x) sem caminho: tipo do valor raiz.
CREATE OR REPLACE FUNCTION json_type(doc text) RETURNS text AS $$
  SELECT json_type(doc, '$')
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_set(doc text, path text, newval json) RETURNS text AS $$
  SELECT jsonb_set(doc::jsonb, json_path_compat(path), newval::jsonb, true)::text
$$ LANGUAGE sql IMMUTABLE;

-- json_set com valor numérico (soma calculada no próprio SQL, como na migração 0068).
CREATE OR REPLACE FUNCTION json_set(doc text, path text, newval double precision) RETURNS text AS $$
  SELECT jsonb_set(doc::jsonb, json_path_compat(path), to_jsonb(newval), true)::text
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_remove(doc text, path text) RETURNS text AS $$
  SELECT (doc::jsonb #- json_path_compat(path))::text
$$ LANGUAGE sql IMMUTABLE;

-- json_remove aceita vários caminhos no SQLite (migração 0068 remove três chaves de uma vez).
CREATE OR REPLACE FUNCTION json_remove(doc text, path1 text, path2 text) RETURNS text AS $$
  SELECT json_remove(json_remove(doc, path1), path2)
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_remove(doc text, path1 text, path2 text, path3 text) RETURNS text AS $$
  SELECT json_remove(json_remove(json_remove(doc, path1), path2), path3)
$$ LANGUAGE sql IMMUTABLE;

-- json_each(x): linhas (key, value, type). value segue a regra de json_extract (texto para escalar).
-- Nome do tipo como o json_each do SQLite: text, integer, real, true, false, null, array, object.
CREATE OR REPLACE FUNCTION json_type_compat(v jsonb) RETURNS text AS $$
  SELECT CASE jsonb_typeof(v)
    WHEN 'number' THEN CASE WHEN (v #>> '{}') ~ '^-?[0-9]+$' THEN 'integer' ELSE 'real' END
    WHEN 'string' THEN 'text'
    WHEN 'boolean' THEN CASE WHEN v = 'true'::jsonb THEN 'true' ELSE 'false' END
    ELSE jsonb_typeof(v) END
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION json_each_compat(doc text) RETURNS TABLE(key text, value text, type text) AS $$
DECLARE d jsonb := doc::jsonb;
BEGIN
  IF jsonb_typeof(d) = 'array' THEN
    RETURN QUERY SELECT (e.ord - 1)::text,
      CASE jsonb_typeof(e.v) WHEN 'string' THEN e.v #>> '{}' WHEN 'boolean' THEN CASE WHEN e.v = 'true'::jsonb THEN '1' ELSE '0' END WHEN 'null' THEN NULL ELSE e.v::text END,
      json_type_compat(e.v)
      FROM jsonb_array_elements(d) WITH ORDINALITY AS e(v, ord);
  ELSIF jsonb_typeof(d) = 'object' THEN
    RETURN QUERY SELECT e.k,
      CASE jsonb_typeof(e.v) WHEN 'string' THEN e.v #>> '{}' WHEN 'boolean' THEN CASE WHEN e.v = 'true'::jsonb THEN '1' ELSE '0' END WHEN 'null' THEN NULL ELSE e.v::text END,
      json_type_compat(e.v)
      FROM jsonb_each(d) AS e(k, v);
  END IF;
END $$ LANGUAGE plpgsql IMMUTABLE;

-- changes(): linhas alteradas pela instrução anterior do mesmo lote (batch). A camada pg-d1 grava o valor
-- na variável de transação app.changes depois de cada instrução do lote.
CREATE OR REPLACE FUNCTION changes() RETURNS bigint AS $$
  SELECT COALESCE(NULLIF(current_setting('app.changes', true), ''), '0')::bigint
$$ LANGUAGE sql STABLE;
