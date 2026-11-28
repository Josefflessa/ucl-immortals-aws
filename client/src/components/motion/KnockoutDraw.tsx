// SORTEIO DA FASE ELIMINATÓRIA — a transmissão do sorteio que decide os confrontos. Dois sorteios, como na Champions, com a mesma cena:
//  - playoffs (`phase="playoffs"`): no fim da fase de liga. No formato padrão são quatro faixas, em cada uma dois cabeças de chave
//    (9º/10º, 11º/12º, 13º/14º, 15º/16º) contra dois não cabeças (23º/24º, 21º/22º, 19º/20º, 17º/18º). No Modo Personalizado com 17 a 23
//    classificados é uma faixa só, com todos os cabeças contra todos os não cabeças.
//  - oitavas (`phase="oitavas"`): depois dos playoffs. Quatro pares de cabeças (7º/8º, 5º/6º, 3º/4º, 1º/2º, nessa ordem) enfrentam os
//    vencedores de uma faixa de playoff (9–24, 11–22, 13–20, 15–18).
// Os dados vêm da chave real por `drawData.ts` (que também diz quais cenas o formato tem: eliminatória direta e grupos não sorteiam).
// O resultado já está decidido (`pairs`), a animação só o conta.
// A cena, em cada faixa: a urna de vidro com as bolas numeradas (a posição de cada time na tabela) se chocando, uma bola sobe pelo bico da
// urna, vem ao centro, abre ao meio e mostra o time num cartão grande. O cartão voa para a vaga ao lado do cabeça de chave e o duelo
// entra na trilha de confrontos. No fim os duelos aparecem em cartões. Todas as bolas são iguais, sem texto sobre quem pode sair (pedido do
// usuário). Sem brilho, flash nem partícula: só movimento com função.
// Duas versões: "completa" (todas as faixas com a mesma calma) e "meu time" (só a faixa do jogador na calma, as outras rápidas).
// Toque no palco para ir ao fim. Com movimento reduzido a animação já começa no fim.
import type { CSSProperties, ReactNode } from 'react';
import Crest from '../game/Crest';
import { DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, easeOutBack, lerp, seg } from './motionMath';
import type { Cue } from './useTimeline';

export interface DrawTeam { crestId: string; name: string; rank: number; mine?: boolean }
/**
 * Uma faixa do sorteio: `seeds[i]` (cabeça de chave) enfrenta `pool[pairs[i]]`. As duas listas têm o mesmo tamanho (de 1 a 7).
 * Cabeças e pote vêm em ordem de posição na tabela.
 */
export interface DrawBand { seeds: DrawTeam[]; pool: DrawTeam[]; pairs: number[]; label?: string }
/** Os dois sorteios da Champions: playoffs (9º–16º contra 17º–24º) e oitavas (1º–8º contra os vencedores dos playoffs). */
export type DrawPhase = 'playoffs' | 'oitavas';
const plural = (total: number, legs: 1 | 2) => `${total} ${total === 1 ? (legs === 2 ? 'duelo' : 'jogo único') : (legs === 2 ? 'duelos' : 'jogos únicos')}${legs === 2 ? ' de ida e volta' : ''}`;
const PHASE_TEXT: Record<DrawPhase, { title: string; done: string; unit: string; foot: (legs: 1 | 2) => string }> = {
  playoffs: { title: 'Sorteio dos playoffs', done: 'Confrontos definidos', unit: 'Faixa', foot: legs => (legs === 2 ? 'Quem ficou melhor na tabela decide em casa. Os vencedores entram nas oitavas.' : 'Os vencedores entram nas oitavas.') },
  oitavas: { title: 'Sorteio das oitavas', done: 'Oitavas definidas', unit: 'Par', foot: legs => (legs === 2 ? 'Os cabeças de chave decidem em casa. Quartas e semifinais seguem a chave, sem novo sorteio.' : 'Quartas e semifinais seguem a chave, sem novo sorteio.') },
};

export const KNOCKOUT_DRAW_HEIGHT = 720;
const W = 380;
const H = KNOCKOUT_DRAW_HEIGHT;
const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
const GOLD = 'var(--ui-brand-strong)';
const EDGE = 'var(--ui-line-strong)';
const FAINT = 'var(--ui-text-faint)';

