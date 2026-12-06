// Empacota o servidor Node (server/node/main.ts) em um único arquivo para a EC2, sem node_modules.
// Saída: dist-server/main.mjs, dist-server/sql/*.sql e dist-server/start.sh, service e nginx.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const out = join(root, 'dist-server');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'sql'), { recursive: true });

await build({
  entryPoints: [join(root, 'server', 'node', 'main.ts')],
  outfile: join(out, 'main.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  external: ['pg-native', 'bufferutil', 'utf-8-validate'],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  logLevel: 'info',
});
for (const file of readdirSync(join(root, 'aws')).filter(name => name.endsWith('.sql'))) cpSync(join(root, 'aws', file), join(out, 'sql', file));
cpSync(join(root, 'aws', 'migrations-pg'), join(out, 'sql', 'migrations-pg'), { recursive: true });
// Migrações do jogo (dialeto D1): o servidor aplica as pendentes ao subir (server/node/migrate.ts).
cpSync(join(root, 'migrations'), join(out, 'migrations'), { recursive: true });
cpSync(join(root, 'aws', 'deploy'), out, { recursive: true });
// Scripts e modelos rodam em Linux: final de linha LF mesmo quando o repositório foi baixado no Windows (CRLF quebra o #!/bin/bash).
for (const file of readdirSync(join(root, 'aws', 'deploy'))) {
  const target = join(out, file);
  writeFileSync(target, readFileSync(target, 'utf8').replace(/\r\n/g, '\n'));
}
// Pastas de client/public que vão para o S3 (o Nginx redireciona essas rotas).
const skip = new Set(['dev-preview']);
const prefixes = readdirSync(join(root, 'client', 'public'), { withFileTypes: true }).filter(entry => entry.isDirectory() && !skip.has(entry.name)).map(entry => entry.name);
writeFileSync(join(out, 'image-prefixes.txt'), `${prefixes.join('\n')}\n`);
console.log('Servidor empacotado em', out);
