import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase } from './pglite-test-db';
import type { PgD1Database } from './pg-d1';
import type { PGlite } from '@electric-sql/pglite';

/**
 * Extrai cada `prepare(<literal>)` de server/*.ts e pede ao PostgreSQL para analisar (PREPARE) o SQL já traduzido.
 * Pega erro de sintaxe, tabela/coluna inexistente e tipo incompatível sem precisar de dados.
 * Trechos `${...}` são trocados por um valor neutro: expressões de lista viram `?`, o resto vira vazio.
 */
const SERVER_DIR = join(import.meta.dirname, '..');
const files = readdirSync(SERVER_DIR).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'));

function extract(source: string): { sql: string[]; skipped: number } {
  const out: string[] = [];
  let skipped = 0;
  const re = /\.prepare\(\s*([`'"])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const quote = m[1];
    let i = m.index + m[0].length;
    let text = '';
    let depth = 0;
    let dynamic = false;
    for (; i < source.length; i++) {
      const c = source[i];
      if (quote === '`' && c === '$' && source[i + 1] === '{') {
        depth = 1; i += 2;
        let expr = '';
        for (; i < source.length && depth > 0; i++) {
          if (source[i] === '{') depth++;
          else if (source[i] === '}') depth--;
          if (depth > 0) expr += source[i];
        }
        i--;
        if (/\bmap\(|join\(|^\w*(Slots|Placeholders)$/i.test(expr.trim())) text += '?';
        else { dynamic = true; text += ' '; }
        continue;
      }
      if (c === '\\') { text += source[++i]; continue; }
      if (c === quote) break;
      text += c;
    }
    if (dynamic) skipped++;
    else out.push(text);
  }
  return { sql: out, skipped };
}

describe('SQL do servidor é aceito pelo PostgreSQL', () => {
  let db: PgD1Database;
  let pglite: PGlite;
  beforeAll(async () => { ({ db, pglite } = await createTestDatabase()); });

  for (const file of files) {
    const extracted = extract(readFileSync(join(SERVER_DIR, file), 'utf8'));
    const statements = extracted.sql.filter(s => /^\s*(SELECT|INSERT|UPDATE|DELETE|WITH)\b/i.test(s));
    if (statements.length === 0) continue;
    it(`${file} (${statements.length} instruções)`, async () => {
      const schema = await db.schema();
      const failures: string[] = [];
      for (const sql of statements) {
        const translated = db.translate(sql, schema);
        try {
          await pglite.exec(`PREPARE s AS ${translated}`);
          await pglite.exec('DEALLOCATE s');
        } catch (error) {
          failures.push(`${(error as Error).message}\n   SQL: ${translated.replace(/\s+/g, ' ').slice(0, 300)}`);
        }
      }
      expect(failures, failures.join('\n')).toEqual([]);
    });
  }
});