// Linha do tempo de uma faixa, em ms "de calma" (a faixa rápida só a comprime). Cada sorteio de uma faixa é uma "puxada": a primeira é a mais
// demorada e as seguintes repetem o mesmo gesto, mais curto. O tempo da faixa cresce com o número de puxadas.
const FAST_SCALE = 0.32;
const INTRO_END = 450;
const OUTRO_MS = 400;
const FINAL_HOLD = 2600;
interface Pull { rise: [number, number]; travel: [number, number]; open: [number, number]; fly: [number, number] }
const pullCache = new Map<number, Pull[]>();
function pullsOf(n: number): Pull[] {
  const cached = pullCache.get(n);
  if (cached) return cached;
  const pulls: Pull[] = [];
  for (let k = 0; k < n; k += 1) {
    if (k === 0) { pulls.push({ rise: [1500, 1900], travel: [1900, 2400], open: [2400, 2750], fly: [3400, 3950] }); continue; }
    const s = pulls[k - 1].fly[1] + 50;
    pulls.push({ rise: [s, s + 300], travel: [s + 300, s + 650], open: [s + 650, s + 900], fly: [s + 1350, s + 1800] });
  }
  pullCache.set(n, pulls);
  return pulls;
}
const lockOf = (pulls: Pull[], k: number) => pulls[k].fly[1];
const bandMs = (n: number) => lockOf(pullsOf(n), n - 1) + OUTRO_MS;

// Medidas do palco (px, no sistema de 380 × 672).
const BOWL_C: [number, number] = [190, 214];
const BOWL_R = 84;
const BALL = 34;
const BALL_LIMIT = BOWL_R - BALL / 2 - 3; // até onde o centro de uma bola pode ir
const NECK: [number, number] = [190, 112];
const HERO: [number, number] = [190, 392];
const HERO_SIZE: [number, number] = [250, 72];
const ROW_Y = [465, 523];
const ROW_SINGLE = 494;
const ROW_H = 50;
const SLOT: [number, number] = [289, 0];
const SLOT_SIZE: [number, number] = [150, ROW_H];
// Com até duas puxadas as duas linhas ficam na tela. Com mais, só a linha da puxada atual (a trilha embaixo guarda o resto).
const rowY = (n: number, k: number) => (n <= 2 ? ROW_Y[k] : ROW_SINGLE);

const poly = (c: number) => `polygon(${c}px 0, 100% 0, 100% calc(100% - ${c}px), calc(100% - ${c}px) 100%, 0 100%, 0 ${c}px)`;

export interface KnockoutDrawPlan { starts: number[]; scales: number[]; finalAt: number; duration: number }

/** Onde cada faixa começa. Com `onlyMine`, as faixas sem o time do jogador correm rápido. */
export function knockoutDrawPlan(bands: DrawBand[], onlyMine: boolean): KnockoutDrawPlan {
  const scales = bands.map(band => (onlyMine && bands.length > 1 && ![...band.seeds, ...band.pool].some(team => team.mine) ? FAST_SCALE : 1));
  const starts: number[] = [];
  let at = 700;
  bands.forEach((band, b) => { starts.push(at); at += bandMs(band.seeds.length) * scales[b]; });
  return { starts, scales, finalAt: at, duration: at + FINAL_HOLD };
}

/**
 * Os pontos do toque no palco: cada toque vai ao próximo (o instante logo antes de a bola seguinte ser puxada) e, depois do
 * último, ao resultado. Em ordem crescente. Nada na tela diz que o toque pula de um em um: quem insiste chega ao fim. O botão
 * "Pular sorteio" é à parte e vai direto ao resultado.
 */
export function knockoutDrawCheckpoints(bands: DrawBand[], onlyMine: boolean): number[] {
  const { starts, scales, finalAt } = knockoutDrawPlan(bands, onlyMine);
  const points = bands.flatMap((band, b) => pullsOf(band.seeds.length).map((pull, k) => starts[b] + (k === 0 ? pull.rise[0] - 400 : pull.rise[0]) * scales[b]));
  return [...points, finalAt];
}

export function knockoutDrawCues(bands: DrawBand[], onlyMine: boolean): Cue[] {
  const { starts, scales, finalAt } = knockoutDrawPlan(bands, onlyMine);
  const cues: Cue[] = [];
  starts.forEach((start, b) => {
    const s = scales[b];
    const pulls = pullsOf(bands[b].seeds.length);
    cues.push({ at: start + 250 * s, sound: 'tap' });
    pulls.forEach((pull, k) => {
      cues.push({ at: start + pull.rise[0] * s, sound: 'select' });
      cues.push({ at: start + pull.open[0] * s, sound: 'revealSilver' });
      cues.push({ at: start + lockOf(pulls, k) * s, sound: 'place' });
    });
  });
  cues.push({ at: finalAt + 150, sound: 'success' });
  return cues;
}

