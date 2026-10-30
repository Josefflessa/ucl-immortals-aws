import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../random';
import { generateBotTeam } from '../gameEngine';
import type { MatchEvent, PlayKind } from '../engine/teamModel';
import { PLAY_VARIANTS, strikeClassOf, type PlayVariant } from '../playVariants';
import { buildDangerTimeline, DANGER_KINDS, type DangerOutcome } from './plays';
import { kickoffPositions } from './flow';
import { BALL_SLOT, SLOT_COUNT } from './geometry';
import { drawBall, planBallPath, portraitNudge, sampleDrawn, type BallFrame } from './ballPath';

// A pitch drawn at 8 px per metre, every portrait 15 px in radius and the ball 3 px.
const K = 8;
const REACH = 18;
const FRAME_MS = 16;

function plays() {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(5));
  const home = generateBotTeam('H', 0.7), away = generateBotTeam('A', 0.7);
  vi.restoreAllMocks();
  const sides = {
    left: { teamId: home.id, playerIds: home.players.slice(0, 11).map(p => p.id), formationId: home.formationId },
    right: { teamId: away.id, playerIds: away.players.slice(0, 11).map(p => p.id), formationId: away.formationId },
  };
  const out: { name: string; kind: PlayKind; variant: PlayVariant; d: ReturnType<typeof buildDangerTimeline> }[] = [];
  for (const kind of DANGER_KINDS) for (const variant of PLAY_VARIANTS[kind]) for (const outcome of ['goal', 'save', 'miss', 'duel'] as DangerOutcome[]) {
    const defending = outcome === 'save' || outcome === 'duel';
    const event: MatchEvent = {
      minute: 10, type: outcome, description: '', teamId: defending ? away.id : home.id,
      playerId: kind === 'own_goal' && outcome === 'goal' ? undefined : defending ? away.players[outcome === 'save' ? 0 : 3].id : home.players[10].id,
      opponentId: defending ? home.players[10].id : away.players[0].id,
      play: { kind, attackerId: home.players[10].id, defenderId: away.players[3].id, goalkeeperId: away.players[0].id },
    };
    try {
      out.push({ name: `${kind}/${variant}/${outcome}`, kind, variant, d: buildDangerTimeline({ sides, attackSide: 'left', event, outcome, prev: kickoffPositions(sides, 'left'), sentOff: new Set(), entry: 'cut', seed: 7, variant }) });
    } catch { /* a combination the play does not allow */ }
  }
  return out;
}

/** Plays a timeline frame by frame: the drawn ball (px) and, while held, its holder. */
function run(d: ReturnType<typeof buildDangerTimeline>) {
  const plan = planBallPath(d.timeline, d.touches, d.setPiece);
  let now = 0;
  const pos = new Float32Array(SLOT_COUNT * 3);
  const scratch = new Float32Array(SLOT_COUNT * 3);
  const frame: BallFrame = {
    kx: K, ky: K,
    center: s => {
      const c = { x: pos[s * 3] * K, y: pos[s * 3 + 1] * K - pos[s * 3 + 2] * K * 0.5 };
      const n = portraitNudge(plan, s, now, frame, c);
      return { x: c.x + n.x, y: c.y + n.y };
    },
    reach: () => REACH,
    offset: () => ({ x: 0, y: 0 }),
    project: p => ({ x: p.x * K, y: p.y * K }),
    lift: z => z * K * 0.5,
  };
  const frames: { t: number; x: number; y: number; tx: number; ty: number; holder: number; centers: Float32Array }[] = [];
  for (let t = 0; t <= d.timeline.duration; t += FRAME_MS) {
    now = t;
    sampleDrawn(d.timeline, t, pos, scratch);
    const tx = pos[BALL_SLOT * 3] * K, ty = pos[BALL_SLOT * 3 + 1] * K - pos[BALL_SLOT * 3 + 2] * K * 0.5;
    const b = drawBall(plan, t, frame, tx, ty);
    const centers = new Float32Array(BALL_SLOT * 2);
    for (let s = 0; s < BALL_SLOT; s++) { const c = frame.center(s); centers[s * 2] = c.x; centers[s * 2 + 1] = c.y; }
    frames.push({ t, x: tx + b.dx, y: ty + b.dy, tx, ty, holder: b.holder, centers });
  }
  return { plan, frames };
}

