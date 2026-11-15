// Aplica as migrações do D1 num SQLite em memória e imprime o DDL final (tabelas, índices, gatilhos).
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = join(import.meta.dirname, '..', '..', 'migrations');
const db = new DatabaseSync(':memory:');
for (const f of readdirSync(dir).filter(n => n.endsWith('.sql')).sort()) db.exec(readFileSync(join(dir, f), 'utf8'));
for (const r of db.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END, name").all())
  console.log(`-- ${r.type} ${r.name}\n${r.sql};\n`);