// ── A urna: a máquina de sorteio. Todos os não cabeças que ainda não saíram estão dentro (8, 6, 4, 2). As bolas caem, o jato de ar do fundo as
// joga para cima, elas batem nas paredes e entre si. Antes de sair, a bola escolhida é levada ao topo, perto do bico.
// Simulado uma vez por faixa, em passos de 10 ms, e lido por interpolação (a cena continua sendo função de t). ──
const STEP_MS = 10;
const GRAVITY = 760;
const JET = 1900;
const MAX_SPEED = 560;
const simCache = new Map<string, number[][]>();
/** `stops[j]`: quando a bola j sai da urna (e é conduzida ao bico antes disso), ou null se ela fica. `end`: até quando simular. */
function simulate(key: string, band: number, stops: (number | null)[], end: number): number[][] {
  const cached = simCache.get(key);
  if (cached) return cached;
  let seed = 977 + band * 131;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const balls = stops.map((stop, j) => {
    const a = rand() * Math.PI * 2; const r = rand() * (BALL_LIMIT - 8);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: (rand() - 0.5) * 500, vy: (rand() - 0.5) * 500, rot: 0, stop, phase: j * 1.7 };
  });
  const dt = STEP_MS / 1000;
  const frames: number[][] = [];
  for (let ms = 0; ms <= end; ms += STEP_MS) {
    frames.push(balls.flatMap(b => [b.x, b.y, b.rot]));
    const active = balls.filter(b => b.stop === null || ms < b.stop);
    for (const b of active) {
      let ax = 0; let ay = GRAVITY;
      // O jato de ar sopra do fundo da urna, em ondas, e empurra as bolas de baixo para cima.
      if (b.y > -10) ay -= JET * (0.55 + 0.45 * Math.sin(ms / 230 + b.phase)) * Math.min(1, (b.y + 10) / 50);
      // A bola escolhida é levada ao topo, ao bico, no último meio segundo.
      if (b.stop !== null && ms > b.stop - 550) {
        const k = seg(ms, b.stop - 550, b.stop);
        ax += (0 - b.x) * 90 * k - b.vx * 5 * k; ay += (-BALL_LIMIT - b.y) * 90 * k - b.vy * 5 * k - GRAVITY * k;
      }
      b.vx += ax * dt; b.vy += ay * dt;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > MAX_SPEED) { b.vx *= MAX_SPEED / speed; b.vy *= MAX_SPEED / speed; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += (b.vx * dt) / (BALL / 2);
      const d = Math.hypot(b.x, b.y);
      if (d > BALL_LIMIT) {
        const nx = b.x / d; const ny = b.y / d; const dot = b.vx * nx + b.vy * ny;
        if (dot > 0) { b.vx -= 1.8 * dot * nx; b.vy -= 1.8 * dot * ny; }
        b.x = nx * BALL_LIMIT; b.y = ny * BALL_LIMIT;
      }
    }
    for (let p = 0; p < active.length; p++) {
      for (let q = p + 1; q < active.length; q++) {
        const a = active[p]; const c = active[q]; const dx = c.x - a.x; const dy = c.y - a.y; const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < BALL) {
          const nx = dx / dist; const ny = dy / dist; const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
          if (rel > 0) { a.vx -= rel * nx * 0.9; a.vy -= rel * ny * 0.9; c.vx += rel * nx * 0.9; c.vy += rel * ny * 0.9; }
          const push = (BALL - dist) / 2; a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
        }
      }
    }
  }
  simCache.set(key, frames);
  return frames;
}
function ballIn(frames: number[][], j: number, u: number): { x: number; y: number; rot: number } {
  const f = Math.min(Math.max(u, 0) / STEP_MS, frames.length - 1);
  const i = Math.floor(f); const n = Math.min(i + 1, frames.length - 1); const k = f - i;
  const at = (c: number) => lerp(frames[i][j * 3 + c], frames[n][j * 3 + c], k);
  return { x: BOWL_C[0] + at(0), y: BOWL_C[1] + at(1), rot: at(2) };
}

