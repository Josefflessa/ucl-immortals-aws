// Gera aws/schema.pg.sql: DDL final das migrações do D1 convertido para PostgreSQL.
// Gatilhos ficam à mão em aws/triggers.pg.sql (plpgsql).
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const root = join(import.meta.dirname, '..', '..');
const dir = join(root, 'migrations');
const db = new DatabaseSync(':memory:');
for (const f of readdirSync(dir).filter(n => n.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, f), 'utf8'));
const convert = sql => sql
  .replace(/\bINTEGER\b/g, 'BIGINT')
  .replace(/\bREAL\b/g, 'DOUBLE PRECISION')
  .replace(/\bBLOB\b/g, 'BYTEA')
  .replace(/\)\s*WITHOUT ROWID/g, ')');
const rows = db.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND type IN ('table','index') ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END, name").all();
// Postgres exige a tabela referenciada antes: ordena por dependência (REFERENCES).
const tables = rows.filter(r => r.type === 'table');
const byName = new Map(tables.map(t => [t.name, t]));
const ordered = [];
const seen = new Set();
const visit = t => {
  if (seen.has(t.name)) return;
  seen.add(t.name);
  for (const m of t.sql.matchAll(/REFERENCES\s+"?(\w+)"?/gi)) {
    const dep = byName.get(m[1]);
    if (dep && dep !== t) visit(dep);
  }
  ordered.push(t);
};
tables.forEach(visit);
rows.splice(0, rows.length, ...ordered, ...rows.filter(r => r.type === 'index'));
const out = ['-- Gerado por aws/scripts/build-pg-schema.mjs a partir de migrations/. Não editar à mão.', ''];
for (const r of rows) out.push(`${convert(r.sql)};`, '');
writeFileSync(join(root, 'aws', 'schema.pg.sql'), out.join('\n'));
console.log(`${rows.filter(r => r.type === 'table').length} tabelas, ${rows.filter(r => r.type === 'index').length} índices`);
