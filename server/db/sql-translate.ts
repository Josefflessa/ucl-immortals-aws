/**
 * Tradutor de SQL do dialeto SQLite (usado pelo D1) para PostgreSQL.
 *
 * Cobre só o que o servidor do jogo usa de fato. Funções JSON do SQLite
 * (json_extract, json_each, json_valid, json_type, json_set, json_remove)
 * existem no Postgres como funções de compatibilidade em aws/compat.pg.sql.
 */

export interface TableMeta {
  /** Colunas em ordem. */
  columns: string[];
  /** Colunas da chave primária. */
  primaryKey: string[];
}
export type SchemaMeta = Map<string, TableMeta>;

const MASK = '\u0000';

/** Troca literais 'texto' por marcadores para que as regexes não toquem no conteúdo. */
function maskStrings(sql: string): { masked: string; literals: string[] } {
  const literals: string[] = [];
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
        else if (sql[j] === "'") break;
        else j++;
      }
      literals.push(sql.slice(i, j + 1));
      out += `${MASK}${literals.length - 1}${MASK}`;
      i = j;
    } else out += ch;
  }
  return { masked: out, literals };
}

function unmask(sql: string, literals: string[]): string {
  return sql.replace(new RegExp(`${MASK}(\\d+)${MASK}`, 'g'), (_m, n) => literals[Number(n)]);
}

/** Índice do ")" que fecha o "(" em `open`. */
function findClose(sql: string, open: number): number {
  let depth = 0;
  for (let i = open; i < sql.length; i++) {
    if (sql[i] === '(') depth++;
    else if (sql[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`Parêntese sem fechamento em: ${sql}`);
}

/** Divide `a, b, c` nas vírgulas do nível zero. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth--;
    else if (text[i] === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/**
 * Reescreve chamadas `name(args)` (inclusive aninhadas) com `fn(args, depth)`.
 * Processa de fora para dentro, repassando a profundidade de aninhamento do mesmo conjunto de nomes.
 */
function rewriteCalls(
  sql: string,
  names: string[],
  fn: (name: string, args: string, nested: boolean) => string,
  nested = false,
): string {
  const re = new RegExp(`\\b(${names.join('|')})\\s*\\(`, 'gi');
  let out = '';
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(sql))) {
    const open = match.index + match[0].length - 1;
    const close = findClose(sql, open);
    const inner = rewriteCalls(sql.slice(open + 1, close), names, fn, true);
    out += sql.slice(last, match.index) + fn(match[1].toLowerCase(), inner, nested);
    last = close + 1;
    re.lastIndex = close + 1;
  }
  return out + sql.slice(last);
}

function translateJsonBuilders(sql: string): string {
  // json_object/json_array/json_group_array devolvem TEXTO no SQLite. No Postgres montamos JSON e
  // convertemos para texto só na chamada mais externa, para o código do jogo continuar fazendo JSON.parse.
  return rewriteCalls(sql, ['json_group_array', 'json_object', 'json_array', 'json'], (name, args, nested) => {
    const wrap = (expr: string) => (nested ? expr : `(${expr})::text`);
    if (name === 'json_object') return wrap(`json_build_object(${args})`);
    if (name === 'json_array') return wrap(`json_build_array(${args})`);
    if (name === 'json_group_array') return nested ? `json_agg(${args})` : `COALESCE((json_agg(${args}))::text, '[]')`;
    return `(${args})::json`; // json(x)
  });
}

function translateMinMax(sql: string): string {
  // MIN(a, b)/MAX(a, b) com 2+ argumentos são escalares no SQLite: LEAST/GREATEST no Postgres.
  return rewriteCalls(sql, ['min', 'max'], (name, args) => {
    const parts = splitTopLevel(args);
    if (parts.length < 2) return `${name.toUpperCase()}(${args})`;
    return `${name === 'min' ? 'LEAST' : 'GREATEST'}(${args})`;
  });
}