/** As bolas dentro da urna na faixa `b`: as da faixa (que saem, uma por puxada) e as das faixas seguintes (que ficam). */
function ballsFor(bands: DrawBand[], b: number) {
  return bands.slice(b).flatMap((band, offset) => band.pool.map((team, poolIndex) => ({ team, pull: offset === 0 ? band.pairs.indexOf(poolIndex) : -1 })));
}

const ranksOf = (teams: DrawTeam[]) => (teams.length === 1 ? `${teams[0].rank}` : `${teams[0].rank}–${teams[teams.length - 1].rank}`);

export default function KnockoutDraw({ t, bands, onlyMine = false, phase = 'playoffs', legs = 2 }: { t: number; bands: DrawBand[]; onlyMine?: boolean; phase?: DrawPhase; legs?: 1 | 2 }) {
  const words = PHASE_TEXT[phase];
  const { starts, scales, finalAt } = knockoutDrawPlan(bands, onlyMine);
  const started = t >= starts[0];
  const done = t >= finalAt;
  let current = 0;
  starts.forEach((start, b) => { if (t >= start) current = b; });
  const band = bands[current];
  const n = band.seeds.length;
  const pulls = pullsOf(n);
  const total = bands.reduce((sum, item) => sum + item.seeds.length, 0);
  const u = Math.max(0, (t - starts[current]) / scales[current]);
  const span = bandMs(n);
  const intro = easeOut(seg(u, 0, INTRO_END));
  const outro = seg(u, span - OUTRO_MS, span);
  const boardOpacity = intro * (1 - outro);
  const boardShift = (1 - intro) * 36 - outro * 36;
  const balls = ballsFor(bands, current);
  const frames = simulate(`${current}:${n}:${balls.map(ball => ball.pull).join()}`, current, balls.map(ball => (ball.pull >= 0 ? pulls[ball.pull].rise[0] : null)), span);
  const activeRow = pulls.findIndex((_, k) => u < lockOf(pulls, k));
  const since = t - finalAt;
  const stageFade = done ? 1 - easeOut(seg(since, 0, 350)) : 1;

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <div style={{ position: 'relative', width: '100%', maxWidth: W, aspectRatio: `${W} / ${H}`, ...GAME }}>
        <Header words={words} done={done} current={current} total={bands.length} started={started} />
        <Pills bands={bands} current={current} started={started} done={done} />

        {started ? (
          <div style={{ position: 'absolute', inset: 0, opacity: stageFade, pointerEvents: 'none' }}>
            <Bowl />
            <div style={{ position: 'absolute', inset: 0, opacity: boardOpacity, transform: `translate3d(${(boardShift / W) * 100}%, 0, 0)`, willChange: 'transform, opacity' }}>
              {balls.map((ball, j) => <PoolBall key={j} ball={ball} j={j} u={u} frames={frames} pulls={pulls} />)}
              <Caption band={band} u={u} pulls={pulls} legs={legs} />
              {band.pairs.map((_, k) => <HeroCard key={k} band={band} k={k} u={u} pulls={pulls} />)}
              {band.seeds.map((seed, i) => <TieRow key={i} n={n} seed={seed} opp={band.pool[band.pairs[i]]} u={u} i={i} active={activeRow === i} pulls={pulls} />)}
            </div>
            <Tracker bands={bands} t={t} starts={starts} scales={scales} />
          </div>
        ) : null}

        {done ? <Final words={words} bands={bands} since={since} total={total} legs={legs} /> : null}
      </div>
    </div>
  );
}

/** Cartão chanfrado de contorno fino: o contorno é a forma de baixo e o miolo é a mesma forma menor. */
function Bevel({ style, cut = 8, edge = EDGE, bg = 'var(--ui-surface-2)', children, innerStyle }: { style: CSSProperties; cut?: number; edge?: string; bg?: string; children?: ReactNode; innerStyle?: CSSProperties }) {
  return (
    <div style={{ boxSizing: 'border-box', padding: 1.5, clipPath: poly(cut), background: edge, ...style }}>
      <div style={{ width: '100%', height: '100%', clipPath: poly(Math.max(cut - 1, 0)), background: bg, ...innerStyle }}>{children}</div>
    </div>
  );
}

function Header({ words, done, current, total, started }: { words: (typeof PHASE_TEXT)[DrawPhase]; done: boolean; current: number; total: number; started: boolean }) {
  const right = done ? 'Fase eliminatória' : !started ? 'Em instantes' : total === 1 ? 'Sorteio único' : `${words.unit} ${current + 1} de ${total}`;
  return (
    <Bevel cut={10} edge={GOLD} bg="var(--ui-surface-1)" style={{ position: 'absolute', ...pct(16, 8), width: `${(348 / W) * 100}%`, height: `${(44 / H) * 100}%` }} innerStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 14px' }}>
      <span style={{ ...DISPLAY, fontSize: 18, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ui-text)' }}>{done ? words.done : words.title}</span>
      <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: GOLD }}>{right}</span>
    </Bevel>
  );
}

