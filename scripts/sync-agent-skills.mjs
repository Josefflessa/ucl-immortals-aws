import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = join(root, '.agents', 'skills');
const targetRoot = join(root, '.claude', 'skills');
const mode = process.argv[2] ?? '--check';

if (!['--check', '--write'].includes(mode)) {
  console.error('Uso: node scripts/sync-agent-skills.mjs [--check|--write]');
  process.exit(2);
}

const managedSkills = readdirSync(sourceRoot, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && entry.name.startsWith('ucl-immortals-'))
  .map(entry => entry.name)
  .sort();

function filesUnder(directory, prefix = '') {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = join(prefix, entry.name);
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(path, relative) : [relative];
  }).sort();
}

let drift = false;
for (const skill of managedSkills) {
  const source = join(sourceRoot, skill);
  const target = join(targetRoot, skill);
  const sourceFiles = filesUnder(source);

  if (!sourceFiles.includes('SKILL.md')) {
    console.error(`Skill sem SKILL.md: ${source}`);
    drift = true;
    continue;
  }

  const targetFiles = filesUnder(target);
  const matches = sourceFiles.length === targetFiles.length
    && sourceFiles.every(file => targetFiles.includes(file)
      && statSync(join(source, file)).size === statSync(join(target, file)).size
      && readFileSync(join(source, file)).equals(readFileSync(join(target, file))));

  if (matches) continue;
  drift = true;
  if (mode === '--write') {
    mkdirSync(targetRoot, { recursive: true });
    cpSync(source, target, { recursive: true, force: true });
    console.log(`Sincronizada: ${skill}`);
  } else {
    console.error(`Cópia Claude ausente ou desatualizada: ${skill}`);
  }
}

if (mode === '--check' && drift) process.exit(1);
if (!drift) console.log(`Skills sincronizadas: ${managedSkills.length}`);
