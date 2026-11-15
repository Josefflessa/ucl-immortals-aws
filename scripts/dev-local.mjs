import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';

const WORKER_PORT = 8787;
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const spawnOptions = { stdio: 'inherit', env: process.env };
const run = args => process.platform === 'win32'
  ? spawn('cmd.exe', ['/d', '/s', '/c', [pnpm, ...args].join(' ')], spawnOptions)
  : spawn(pnpm, args, spawnOptions);

/** Another worker already on the API port: starting a second one crashes it (or both) and the wrapper used to leave Vite behind. */
function portIsFree(port) {
  return new Promise(resolve => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true)));
    probe.listen(port, '127.0.0.1');
  });
}

if (!(await portIsFree(WORKER_PORT))) {
  console.error(`[dev] a porta ${WORKER_PORT} (API local) já está em uso, provavelmente por outro "pnpm dev:all" ou "dev:worker" aberto.`);
  console.error('[dev] feche o outro servidor (ou use o que já está rodando) para não derrubar os dois.');
  process.exit(1);
}

const processes = [
  run(['dev']),
  run(['run', 'dev:worker']),
];

let shuttingDown = false;

/** On Windows `child.kill()` only ends the `cmd.exe` wrapper, so Vite and wrangler kept running. taskkill /T ends the whole tree. */
function killTree(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill();
}

function stopAll(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of processes) killTree(child);
  setTimeout(() => process.exit(exitCode), 250);
}

for (const child of processes) {
  child.on('error', error => {
    console.error(`[dev] não foi possível iniciar um processo: ${error.message}`);
    stopAll(1);
  });
  child.on('exit', (code, signal) => {
    if (!shuttingDown && (code ?? 0) !== 0) {
      console.error(`[dev] um processo terminou${signal ? ` por ${signal}` : ` com código ${code}`}.`);
      stopAll(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