/** As faixas: a atual em ouro, as feitas com marca, as próximas apagadas. Com uma faixa só não há o que mostrar. */
function Pills({ bands, current, started, done }: { bands: DrawBand[]; current: number; started: boolean; done: boolean }) {
  if (bands.length < 2) return null;
  const gap = 8;
  const width = (348 - gap * (bands.length - 1)) / bands.length;
  return (
    <>
      {bands.map((band, i) => {
        const state = done || (started && i < current) ? 'done' : started && i === current ? 'now' : 'next';
        return (
          <Bevel key={i} cut={5} edge={state === 'now' ? GOLD : 'var(--ui-line-subtle)'} bg={state === 'now' ? 'var(--ui-surface-3, var(--ui-surface-2))' : 'var(--ui-surface-1)'}
            style={{ position: 'absolute', ...pct(16 + i * (width + gap), 60), width: `${(width / W) * 100}%`, height: `${(24 / H) * 100}%`, opacity: state === 'next' ? 0.55 : 1 }}
            innerStyle={{ display: 'grid', placeItems: 'center' }}>
            <span className="tabular-nums" style={{ fontSize: 9.5, fontWeight: 900, whiteSpace: 'nowrap', color: state === 'now' ? GOLD : state === 'done' ? 'var(--ui-text-muted)' : FAINT }}>{state === 'done' ? '✓' : ''}{band.label ?? `${ranksOf(band.seeds)} × ${ranksOf(band.pool)}`}</span>
          </Bevel>
        );
      })}
    </>
  );
}

/** A urna de vidro: aro, bico por onde a bola sai, base. */
function Bowl() {
  return (
    <>
      <div style={{ position: 'absolute', ...pct(BOWL_C[0] - 16, 120), width: `${(32 / W) * 100}%`, height: `${(14 / H) * 100}%`, border: `3px solid ${EDGE}`, borderBottom: 'none', borderRadius: '4px 4px 0 0', background: 'var(--ui-surface-1)' }} />
      <div style={{ position: 'absolute', ...pct(BOWL_C[0] - BOWL_R, BOWL_C[1] - BOWL_R), width: `${((BOWL_R * 2) / W) * 100}%`, height: `${((BOWL_R * 2) / H) * 100}%`, borderRadius: '50%', border: `3px solid ${EDGE}`, background: 'var(--ui-surface-2)', boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', ...pct(BOWL_C[0] - BOWL_R + 12, BOWL_C[1] - BOWL_R + 12), width: `${((BOWL_R * 2 - 24) / W) * 100}%`, height: `${((BOWL_R * 2 - 24) / H) * 100}%`, borderRadius: '50%', border: '1px solid var(--ui-line-subtle)', boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', ...pct(BOWL_C[0] - 46, BOWL_C[1] + BOWL_R - 2), width: `${(92 / W) * 100}%`, height: `${(14 / H) * 100}%`, clipPath: 'polygon(8% 0, 92% 0, 100% 100%, 0 100%)', background: EDGE }} />
    </>
  );
}