/** SUM(a = b) conta linhas no SQLite (booleano vale 0/1). No Postgres SUM não aceita boolean. */
function translateBooleanSum(sql: string): string {
  return rewriteCalls(sql, ['sum'], (_name, args) => {
    const topLevel = args.replace(/\([^()]*\)/g, '()');
    if (/^\s*CASE\b/i.test(topLevel) || !/(<>|!=|<=|>=|[^<>=!]=(?!=)|[<>])/.test(topLevel)) return `SUM(${args})`;
    return `SUM(CASE WHEN ${args} THEN 1 ELSE 0 END)`;
  });
}

const IDENT = /[A-Za-z_][A-Za-z0-9_]*/g;

/** Qualifica colunas sem prefixo com o nome da tabela (necessário dentro de DO UPDATE no Postgres). */
function qualifyColumns(expr: string, table: string, columns: Set<string>): string {
  return expr.replace(IDENT, (id, offset: number, whole: string) => {
    if (!columns.has(id.toLowerCase())) return id;
    const before = whole.slice(0, offset).trimEnd();
    if (before.endsWith('.')) return id;
    if (/^\s*\(/.test(whole.slice(offset + id.length))) return id;
    return `${table}.${id}`;
  });
}

function translateUpsert(sql: string, schema: SchemaMeta): string {
  const insert = /\bINSERT\s+INTO\s+"?(\w+)"?/i.exec(sql);
  const doUpdate = /\bON\s+CONFLICT\b[^]*?\bDO\s+UPDATE\s+SET\b/i.exec(sql);
  if (!insert || !doUpdate) return sql;
  const table = insert[1];
  const meta = schema.get(table.toLowerCase());
  if (!meta) return sql;
  const columns = new Set(meta.columns.map(c => c.toLowerCase()));
  const headEnd = doUpdate.index + doUpdate[0].length;
  const tail = sql.slice(headEnd);
  const returning = /\bRETURNING\b/i.exec(tail);
  const body = returning ? tail.slice(0, returning.index) : tail;
  const rest = returning ? tail.slice(returning.index) : '';
  const where = /\bWHERE\b/i.exec(body);
  const setPart = where ? body.slice(0, where.index) : body;
  const wherePart = where ? body.slice(where.index) : '';
  const assignments = splitTopLevel(setPart).map(assignment => {
    const eq = assignment.indexOf('=');
    if (eq < 0) return assignment;
    return `${assignment.slice(0, eq + 1)}${qualifyColumns(assignment.slice(eq + 1), table, columns)}`;
  });
  return `${sql.slice(0, headEnd)}${assignments.join(',')}${qualifyColumns(wherePart, table, columns)}${rest}`;
}

function appendBeforeReturning(sql: string, clause: string): string {
  const trimmed = sql.trimEnd().replace(/;$/, '');
  const returning = /\bRETURNING\b/i.exec(trimmed);
  return returning
    ? `${trimmed.slice(0, returning.index)}${clause} ${trimmed.slice(returning.index)}`
    : `${trimmed} ${clause}`;
}

function translateInsertOr(sql: string, schema: SchemaMeta): string {
  if (/\bINSERT\s+OR\s+IGNORE\s+INTO\b/i.test(sql)) {
    return appendBeforeReturning(sql.replace(/\bINSERT\s+OR\s+IGNORE\s+INTO\b/i, 'INSERT INTO'), 'ON CONFLICT DO NOTHING');
  }
  const replace = /\bINSERT\s+OR\s+REPLACE\s+INTO\s+"?(\w+)"?\s*\(([^)]*)\)/i.exec(sql);
  if (!replace) return sql;
  const table = replace[1];
  const meta = schema.get(table.toLowerCase());
  if (!meta || meta.primaryKey.length === 0) throw new Error(`INSERT OR REPLACE em tabela sem chave primária conhecida: ${table}`);
  const columns = replace[2].split(',').map(c => c.trim().replace(/"/g, ''));
  const updates = columns.filter(c => !meta.primaryKey.includes(c)).map(c => `${c} = EXCLUDED.${c}`);
  const conflict = updates.length
    ? `ON CONFLICT (${meta.primaryKey.join(', ')}) DO UPDATE SET ${updates.join(', ')}`
    : `ON CONFLICT (${meta.primaryKey.join(', ')}) DO NOTHING`;
  return appendBeforeReturning(sql.replace(/\bINSERT\s+OR\s+REPLACE\s+INTO\b/i, 'INSERT INTO'), conflict);
}

export function translateSql(sql: string, schema: SchemaMeta): string {
  const { masked, literals } = maskStrings(sql);
  let out = masked;
  out = translateInsertOr(out, schema);
  out = translateJsonBuilders(out);
  out = translateMinMax(out);
  out = rewriteCalls(out, ['group_concat'], (_n, args) => `string_agg((${splitTopLevel(args)[0]})::text, ${splitTopLevel(args)[1]?.trim() ?? "','"})`);
  out = out.replace(/\bjson_each\s*\(/gi, 'json_each_compat(');
  out = out.replace(/\bIFNULL\s*\(/gi, 'COALESCE(').replace(/\bunixepoch\s*\(\s*\)/gi, '(FLOOR(EXTRACT(EPOCH FROM now()))::bigint)');
  out = out.replace(/\bCAST\s*\(([^()]*?)\s+AS\s+INTEGER\s*\)/gi, 'CAST($1 AS BIGINT)');
  out = out.replace(/\bCAST\s*\(([^()]*?)\s+AS\s+REAL\s*\)/gi, 'CAST($1 AS DOUBLE PRECISION)');
  // json_valid(x) = 1 vira boolean; COALESCE(json_extract(..), 0) vira a variante numérica.
  out = out.replace(/\bjson_valid\s*\(([^()]*)\)\s*=\s*1\b/gi, 'json_valid($1)');
  out = out.replace(/\bCOALESCE\s*\(\s*json_extract\s*\(([^()]*)\)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/gi, 'COALESCE(json_extract_num($1), $2)');
  // Mesmo caso com o json_extract dentro de um CASE WHEN json_valid(...)/json_type(...) THEN ... END.
  out = out.replace(/\bCOALESCE\s*\(\s*(CASE\s+WHEN\s+(?:[^()]|\([^()]*\))+?\s+THEN\s+)json_extract(\s*\([^()]*\)\s+END)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/gi, 'COALESCE($1json_extract_num$2, $3)');
  out = translateBooleanSum(out);
  out = out.replace(/\bORDER\s+BY\s+rowid\b/gi, 'ORDER BY ctid');
  out = out.replace(/\bLIMIT\s+-1\b/gi, 'LIMIT ALL');
  out = out.replace(/\s+(?:NOT\s+INDEXED|INDEXED\s+BY\s+\w+)/gi, '');
  // Postgres não aceita ON em CROSS JOIN.
  out = out.replace(/\bCROSS\s+JOIN\s+(\w+(?:\s+(?!ON\b)(?:AS\s+)?\w+)?)\s+ON\b/gi, 'JOIN $1 ON');
  // `a IS b` / `a IS NOT b` do SQLite comparam com NULL seguro.
  out = out.replace(/\bIS\s+NOT\s+(?!NULL\b|DISTINCT\b|TRUE\b|FALSE\b|JSON\b)/gi, 'IS DISTINCT FROM ');
  out = out.replace(/\bIS\s+(?!NOT\b|NULL\b|DISTINCT\b|TRUE\b|FALSE\b|JSON\b|UNKNOWN\b)/gi, 'IS NOT DISTINCT FROM ');
  out = translateUpsert(out, schema);
  let n = 0;
  out = out.replace(/\?/g, () => `$${++n}`);
  return unmask(out, literals);
}
