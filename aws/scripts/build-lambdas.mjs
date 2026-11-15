// Empacota as duas Lambdas (conquistas e eventos, arquivamento) em dist-lambda/<nome>.zip.
// O SDK da AWS v3 já vem no runtime Node.js 22 da Lambda, então fica de fora do pacote.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const out = join(root, 'dist-lambda');
rmSync(out, { recursive: true, force: true });

for (const name of ['achievements', 'archive']) {
  const dir = join(out, name);
  mkdirSync(dir, { recursive: true });
  await build({
    entryPoints: [join(root, 'lambda', name, 'handler.ts')],
    outfile: join(dir, 'index.mjs'),
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    external: ['@aws-sdk/*', 'pg-native'],
    // Dependências CommonJS (pg) pedem require dentro de um bundle ESM.
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    minify: false,
    sourcemap: false,
    logLevel: 'info',
  });
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
  const zip = join(out, `${name}.zip`);
  const result = process.platform === 'win32'
    ? spawnSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${dir}\*' -DestinationPath '${zip}' -Force`], { stdio: 'inherit' })
    : spawnSync('zip', ['-qj', zip, join(dir, 'index.mjs'), join(dir, 'package.json')], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`falha ao compactar ${name}`);
}
console.log('Pacotes em', out);
