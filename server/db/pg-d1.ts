/**
 * Camada que imita a interface do D1 (prepare().bind().run/first/all e batch) sobre PostgreSQL.
 * O resto do servidor continua escrevendo SQL no dialeto do D1 e chamando `env.DB`.
 */
import { translateSql, type SchemaMeta } from './sql-translate.js';

export interface PgQueryResult {
  rows: Record<string, unknown>[];
  rowCount: number;
}
export type PgQuery = (sql: string, params: unknown[]) => Promise<PgQueryResult>;
export interface PgDriver {
  query: PgQuery;
  /** Executa `fn` numa transação (BEGIN/COMMIT, ROLLBACK se `fn` lançar). */
  transaction<T>(fn: (query: PgQuery) => Promise<T>): Promise<T>;
}

type Param = string | number | bigint | null | Uint8Array;
const toParam = (value: unknown): Param => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'bigint') return value;
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return String(value);
};

interface Meta { changes: number; last_row_id: number; rows_read: number; rows_written: number; duration: number; }
const metaFor = (rowCount: number): Meta => ({ changes: rowCount, last_row_id: 0, rows_read: 0, rows_written: rowCount, duration: 0 });

export class PgD1Statement {
  constructor(
    private readonly db: PgD1Database,
    readonly sql: string,
    readonly params: Param[] = [],
  ) {}

  bind(...params: unknown[]): PgD1Statement {
    return new PgD1Statement(this.db, this.sql, params.map(toParam));
  }

  /** @internal */
  async execute(query: PgQuery) {
    const schema = await this.db.schema();
    const translated = this.db.translate(this.sql, schema);
    const result = await query(translated, this.params);
    return { success: true as const, results: result.rows, meta: metaFor(result.rowCount) };
  }

  async run() {
    return this.execute(this.db.driver.query);
  }
  async all<T = Record<string, unknown>>() {
    const r = await this.run();
    return { success: true as const, results: r.results as T[], meta: r.meta };
  }
  async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    const r = await this.run();
    const row = r.results[0];
    if (!row) return null;
    return (column ? (row as Record<string, unknown>)[column] : row) as T;
  }
  async raw<T = unknown[]>(): Promise<T[]> {
    const r = await this.run();
    return r.results.map(row => Object.values(row)) as T[];
  }
}

export class PgD1Database {
  private schemaPromise: Promise<SchemaMeta> | null = null;
  private readonly cache = new Map<string, string>();

  constructor(readonly driver: PgDriver) {}

  prepare(sql: string): PgD1Statement {
    return new PgD1Statement(this, sql);
  }

  /** Várias instruções numa transação única (como o batch do D1: tudo ou nada). */
  async batch(statements: PgD1Statement[]) {
    const schema = await this.schema();
    const usesChanges = statements.some(s => /\bchanges\s*\(\s*\)/i.test(s.sql));
    return this.driver.transaction(async query => {
      const results = [];
      for (const statement of statements) {
        const result = await statement.execute(query);
        results.push(result);
        // changes() do SQLite = linhas alteradas pela instrução anterior do lote. Aqui vira uma
        // variável local da transação, lida pela função changes() de aws/compat.pg.sql.
        if (usesChanges && !/^\s*(SELECT|WITH)\b/i.test(statement.sql)) {
          await query("SELECT set_config('app.changes', $1, true)", [String(result.meta.changes)]);
        }
      }
      void schema;
      return results;
    });
  }

  /** Metadados (colunas e chaves primárias) usados pelo tradutor. Carrega uma vez. */
  schema(): Promise<SchemaMeta> {
    this.schemaPromise ??= loadSchema(this.driver.query);
    return this.schemaPromise;
  }
  /** Força releitura do esquema (depois de aplicar migrações). */
  resetSchema(): void {
    this.schemaPromise = null;
    this.cache.clear();
  }

  translate(sql: string, schema: SchemaMeta): string {
    let translated = this.cache.get(sql);
    if (translated === undefined) {
      translated = translateSql(sql, schema);
      this.cache.set(sql, translated);
    }
    return translated;
  }
}

async function loadSchema(query: PgQuery): Promise<SchemaMeta> {
  const schema: SchemaMeta = new Map();
  const columns = await query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position`, []);
  for (const row of columns.rows) {
    const table = String(row.table_name).toLowerCase();
    const meta = schema.get(table) ?? { columns: [], primaryKey: [] };
    meta.columns.push(String(row.column_name));
    schema.set(table, meta);
  }
  const keys = await query(
    `SELECT tc.table_name, kcu.column_name FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu
       ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
     WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = current_schema()
     ORDER BY tc.table_name, kcu.ordinal_position`, []);
  for (const row of keys.rows) schema.get(String(row.table_name).toLowerCase())?.primaryKey.push(String(row.column_name));
  return schema;
}

/** Aplica scripts SQL (esquema, compat, gatilhos) num banco vazio. */
export async function applySchema(db: PgD1Database, scripts: string[]): Promise<void> {
  for (const script of scripts) await db.driver.query(script, []);
  db.resetSchema();
}