/** Bola numerada (a posição na tabela). Abre em duas metades quando `open` > 0. */
function Ball({ x, y, scale, rot, open, n }: { x: number; y: number; scale: number; rot: number; open: number; n: number }) {
  const half = (side: -1 | 1): CSSProperties => ({ position: 'absolute', inset: 0, borderRadius: '50%', boxSizing: 'border-box', border: `2px solid ${GOLD}`, background: 'var(--ui-surface-1)', clipPath: side < 0 ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)', transform: `translate3d(${side * open * 26}px, 0, 0) rotate(${side * open * 22}deg)`, opacity: 1 - open * 0.85, display: 'grid', placeItems: 'center' });
  const label = <span style={{ ...DISPLAY, fontSize: 15, color: 'var(--ui-text)' }}>{n}</span>;
  return (
    <div style={{ position: 'absolute', ...pct(x, y), width: BALL, height: BALL, marginLeft: -BALL / 2, marginTop: -BALL / 2, transform: `scale(${scale}) rotate(${rot}rad)`, willChange: 'transform' }}>
      <div style={half(-1)}>{label}</div>
      <div style={half(1)}>{label}</div>
      <div style={{ position: 'absolute', left: 3, right: 3, top: '50%', height: 1, background: 'var(--ui-line-subtle)', opacity: 1 - open }} />
    </div>
  );
}

function PoolBall({ ball, j, u, frames, pulls }: { ball: { team: DrawTeam; pull: number }; j: number; u: number; frames: number[][]; pulls: Pull[] }) {
  const rest = ballIn(frames, j, u);
  if (ball.pull < 0) return <Ball x={rest.x} y={rest.y} scale={1} rot={rest.rot} open={0} n={ball.team.rank} />;
  const pull = pulls[ball.pull];
  if (u >= pull.open[1]) return null;
  let { x, y } = rest;
  let scale = 1;
  let rot = rest.rot;
  let open = 0;
  if (u >= pull.rise[0]) {
    const from = ballIn(frames, j, pull.rise[0]);
    const rise = easeOut(seg(u, pull.rise[0], pull.rise[1]));
    x = lerp(from.x, NECK[0], rise); y = lerp(from.y, NECK[1], rise); rot = from.rot * (1 - rise * 0.6); scale = lerp(1, 1.1, rise);
    const travel = easeInOut(seg(u, pull.travel[0], pull.travel[1]));
    if (travel > 0) {
      x = lerp(NECK[0], HERO[0], travel); y = lerp(NECK[1], HERO[1], travel) - 16 * Math.sin(Math.PI * travel); scale = lerp(1.1, 2.0, travel); rot = from.rot * 0.4 * (1 - travel);
    }
    open = easeInOut(seg(u, pull.open[0], pull.open[1]));
  }
  return <Ball x={x} y={y} scale={scale} rot={rot} open={open} n={ball.team.rank} />;
}

function Face({ team, size, name }: { team: DrawTeam; size: number; name: number }) {
  return (
    <>
      <Crest crestId={team.crestId} name={team.name} size={size} />
      <div style={{ minWidth: 0, lineHeight: 1.1 }}>
        <div style={{ fontSize: Math.max(9, name * 0.5), fontWeight: 800, letterSpacing: '.12em', color: team.mine ? GOLD : FAINT }}>{team.rank}º{team.mine ? ' · SEU TIME' : ''}</div>
        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: name, fontWeight: 900, color: team.mine ? GOLD : 'var(--ui-text)' }}>{team.name}</div>
      </div>
    </>
  );
}