describe('bola desenhada', () => {
  // Every combination played once, shared by the checks below.
  const all = plays().map(p => ({ ...p, ...run(p.d) }));
  // Measured over every combination: the drawn ball never moves more than this beyond what its true
  // path moves in one frame (a jump), at 8 px per metre.
  const MAX_EXTRA_PX = 8;

  it('a bola nunca salta: de um quadro ao outro anda no máximo um pouco mais que a bola real', () => {
    for (const { name, frames } of all) {
      for (let i = 1; i < frames.length; i++) {
        const a = frames[i - 1], b = frames[i];
        if (b.t < 460) continue; // the entry cut re-places everyone in the dark
        const extra = Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(b.tx - a.tx, b.ty - a.ty);
        expect(extra, `${name} aos ${b.t} ms`).toBeLessThan(MAX_EXTRA_PX);
      }
    }
  });

  it('com a posse, a bola fica na borda do retrato de quem a conduz (com o vai e vem da passada)', () => {
    for (const { name, frames } of all) {
      for (const f of frames) {
        if (f.holder < 0) continue;
        const g = Math.hypot(f.x - f.centers[f.holder * 2], f.y - f.centers[f.holder * 2 + 1]);
        // On the edge, going out and back a little with his stride (up to 0.16 m).
        expect(g - REACH, `${name} aos ${f.t} ms`).toBeGreaterThan(-0.5);
        expect(g - REACH, `${name} aos ${f.t} ms`).toBeLessThan(0.16 * K + 0.5);
      }
    }
  });

  it('ao sair e ao chegar, a bola parte da borda de um retrato e chega na borda do outro', () => {
    for (const { name, plan, frames } of all) {
      for (const p of plan.phases) {
        if (p.kind !== 'free') continue;
        for (const [anchor, t] of [[p.from, p.t0], [p.to, p.t1]] as const) {
          if (!anchor) continue;
          const f = frames[Math.round(t / FRAME_MS)];
          if (!f || f.t < 460) continue;
          const g = Math.hypot(f.x - f.centers[anchor.slot * 2], f.y - f.centers[anchor.slot * 2 + 1]);
          expect(g, `${name}: slot ${anchor.slot} aos ${f.t} ms`).toBeGreaterThan(REACH - 4);
        }
      }
    }
  });

  it('cabeceio de cruzamento é de primeira: o finalizador não domina a bola nem ela espera por ele', () => {
    let checked = 0;
    for (const { name, kind, variant, d, plan, frames } of all) {
      if (kind !== 'cross' || strikeClassOf(kind, variant) !== 'header' || d.epic) continue;
      const finisher = d.cast.find(c => c.role === 'finisher')?.slot;
      const strike = [...d.touches].reverse().find(t => t.slot === finisher);
      if (finisher === undefined || !strike) continue;
      checked++;
      const holding = plan.phases.some(p => p.kind === 'held' && p.slot === finisher && p.t0 <= strike.t + 1 && p.t1 >= strike.t - 1);
      expect(holding, `${name}: domina antes de finalizar`).toBe(false);
      // And it does not hang where it is met: it is still flying in the frames before the touch.
      const at = frames.findIndex(f => f.t >= strike.t);
      for (let i = Math.max(1, at - 3); i < at; i++) {
        const step = Math.hypot(frames[i].x - frames[i - 1].x, frames[i].y - frames[i - 1].y);
        expect(step, `${name}: bola parada antes do toque aos ${frames[i].t} ms`).toBeGreaterThan(1);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('na bola parada, o retrato do batedor não cobre a bola antes da cobrança', () => {
    for (const { name, d, plan, frames } of all) {
      if (!d.setPiece) continue;
      for (const n of plan.nudges) {
        for (const f of frames) {
          if (f.t < 460 || f.t >= n.t) continue;
          const g = Math.hypot(f.tx - f.centers[n.slot * 2], f.ty - f.centers[n.slot * 2 + 1]);
          expect(g, `${name} aos ${f.t} ms`).toBeGreaterThan(REACH - 1);
        }
      }
    }
  });
});
