// Teste completo do jogo implantado na AWS. Uso: npx tsx aws/scripts/live-check.mjs http://<ip-da-ec2> <bucket>
// Cria usuários de teste (live.*), joga solo e online, confere Lambdas, S3 e RDS pelo próprio fluxo do jogo.
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { playOnlineMatch } from './online-driver.mjs';

const base = (process.argv[2] ?? '').replace(/\/$/, '');
const bucket = process.argv[3];
if (!base || !bucket) throw new Error('uso: npx tsx live-check.mjs <url-base> <bucket>');
const root = join(import.meta.dirname, '..', '..');
const startedAt = Date.now();
const suffix = Math.random().toString(36).slice(2, 8);

const results = [];
const section = name => console.log(`\n== ${name}`);
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'OK   ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const aws = (...args) => execFileSync('aws', args, { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } }).trim();

class Session {
  constructor(username) { this.username = username; this.cookie = ''; }
  async call(method, path, body) {
    const response = await fetch(`${base}${path}`, {
      method, redirect: 'manual',
      headers: { 'content-type': 'application/json', ...(this.cookie ? { cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* resposta não JSON */ }
    return { status: response.status, json, headers: response.headers };
  }
  async register(password = 'SenhaLive-2026!') {
    const registered = await this.call('POST', '/api/auth/register', { username: this.username, displayName: this.username, password });
    const login = await this.call('POST', '/api/auth/login', { username: this.username, password });
    this.cookie = login.headers.getSetCookie()[0]?.split(';')[0] ?? '';
    this.id = login.json?.account?.id;
    return { registered, login };
  }
}

const CAREER = {
  version: 1, knockoutLosses: 0, knockoutMatches: 3, shootoutWins: 0, finalWinMargin: 3, finalCleanSheetWin: true,
  hatTricks: 1, bigWins: 2, cleanSheets: 3, assists: 8, leagueMatches: 8, leagueLosses: 0, leaguePosition: 1,
  ownTopScorer: true, finalChemistry: 110, finalPlainXI: true, finalMaxSameNation: 8, finalCredits: 100,
  missionsCompleted: 1, betsWon: 1, exactBets: 0, humanWins: 0, winsBy5: 1, bestWinStreak: 5, bestUnbeatenStreak: 7,
  comebackWins: 1, threeGoalComebackWins: 0, threeScorerMatches: 2, tripleAssistMatches: 0, lateWinningMatches: 1,
  fiveGoalMatches: 2, setPieceGoals: 1, longRangeGoals: 1, headerGoals: 1, counterAttackGoals: 1,
  inMatchPenaltyGoals: 0, noRedCards: true, noReinforcements: true,
};

// ───────────────────────────── A. Site e saúde
section('A. Site, saúde e Nginx');
{
  const health = await fetch(`${base}/healthz`).then(r => r.json());
  check('healthz responde ok consultando o RDS', health.ok === true);
  const home = await fetch(`${base}/`);
  check('página inicial 200 text/html', home.status === 200 && (home.headers.get('content-type') ?? '').includes('text/html'));
  check('rota do SPA cai no index.html', (await fetch(`${base}/conta/qualquer`)).status === 200);
  const html = await home.text();
  const js = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  check('bundle JS do jogo servido', !!js && (await fetch(`${base}${js}`)).status === 200);
  check('API desconhecida não derruba o servidor (sem 5xx)', (await fetch(`${base}/api/nao-existe`)).status < 500);
}

// ───────────────────────────── B. Imagens no S3
section('B. Imagens, fontes e sons direto do S3');
{
  const publicDir = join(root, 'client', 'public');
  const folders = readdirSync(publicDir).filter(name => statSync(join(publicDir, name)).isDirectory() && name !== 'dev-preview');
  let bad = 0;
  let checked = 0;
  for (const folder of folders) {
    const files = readdirSync(join(publicDir, folder)).filter(name => statSync(join(publicDir, folder, name)).isFile());
    const sample = [files[0], files[Math.floor(files.length / 2)], files.at(-1)].filter(Boolean);
    for (const file of new Set(sample)) {
      // Sons, músicas e a máscara das cartas são lidos em modo CORS: o Nginx entrega do mesmo domínio (200, sem redirecionar).
      const sameOrigin = folder === 'sounds' || folder === 'music' || (folder === 'cards' && file === 'card-frame.webp');
      if (sameOrigin) {
        const direct = await fetch(`${base}/${folder}/${encodeURIComponent(file)}`, { redirect: 'manual' });
        checked += 1;
        if (direct.status !== 200 || !/^(audio|image)\//.test(direct.headers.get('content-type') ?? '')) {
          bad += 1;
          console.log(`   falhou (mesmo domínio): /${folder}/${file} -> ${direct.status} ${direct.headers.get('content-type')}`);
        }
        continue;
      }
      const first = await fetch(`${base}/${folder}/${encodeURIComponent(file)}`, { redirect: 'manual' });
      const location = first.headers.get('location') ?? '';
      const final = location ? await fetch(location) : null;
      checked += 1;
      if (first.status !== 302 || !location.includes(`${bucket}.s3.amazonaws.com/assets/${folder}/`) || final?.status !== 200) {
        bad += 1;
        console.log(`   falhou: /${folder}/${file} -> ${first.status} ${location} ${final?.status}`);
      }
    }
  }
  check(`${checked} imagens/sons de ${folders.length} pastas: Nginx 302 e S3 200`, bad === 0, bad ? `${bad} com problema` : '');
  const crest = readdirSync(join(publicDir, 'crests'))[0];
  const s3 = await fetch(`https://${bucket}.s3.amazonaws.com/assets/crests/${crest}`, { headers: { origin: 'http://exemplo.com' } });
  check('S3 envia cabeçalho CORS', s3.headers.get('access-control-allow-origin') === '*');
    check('S3: prefixo deploy/ não é público', (await fetch(`https://${bucket}.s3.amazonaws.com/deploy/server.tgz`)).status === 403);
}

// ───────────────────────────── C. Contas
section('C. Contas (cadastro, login, sessão, limite de tentativas)');
const ana = new Session(`live.ana.${suffix}`);
const bia = new Session(`live.bia.${suffix}`);
{
  const { registered, login } = await ana.register();
  check('cadastro 201', registered.status === 201);
  check('cadastro duplicado 409', (await ana.call('POST', '/api/auth/register', { username: ana.username, password: 'SenhaLive-2026!' })).status === 409);
  check('senha fraca recusada 400', (await new Session(`live.fraca.${suffix}`).call('POST', '/api/auth/register', { username: `live.fraca.${suffix}`, password: '123' })).status === 400);
  check('login 200 com cookie HttpOnly', login.status === 200 && /HttpOnly/i.test(login.headers.getSetCookie()[0] ?? ''));
  check('/api/auth/me devolve a conta', (await ana.call('GET', '/api/auth/me')).json?.account?.username === ana.username);
  check('senha errada 401', (await new Session(ana.username).call('POST', '/api/auth/login', { username: ana.username, password: 'errada-errada' })).status === 401);
  const anonymous = await new Session('x').call('GET', '/api/auth/me');
  check('sem cookie: não autenticado', anonymous.json?.account == null || anonymous.status === 401);
  await bia.register();
  const logoutSession = new Session(`live.out.${suffix}`);
  await logoutSession.register();
  await logoutSession.call('POST', '/api/auth/logout');
  logoutSession.cookie = (await logoutSession.call('POST', '/api/auth/login', { username: logoutSession.username, password: 'SenhaLive-2026!' })).headers.getSetCookie()[0].split(';')[0];
  check('logout e novo login funcionam', (await logoutSession.call('GET', '/api/auth/me')).json?.account?.username === logoutSession.username);
}

// ───────────────────────────── D. Varredura de leituras
section('D. Todas as rotas de leitura da conta (nenhuma pode dar erro 5xx)');
{
  const gets = [
    '/api/account/profile', '/api/account/solo-campaign', '/api/account/season-pass', '/api/account/records',
    '/api/account/achievements', '/api/account/events', '/api/account/main-event', '/api/account/daily-rewards',
    '/api/account/album', '/api/account/album/daily-banner', '/api/account/album/banner-2', '/api/account/album/halloween-banner',
    '/api/account/inventory', '/api/account/appearance', '/api/account/card-stats', '/api/account/card-stats/all',
    '/api/account/history', '/api/account/history?page=2', '/api/account/friends', '/api/account/room-invitations',
    '/api/account/leaderboards/score-position', '/api/records', '/api/records?category=goals&difficulty=immortal',
    '/api/records?category=effective_overall', '/api/leaderboards/score', '/api/leaderboards/score?season=1',
  ];
  const failures = [];
  for (const path of gets) {
    const { status } = await ana.call('GET', path);
    if (status >= 500) failures.push(`${path} -> ${status}`);
  }
  check(`${gets.length} rotas de leitura sem erro de servidor`, failures.length === 0, failures.join('; '));
}

// ───────────────────────────── E. Escritas e social
section('E. Perfil, campanha solo, presença, recompensa diária e amigos');
{
  check('atualizar perfil (bio)', (await ana.call('PATCH', '/api/account/profile', { bio: 'teste ao vivo' })).json?.account?.bio === 'teste ao vivo');
  const save = { version: 1, accountId: ana.id, savedAt: Date.now(), state: { mode: 'solo', phase: 'draft', note: 'x'.repeat(5000) } };
  const put = await ana.call('PUT', '/api/account/solo-campaign', save);
  check('salvar campanha solo em andamento', put.status < 300, `status ${put.status}`);
  const readBack = await ana.call('GET', '/api/account/solo-campaign');
  check('ler campanha solo salva (dados binários BYTEA) idênticos', readBack.status < 300 && JSON.stringify(readBack.json).includes('xxxxxxxxxx'));
  check('apagar campanha solo', (await ana.call('DELETE', '/api/account/solo-campaign')).status < 300);
  check('heartbeat de tempo de jogo', (await ana.call('POST', '/api/account/playtime/heartbeat', {})).status < 500);
  check('presença', (await ana.call('POST', '/api/account/presence', { presenceId: `presence-${suffix}-0000000000`, status: 'available', revision: 1 })).status < 300);
  check('recompensa diária', (await ana.call('POST', '/api/account/daily-rewards/claim', {})).status < 500);
  const request = await ana.call('POST', '/api/account/friends', { username: bia.username });
  check('pedido de amizade', request.status < 300, `status ${request.status}`);
  const incoming = await bia.call('GET', '/api/account/friends');
  const friendship = JSON.stringify(incoming.json).match(/"id":"(fr[^"]+)"/)?.[1] ?? incoming.json?.friends?.[0]?.id ?? incoming.json?.requests?.[0]?.id;
  check('a outra conta vê o pedido', !!friendship);
  if (friendship) {
    check('aceitar amizade', (await bia.call('PATCH', `/api/account/friends/${friendship}`, { action: 'accept' })).status < 300);
    check('enviar mensagem de chat', (await ana.call('POST', `/api/account/friends/${friendship}/messages`, { body: 'oi, teste ao vivo' })).status < 300);
    const messages = await bia.call('GET', `/api/account/friends/${friendship}/messages`);
    check('amiga recebe a mensagem', JSON.stringify(messages.json).includes('teste ao vivo'));
    check('marcar mensagens como lidas', (await bia.call('POST', `/api/account/friends/${friendship}/messages/read`, {})).status < 300);
  }
}

// ───────────────────────────── F. Solo + Lambdas
section('F. Campanhas solo: EC2 chama a Lambda de conquistas, histórico completo');
let unlockedOnFirst = null;
{
  const testStart = Date.now();
  for (let i = 1; i <= 23; i++) {
    const response = await ana.call('POST', '/api/account/history', {
      mode: 'solo', difficultyId: 'gold', formatId: 'league_knockout', teamName: 'Time Live', champion: i % 5 === 0,
      finishStage: i % 5 === 0 ? 'champion' : 'semifinal', sourceKey: `live-${suffix}-${i}`,
      report: { wins: 8, draws: 2, losses: 1, games: 11, goals: 30, goalsAgainst: 10, career: CAREER, historySnapshot: { formatId: 'league', championId: 't1', marker: `jogos-${i}` } },
    });
    if (i === 1) unlockedOnFirst = response.json?.achievementsUnlocked;
    if (response.status !== 201) { check(`salvar campanha solo ${i}`, false, `status ${response.status} ${JSON.stringify(response.json).slice(0, 120)}`); break; }
    if (i === 23) check('23 campanhas solo salvas (201)', true);
  }
  check('resposta do fim de competição traz conquistas desbloqueadas (vindas da Lambda)', Array.isArray(unlockedOnFirst) && unlockedOnFirst.length > 0, `${unlockedOnFirst?.length ?? 0} conquistas`);
  const dup = await ana.call('POST', '/api/account/history', {
    mode: 'solo', difficultyId: 'gold', formatId: 'league_knockout', teamName: 'Time Live', finishStage: 'semifinal', sourceKey: `live-${suffix}-1`,
    report: { wins: 1, career: CAREER },
  });
  check('gravação repetida (mesma sourceKey) é idempotente', dup.json?.duplicate === true);

  const page1 = await ana.call('GET', '/api/account/history?page=1');
  const page2 = await ana.call('GET', '/api/account/history?page=2');
  const page3 = await ana.call('GET', '/api/account/history?page=3');
  const entries = [...page1.json.history, ...page2.json.history, ...page3.json.history];
  check('todas guardam o relatório completo (sem arquivamento)', entries.length === 23 && entries.every(e => e.report.snapshotArchived !== true && e.report.historySnapshot?.marker), `${entries.length} lidas`);
  const aliasStats = await ana.call('GET', '/api/account/achievements');
  check('conquistas gravadas no banco pela Lambda', JSON.stringify(aliasStats.json).includes('"level"'));

  // As funções foram mesmo chamadas pela EC2 (e não o plano B local): confere nos logs das Lambdas.
  // O CloudWatch pode levar de segundos a mais de um minuto para mostrar os logs: espera até aparecerem.
  for (const fn of ['ucl-achievements']) {
    let count = 0;
    for (let attempt = 0; attempt < 10 && count < 23; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 15000));
      try {
        count = aws('logs', 'filter-log-events', '--region', 'us-east-1', '--log-group-name', `/aws/lambda/${fn}`, '--start-time', String(testStart), '--filter-pattern', 'START', '--query', 'length(events)', '--output', 'text')
          .split(/\s+/).reduce((sum, part) => sum + (Number(part) || 0), 0);
      } catch (error) { console.log('   erro nos logs', String(error.message).slice(0, 120)); }
    }
    check(`${fn} foi invocada pela EC2 (${count} execuções nos logs)`, count >= 23);
  }
}

{
  section('F2. Cron de 15 minutos na Lambda (EventBridge) e foto diária no S3');
  const rule = JSON.parse(aws('events', 'describe-rule', '--region', 'us-east-1', '--name', 'ucl-scheduled-15min'));
  check('regra do EventBridge ativa a cada 15 minutos', rule.State === 'ENABLED' && rule.ScheduleExpression === 'rate(15 minutes)', `${rule.State} ${rule.ScheduleExpression}`);
  const targets = JSON.parse(aws('events', 'list-targets-by-rule', '--region', 'us-east-1', '--rule', 'ucl-scheduled-15min'));
  check('alvo da regra é a Lambda ucl-scheduled', targets.Targets.some(t => t.Arn.endsWith(':function:ucl-scheduled')));
  const out = join(root, 'dist-lambda', 'scheduled-response.json');
  const invoke = JSON.parse(aws('lambda', 'invoke', '--region', 'us-east-1', '--function-name', 'ucl-scheduled', '--cli-binary-format', 'raw-in-base64-out', out));
  check('ucl-scheduled roda no RDS sem erro', invoke.StatusCode === 200 && !invoke.FunctionError, invoke.FunctionError ?? '');
  // Métrica do próprio EventBridge: prova que a regra disparou sozinha (o log da Lambda também conta as invocações manuais).
  const fired = JSON.parse(aws('cloudwatch', 'get-metric-statistics', '--region', 'us-east-1', '--namespace', 'AWS/Events', '--metric-name', 'TriggeredRules',
    '--dimensions', 'Name=RuleName,Value=ucl-scheduled-15min', '--start-time', new Date(Date.now() - 60 * 60 * 1000).toISOString(), '--end-time', new Date().toISOString(),
    '--period', '900', '--statistics', 'Sum', '--output', 'json')).Datapoints.reduce((sum, point) => sum + point.Sum, 0);
  check('a regra disparou sozinha na última hora (métrica do EventBridge)', fired >= 1, `${fired} disparos`);
  const today = new Date().toISOString().slice(0, 10);
  check('Lambda gravou a foto do dia no S3 pelo SDK (backups/<dia>.json)', aws('s3', 'ls', `s3://${bucket}/backups/${today}.json`).includes(`${today}.json`));
  check('S3: prefixo backups/ não é público', (await fetch(`https://${bucket}.s3.amazonaws.com/backups/${today}.json`)).status === 403);
  const latest = await ana.call('GET', '/api/aws/backup/latest');
  check('EC2 lê a foto mais recente do S3 pelo SDK (/api/aws/backup/latest)', latest.status === 200 && latest.json?.key?.startsWith('backups/') && Number.isFinite(latest.json?.users), JSON.stringify(latest.json).slice(0, 100));
}

// ───────────────────────────── G. Online completo
section('G. Competição online completa (2 jogadores com conta, bots, 36 times) pelo WebSocket do Nginx');
{
  const match = await playOnlineMatch({ base, cookies: [ana.cookie, bia.cookie], timeoutMs: 280000, intervalMs: 1200, log: line => console.log('   ', line) });
  check('partida online chegou ao relatório final', match.phase === 'report', `${match.seconds}s, ${match.ticks} ciclos`);
  check('nenhum erro de ação no servidor durante a partida', match.errors.length === 0, JSON.stringify(match.errors));
  await new Promise(resolve => setTimeout(resolve, 6000));
  for (const player of [ana, bia]) {
    // A gravação (e as chamadas às Lambdas) corre depois do relatório: espera até 60 s.
    let online;
    for (let attempt = 0; attempt < 12 && !online; attempt++) {
      if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 5000));
      const history = await player.call('GET', '/api/account/history?page=1');
      online = history.json.history.find(e => e.mode === 'online');
    }
    check(`competição online gravada no RDS na conta de ${player.username}`, !!online, online ? `pontos ${online.competition_points}` : '');
  }
  const ranking = await ana.call('GET', '/api/leaderboards/score');
  check('ranking geral considera as campanhas', ranking.status === 200 && JSON.stringify(ranking.json).includes(ana.username));
}

// ───────────────────────────── Resumo
const failed = results.filter(r => !r.ok);
console.log(`\n== Resumo: ${results.length - failed.length}/${results.length} verificações OK em ${Math.round((Date.now() - startedAt) / 1000)}s`);
if (failed.length) { console.log('Falhas:'); failed.forEach(r => console.log(' -', r.name)); }
console.log(`Usuários de teste criados: live.*.${suffix}`);
process.exit(failed.length ? 1 : 0);