/** O cartão que sai da bola, cresce no centro e voa para a vaga ao lado do cabeça de chave. */
function HeroCard({ band, k, u, pulls }: { band: DrawBand; k: number; u: number; pulls: Pull[] }) {
  const pull = pulls[k];
  if (u < pull.open[0] || u >= lockOf(pulls, k)) return null;
  const team = band.pool[band.pairs[k]];
  const grow = seg(u, pull.open[0] + 60, pull.open[1] + 250);
  const fly = easeInOut(seg(u, pull.fly[0], pull.fly[1]));
  const size = lerp(0.35, 1, easeOutBack(grow));
  const w = lerp(HERO_SIZE[0], SLOT_SIZE[0], fly);
  const h = lerp(HERO_SIZE[1], SLOT_SIZE[1], fly);
  const cx = lerp(HERO[0], SLOT[0], fly);
  const cy = lerp(HERO[1], rowY(band.seeds.length, k), fly);
  return (
    <Bevel cut={lerp(12, 8, fly)} edge={GOLD} bg="var(--ui-surface-1)" style={{ position: 'absolute', ...pct(cx - w / 2, cy - h / 2), width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`, transform: `scale(${size})`, opacity: easeOut(seg(u, pull.open[0], pull.open[0] + 150)), willChange: 'transform' }} innerStyle={{ display: 'flex', alignItems: 'center', gap: lerp(14, 8, fly), padding: `0 ${lerp(18, 8, fly)}px` }}>
      <Face team={team} size={lerp(48, 26, fly)} name={lerp(20, 12, fly)} />
    </Bevel>
  );
}

/** O que está acontecendo, em palavras: de quem é o adversário sorteado agora, quem pode sair (em escudos) e, depois do cartão, quem recebe quem. */
function Caption({ band, u, pulls, legs }: { band: DrawBand; u: number; pulls: Pull[]; legs: 1 | 2 }) {
  const n = band.seeds.length;
  const k = pulls.findIndex((_, i) => u < lockOf(pulls, i));
  let top = 'Faixa concluída';
  let sub: ReactNode = 'Os duelos entram na trilha';
  if (k !== -1) {
    const seed = band.seeds[k];
    const opp = band.pool[band.pairs[k]];
    const revealed = u >= pulls[k].open[0] + 200;
    top = revealed ? `${opp.name} enfrenta ${seed.name}` : n > 1 && k === n - 1 ? `Último da urna: adversário de ${seed.name}` : `Sorteando o adversário de ${seed.name}`;
    sub = revealed ? (legs === 2 ? `Ida em casa do ${opp.name}, volta em casa do ${seed.name}` : 'Jogo único') : null;
  }
  return (
    <div style={{ position: 'absolute', ...pct(0, 314), width: '100%', textAlign: 'center', padding: '0 20px', boxSizing: 'border-box' }}>
      <div style={{ fontSize: 13, fontWeight: 900, color: 'var(--ui-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{top}</div>
      <div style={{ marginTop: 3, minHeight: 16, fontSize: 10, fontWeight: 700, color: 'var(--ui-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
    </div>
  );
}

/** Um confronto da faixa: o cabeça de chave, o "×" e a vaga do adversário (o cartão sorteado cai nela). Com mais de duas puxadas, só a da vez. */
function TieRow({ n, seed, opp, u, i, active, pulls }: { n: number; seed: DrawTeam; opp: DrawTeam; u: number; i: number; active: boolean; pulls: Pull[] }) {
  const lock = lockOf(pulls, i);
  const locked = u >= lock;
  let opacity = 1;
  if (n > 2) {
    const start = i === 0 ? 0 : lockOf(pulls, i - 1) + 300;
    opacity = easeOut(seg(u, start, start + 200)) * (1 - seg(u, lock + 100, lock + 300));
    if (opacity <= 0) return null;
  }
  const y = rowY(n, i);
  const status = active ? 'SORTEANDO' : 'AGUARDA';
  return (
    <div style={{ opacity }}>
      <Bevel cut={8} edge={seed.mine ? GOLD : active ? 'var(--ui-line-strong)' : 'var(--ui-line-subtle)'} style={{ position: 'absolute', ...pct(16, y - ROW_H / 2), width: `${(150 / W) * 100}%`, height: `${(ROW_H / H) * 100}%` }} innerStyle={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' }}>
        <Face team={seed} size={26} name={12} />
      </Bevel>
      <div style={{ position: 'absolute', ...pct(190, y), width: 28, marginLeft: -14, marginTop: -9, textAlign: 'center', ...DISPLAY, fontSize: 15, color: active ? GOLD : FAINT }}>×</div>
      {locked ? (
        <Bevel cut={8} edge={opp.mine ? GOLD : 'var(--ui-line-subtle)'} style={{ position: 'absolute', ...pct(SLOT[0] - SLOT_SIZE[0] / 2, y - ROW_H / 2), width: `${(SLOT_SIZE[0] / W) * 100}%`, height: `${(ROW_H / H) * 100}%` }} innerStyle={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' }}>
          <Face team={opp} size={26} name={12} />
        </Bevel>
      ) : (
        <Bevel cut={8} edge={active ? GOLD : 'var(--ui-line-subtle)'} bg="var(--ui-surface-1)" style={{ position: 'absolute', ...pct(SLOT[0] - SLOT_SIZE[0] / 2, y - ROW_H / 2), width: `${(SLOT_SIZE[0] / W) * 100}%`, height: `${(ROW_H / H) * 100}%`, opacity: active ? 1 : 0.6 }} innerStyle={{ display: 'grid', placeItems: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '.14em', color: active ? GOLD : FAINT }}>{status}</span>
        </Bevel>
      )}
    </div>
  );
}

/** A trilha dos confrontos: cada duelo fechado ocupa a sua casa, na ordem em que saiu. Três por linha, cabem até nove. */
function Tracker({ bands, t, starts, scales }: { bands: DrawBand[]; t: number; starts: number[]; scales: number[] }) {
  let index = 0;
  return (
    <>
      <div style={{ position: 'absolute', ...pct(16, 562), fontSize: 10, fontWeight: 800, letterSpacing: '.14em', textTransform: 'uppercase', color: FAINT }}>Confrontos sorteados</div>
      {bands.flatMap((band, bi) => {
        const pulls = pullsOf(band.seeds.length);
        return band.seeds.map((seed, i) => {
          const slot = index; index += 1;
          const opp = band.pool[band.pairs[i]];
          const p = easeOut(seg((t - starts[bi]) / scales[bi], lockOf(pulls, i), lockOf(pulls, i) + 350));
          const mine = seed.mine || opp.mine;
          return (
            <Bevel key={slot} cut={5} edge={p > 0 && mine ? GOLD : 'var(--ui-line-subtle)'} bg={p > 0 ? 'var(--ui-surface-2)' : 'var(--ui-surface-1)'}
              style={{ position: 'absolute', ...pct(16 + (slot % 3) * 118, 582 + Math.floor(slot / 3) * 46), width: `${(112 / W) * 100}%`, height: `${(40 / H) * 100}%`, opacity: 0.5 + 0.5 * p }}
              innerStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '0 10px' }}>
              {p > 0 ? (
                <>
                  <span style={{ display: 'inline-flex', flex: 'none', transform: `scale(${lerp(1.5, 1, p)})` }}><Crest crestId={seed.crestId} name={seed.name} size={22} /></span>
                  <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 900, whiteSpace: 'nowrap', color: 'var(--ui-text-muted)' }}>{seed.rank}º × {opp.rank}º</span>
                  <span style={{ display: 'inline-flex', flex: 'none', transform: `scale(${lerp(1.5, 1, p)})` }}><Crest crestId={opp.crestId} name={opp.name} size={22} /></span>
                </>
              ) : <span style={{ margin: '0 auto', fontSize: 11, fontWeight: 800, color: FAINT }}>{slot + 1}</span>}
            </Bevel>
          );
        });
      })}
    </>
  );
}

/** O resultado final: os duelos em cartões, entrando um a um. */
function Final({ words, bands, since, total, legs }: { words: (typeof PHASE_TEXT)[DrawPhase]; bands: DrawBand[]; since: number; total: number; legs: 1 | 2 }) {
  const ties = bands.flatMap(band => band.seeds.map((seed, i) => ({ seed, opp: band.pool[band.pairs[i]] })));
  return (
    <>
      {ties.map(({ seed, opp }, n) => {
        const p = easeOut(seg(since, 250 + n * 80, 250 + n * 80 + 450));
        const mine = seed.mine || opp.mine;
        return (
          <Bevel key={n} cut={9} edge={mine ? GOLD : 'var(--ui-line-subtle)'}
            style={{ position: 'absolute', ...pct(16 + (n % 2) * 180, 104 + Math.floor(n / 2) * 96), width: `${(168 / W) * 100}%`, height: `${(86 / H) * 100}%`, opacity: p, transform: `translate3d(0, ${(1 - p) * 14}px, 0)` }}
            innerStyle={{ display: 'grid', gridTemplateColumns: '1fr 18px 1fr', alignItems: 'center', padding: '0 8px', gap: 2 }}>
            <FinalSide team={seed} />
            <span style={{ ...DISPLAY, fontSize: 14, textAlign: 'center', color: FAINT }}>×</span>
            <FinalSide team={opp} />
            {mine ? <span style={{ position: 'absolute', left: '50%', bottom: 5, transform: 'translateX(-50%)', fontSize: 8, fontWeight: 900, letterSpacing: '.14em', color: GOLD }}>SEU TIME</span> : null}
          </Bevel>
        );
      })}
      <div style={{ position: 'absolute', ...pct(0, 104 + Math.ceil(total / 2) * 96 + 8), width: '100%', textAlign: 'center', padding: '0 28px', boxSizing: 'border-box', opacity: easeOut(seg(since, 900, 1400)) }}>
        <div style={{ fontSize: 13, fontWeight: 900, color: 'var(--ui-text)' }}>{plural(total, legs)}</div>
        <div style={{ marginTop: 3, fontSize: 11, fontWeight: 700, color: 'var(--ui-text-muted)' }}>{words.foot(legs)}</div>
      </div>
    </>
  );
}

function FinalSide({ team }: { team: DrawTeam }) {
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 3, minWidth: 0 }}>
      <Crest crestId={team.crestId} name={team.name} size={32} />
      <div style={{ maxWidth: '100%', overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, textAlign: 'center', lineHeight: 1.1, fontSize: 10, fontWeight: 900, color: team.mine ? GOLD : 'var(--ui-text)' }}>{team.name}</div>
      <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '.1em', color: FAINT }}>{team.rank}º</div>
    </div>
  );
}
