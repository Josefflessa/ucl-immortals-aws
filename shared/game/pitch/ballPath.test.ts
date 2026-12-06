import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../random';
import { generateBotTeam } from '../gameEngine';
import type { MatchEvent, PlayKind } from '../engine/teamModel';
import { duelStylesFor, epicFinishesFor, finishesFor, PLAY_VARIANTS, strikeClassOf, type FinishStyle, type PlayVariant } from '../playVariants';
import { buildDangerTimeline, DANGER_KINDS, type DangerOutcome } from './plays';
import { kickoffPositions } from './flow';
import { buildShootoutKick } from './shootout';
import { BALL_SLOT, SLOT_COUNT } from './geometry';
import { carrierAt, drawBall, planBallPath, ringAt, portraitNudge, sampleDrawn, type BallFrame } from './ballPath';

// A pitch drawn at 8 px per metre, every portrait 15 px in radius and the ball 3 px.
const K = 8;
const REACH = 18;
const FRAME_MS = 16;

function sidesFor() {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(5));
  const home = generateBotTeam('H', 0.7), away = generateBotTeam('A', 0.7);
  vi.restoreAllMocks();
  return { home, away, sides: {
    left: { teamId: home.id, playerIds: home.players.slice(0, 11).map(p => p.id), formationId: home.formationId },
    right: { teamId: away.id, playerIds: away.players.slice(0, 11).map(p => p.id), formationId: away.formationId },
  } };
}

function cornerPlay({ home, away, sides }: ReturnType<typeof sidesFor>, attackSide: 'left' | 'right', entry: 'fade' | 'cut', variant: PlayVariant) {
  const atk = attackSide === 'left' ? home : away, def = attackSide === 'left' ? away : home;
  const event: MatchEvent = {
    minute: 10, type: 'goal', description: '', teamId: atk.id, playerId: atk.players[10].id, opponentId: def.players[0].id,
    play: { kind: 'corner', attackerId: atk.players[10].id, defenderId: def.players[3].id, goalkeeperId: def.players[0].id },
  };
  try {
    return buildDangerTimeline({ sides, attackSide, event, outcome: 'goal', prev: kickoffPositions(sides, 'left'), sentOff: new Set(), entry, seed: 7, variant });
  } catch { return null; }
}

function plays(entry: 'fade' | 'cut' = 'cut', outcomes: readonly DangerOutcome[] = ['goal', 'save', 'miss', 'duel']) {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(5));
  const home = generateBotTeam('H', 0.7), away = generateBotTeam('A', 0.7);
  vi.restoreAllMocks();
  const sides = {
    left: { teamId: home.id, playerIds: home.players.slice(0, 11).map(p => p.id), formationId: home.formationId },
    right: { teamId: away.id, playerIds: away.players.slice(0, 11).map(p => p.id), formationId: away.formationId },
  };
  const out: { name: string; kind: PlayKind; variant: PlayVariant; d: ReturnType<typeof buildDangerTimeline> }[] = [];
  for (const kind of DANGER_KINDS) for (const variant of PLAY_VARIANTS[kind]) for (const outcome of outcomes) {
    if (outcome === 'duel' && duelStylesFor(kind, variant).length === 0) continue;
    const defending = outcome === 'save' || outcome === 'duel';
    const event: MatchEvent = {
      minute: 10, type: outcome, description: '', teamId: defending ? away.id : home.id,
      playerId: kind === 'own_goal' && outcome === 'goal' ? undefined : defending ? away.players[outcome === 'save' ? 0 : 3].id : home.players[10].id,
      opponentId: defending ? home.players[10].id : away.players[0].id,
      play: { kind, attackerId: home.players[10].id, defenderId: away.players[3].id, goalkeeperId: away.players[0].id },
    };
    try {
      out.push({ name: `${kind}/${variant}/${outcome}`, kind, variant, d: buildDangerTimeline({ sides, attackSide: 'left', event, outcome, prev: kickoffPositions(sides, 'left'), sentOff: new Set(), entry, seed: 7, variant }) });
    } catch { /* a combination the play does not allow */ }
  }
  return out;
}

/** Plays a timeline frame by frame: the drawn ball (px) and, while held, its holder. */
function run(d: ReturnType<typeof buildDangerTimeline>, until = d.timeline.duration) {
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
  for (let t = 0; t <= until; t += FRAME_MS) {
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
    for (const { name, d, frames } of all) {
      for (let i = 1; i < frames.length; i++) {
        const a = frames[i - 1], b = frames[i];
        if (a.t < (d.timeline.cut ?? 0)) continue; // the entry cut re-places everyone in the dark
        const extra = Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(b.tx - a.tx, b.ty - a.ty);
        expect(extra, `${name} aos ${b.t} ms`).toBeLessThan(MAX_EXTRA_PX);
      }
    }
  });

  it('no desarme a bola passa para quem ganhou sem saltar', () => {
    let checked = 0;
    for (const p of plays('cut', ['duel']).filter(x => duelStylesFor(x.kind, x.variant).length > 0)) {
      const { frames } = run(p.d, p.d.timing.endMs);
      for (let i = 1; i < frames.length; i++) {
        const a = frames[i - 1], b = frames[i];
        if (a.t < (p.d.timeline.cut ?? 0)) continue;
        const extra = Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(b.tx - a.tx, b.ty - a.ty);
        expect(extra, `${p.name} aos ${b.t} ms`).toBeLessThan(MAX_EXTRA_PX / 2);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('no começo do lance a bola e os retratos aparecem no lugar, sem atravessar o campo', () => {
    // Regression: the plan spread the jump from the radio view to the play's layout over its first
    // stretch, and the players' smoothing blended where they were before: the ball streaked across.
    let checked = 0;
    for (const entry of ['fade', 'cut'] as const) {
      for (const p of plays(entry, ['goal', 'save'])) {
        const cut = p.d.timeline.cut ?? 0;
        expect(cut, `${entry} ${p.name}: sem instante de corte`).toBeGreaterThan(0);
        const { frames } = run(p.d, cut + 1200);
        for (let i = 1; i < frames.length; i++) {
          const a = frames[i - 1], b = frames[i];
          if (a.t < cut) continue;
          const name = `${entry} ${p.name} aos ${b.t} ms`;
          const extra = Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(b.tx - a.tx, b.ty - a.ty);
          expect(extra, `${name}: a bola atravessa`).toBeLessThan(MAX_EXTRA_PX);
          for (let s = 0; s < BALL_SLOT; s++) {
            const step = Math.hypot(b.centers[s * 2] - a.centers[s * 2], b.centers[s * 2 + 1] - a.centers[s * 2 + 1]) / K;
            expect(step, `${name}: o slot ${s} desliza`).toBeLessThan(0.5);
          }
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('na recepção, a bola chega de lado e não dá meia-volta no retrato', () => {
    // A ball that has to go round him meets his edge tangent to it and rolls on: at most ~115° of
    // slide is left (it used to slide up to ~170°, braking to a stop at both ends: a "U").
    let checked = 0;
    for (const { name, plan, frames } of all) {
      for (const p of plan.phases) {
        if (p.kind !== 'held' || !p.inDir || p.t0 < 460) continue;
        const end = p.brief ? p.t1 : p.t0 + Math.min(p.inMs, p.t1 - p.t0);
        let swept = 0, last: number | null = null;
        for (const f of frames) {
          if (f.t < p.t0 || f.t > end) continue;
          const a = Math.atan2(f.y - f.centers[p.slot * 2 + 1], f.x - f.centers[p.slot * 2]);
          if (last !== null) { let d = a - last; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; swept += d; }
          last = a;
        }
        expect(Math.abs(swept) * 180 / Math.PI, `${name}: slot ${p.slot} aos ${Math.round(p.t0)} ms`).toBeLessThan(140);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('com a posse, a bola fica grudada na borda do retrato de quem a conduz', () => {
    for (const { name, frames } of all) {
      for (const f of frames) {
        if (f.holder < 0) continue;
        const g = Math.hypot(f.x - f.centers[f.holder * 2], f.y - f.centers[f.holder * 2 + 1]);
        // On his edge all the time he has it (out and back a little with his stride, up to 0.16 m).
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
      // A touch lasts a moment on screen (the ball going across his edge, or under him), but the
      // ball never stops there, as it would if he controlled it first.
      const touch = plan.phases.find(p => p.kind === 'held' && p.slot === finisher && p.t0 <= strike.t + 1 && p.t1 >= strike.t - 1);
      if (touch) {
        const during = frames.filter(f => f.t > touch.t0 && f.t <= touch.t1);
        for (let i = 1; i < during.length; i++) {
          const v = Math.hypot(during[i].x - during[i - 1].x, during[i].y - during[i - 1].y) / K * (1000 / FRAME_MS);
          expect(v, `${name}: a bola para no finalizador aos ${during[i].t} ms`).toBeGreaterThan(4);
        }
      }
      // And it does not hang where it is met: it is still flying in the frames before the touch.
      const at = frames.findIndex(f => f.t >= strike.t);
      for (let i = Math.max(1, at - 3); i < at; i++) {
        const step = Math.hypot(frames[i].x - frames[i - 1].x, frames[i].y - frames[i - 1].y);
        expect(step, `${name}: bola parada antes do toque aos ${frames[i].t} ms`).toBeGreaterThan(1);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('a bola chega ao jogador no mesmo ritmo do passe, sem desacelerar perto dele', () => {
    let checked = 0;
    for (const { name, plan, frames } of all) {
      for (const p of plan.phases) {
        if (p.kind !== 'free' || !p.to || !p.dist || p.dist[p.dist.length - 1] < 3 || p.t1 - p.t0 < 300 || p.t0 < 460) continue;
        const inside = frames.filter(f => f.t > p.t0 && f.t <= p.t1);
        if (inside.length < 10) continue;
        const step = (i: number) => Math.hypot(inside[i].x - inside[i - 1].x, inside[i].y - inside[i - 1].y);
        let sum = 0;
        for (let i = 1; i < inside.length; i++) sum += step(i);
        const mean = sum / (inside.length - 1);
        // (A pass: a ball knocked down or nudged a few metres at walking pace is not one.)
        if (mean < 8 * K / (1000 / FRAME_MS)) continue;
        // The last ~100 ms before he meets it.
        for (let i = inside.length - 6; i < inside.length; i++) {
          expect(step(i), `${name}: chegando ao slot ${p.to.slot} aos ${inside[i].t} ms`).toBeGreaterThan(mean * 0.75);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('no escanteio, a bola fica parada na quina até a cobrança', () => {
    const cornerSides = sidesFor();
    let checked = 0;
    for (const attackSide of ['left', 'right'] as const) for (const entry of ['fade', 'cut'] as const) for (const variant of PLAY_VARIANTS.corner) {
      const d = cornerPlay(cornerSides, attackSide, entry, variant);
      if (!d) continue;
      checked++;
      const { frames } = run(d);
      const kick = d.touches[0].t;
      const cornerX = attackSide === 'left' ? 105 : 0;
      for (const f of frames) {
        if (f.t < 500 || f.t >= kick) continue;
        const name = `${attackSide}/${entry}/${variant} aos ${Math.round(f.t)} ms`;
        // Drawn exactly where it lies (no offset), and that spot is in the corner.
        expect(Math.hypot(f.x - f.tx, f.y - f.ty), `${name}: bola desenhada fora do lugar`).toBeLessThan(0.5);
        const y = f.ty / K;
        expect(Math.hypot(f.tx / K - cornerX, y - (y < 34 ? 0 : 68)), `${name}: longe da quina`).toBeLessThan(0.7);
      }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it('no escanteio, o batedor não roda em volta da bola antes de cobrar', () => {
    const cornerSides = sidesFor();
    for (const attackSide of ['left', 'right'] as const) for (const entry of ['fade', 'cut'] as const) for (const variant of PLAY_VARIANTS.corner) {
      const d = cornerPlay(cornerSides, attackSide, entry, variant);
      if (!d) continue;
      const { frames } = run(d);
      const kick = d.touches[0];
      let turned = 0;
      let last: number | null = null;
      for (const f of frames) {
        if (f.t < 700 || f.t > kick.t) continue; // after the entry, everyone in place
        const dx = f.centers[kick.slot * 2] - f.tx, dy = f.centers[kick.slot * 2 + 1] - f.ty;
        // Only while he is close to it: far away, his bearing from the ball means nothing.
        if (Math.hypot(dx, dy) > REACH * 2.5) { last = null; continue; }
        const a = Math.atan2(dy, dx);
        if (last !== null) { let d2 = a - last; while (d2 > Math.PI) d2 -= 2 * Math.PI; while (d2 < -Math.PI) d2 += 2 * Math.PI; turned += Math.abs(d2); }
        last = a;
      }
      expect(turned * 180 / Math.PI, `${attackSide}/${entry}/${variant}: o batedor gira em volta da bola`).toBeLessThan(30);
    }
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

  it('cada chute de rebote acontece perto do finalizador também na posição desenhada', () => {
    for (const { name, d, frames } of all) {
      if (d.finish !== 'rebound' && d.finish !== 'double') continue;
      const slot = d.cast.find(entry => entry.role === 'finisher')!.slot;
      for (const strike of d.beats.filter(beat => beat.kind === 'strike')) {
        const frame = frames[Math.round(strike.t / FRAME_MS)];
        const gap = Math.hypot(frame.x - frame.centers[slot * 2], frame.y - frame.centers[slot * 2 + 1]) / K;
        expect(gap, `${name}: chute aos ${strike.t} ms, finalizador distante ${gap.toFixed(2)} m`).toBeLessThanOrEqual(3.2);
      }
    }
  });

  it('o chute do rebote continua ao alcance do finalizador nos dois lados e em várias sementes', () => {
    const { home, away, sides } = sidesFor();
    const samples = (finish: FinishStyle, outcome: DangerOutcome) => DANGER_KINDS.filter(kind => finish !== 'double' || !['own_goal', 'blunder', 'deflected'].includes(kind)).flatMap(kind => (PLAY_VARIANTS[kind] as readonly PlayVariant[])
      .flatMap(variant => (finish === 'double' ? epicFinishesFor(kind, variant, outcome) : finishesFor(kind, variant, outcome)).includes(finish) ? [{ kind, variant, finish, outcome }] : [])
      .slice(0, 1));
    const cases = [...samples('rebound', 'goal'), ...samples('double', 'save')];
    expect(cases.some(item => item.finish === 'rebound')).toBe(true);
    expect(cases.some(item => item.finish === 'double')).toBe(true);
    const followUps = new Set<string>();
    let checked = 0;
    for (const { kind, variant, finish, outcome } of cases) for (const attackSide of ['left', 'right'] as const) for (const seed of [1, 2, 3, 4]) {
      const attacking = attackSide === 'left' ? home : away;
      const defending = attackSide === 'left' ? away : home;
      const event: MatchEvent = {
        minute: 10, type: outcome, description: '', teamId: outcome === 'goal' ? attacking.id : defending.id,
        playerId: outcome === 'goal' ? attacking.players[10].id : defending.players[0].id, opponentId: outcome === 'goal' ? defending.players[0].id : attacking.players[10].id,
        play: { kind, attackerId: attacking.players[10].id, defenderId: defending.players[3].id, goalkeeperId: defending.players[0].id },
      };
      const d = buildDangerTimeline({ sides, attackSide, event, outcome, prev: kickoffPositions(sides, 'left'), sentOff: new Set(), entry: 'cut', seed, variant, finish });
      const strikes = d.beats.filter(beat => beat.kind === 'strike').sort((a, b) => a.t - b.t);
      const { frames } = run(d, Math.max(...strikes.map(beat => beat.t)) + FRAME_MS);
      const slot = d.cast.find(entry => entry.role === 'finisher')!.slot;
      const plan = planBallPath(d.timeline, d.touches, d.setPiece);
      for (const strike of strikes.slice(1)) {
        const touches = d.touches.filter(touch => touch.slot === slot && touch.t <= strike.t).sort((a, b) => a.t - b.t);
        const followUpMs = strike.t - touches[touches.length - 2].t;
        const controlled = followUpMs >= 400;
        followUps.add(controlled ? 'control' : 'first-time');
        expect(controlled || followUpMs <= 200, `${kind}/${variant}/${finish}/${attackSide}/seed ${seed}: intervalo inesperado no rebote`).toBe(true);
        expect(plan.phases.some(phase => phase.kind === 'held' && phase.slot === slot && Math.abs(phase.t1 - strike.t) <= 1 && phase.t1 - phase.t0 >= 400),
          `${kind}/${variant}/${finish}/${attackSide}/seed ${seed}: a posse desenhada deve combinar com o tempo até o chute`).toBe(controlled);
      }
      for (const strike of strikes) {
        const frame = frames.reduce((best, item) => Math.abs(item.t - strike.t) < Math.abs(best.t - strike.t) ? item : best);
        const gap = Math.hypot(frame.x - frame.centers[slot * 2], frame.y - frame.centers[slot * 2 + 1]) / K;
        expect(gap, `${kind}/${variant}/${finish}/${attackSide}/seed ${seed}, chute aos ${strike.t} ms`).toBeLessThanOrEqual(REACH / K + 0.6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
    expect([...followUps]).toEqual(expect.arrayContaining(['first-time', 'control']));
  });
});

describe('portador da bola (contorno branco)', () => {
  it('só troca no instante do toque registrado, sem antecipar o receptor', () => {
    let checked = 0;
    for (const { name, d } of plays()) {
      const plan = planBallPath(d.timeline, d.touches, d.setPiece);
      const touches = [...d.touches].filter(t => t.t >= plan.startAt && t.t <= plan.duration).sort((a, b) => a.t - b.t);
      for (const time of new Set(touches.map(t => t.t))) {
        const before = [...touches].reverse().find(t => t.t < time)?.slot
          ?? (plan.openingCarrier && time - 1 >= plan.startAt ? plan.openingCarrier.slot : -1);
        const at = [...touches].reverse().find(t => t.t === time)!.slot;
        expect(carrierAt(plan, touches, time - 1), `${name}: destaque adiantado antes de ${time} ms`).toBe(before);
        expect(ringAt(plan, touches, time), `${name}: não trocou no toque de ${time} ms`).toBe(at);
        checked++;
      }
      if (d.setPiece && touches[0]?.t > plan.startAt) {
        expect(ringAt(plan, touches, plan.startAt), `${name}: sem destaque para quem cobra a bola parada`).toBe(touches[0].slot);
        expect(ringAt(plan, touches, touches[0].t - 1), `${name}: cobrador perdeu o destaque antes do contato`).toBe(touches[0].slot);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('mantém o último toque durante voo, defesa, rebote e bola solta, sem consultar toque futuro', () => {
    for (const { name, d } of plays()) {
      const plan = planBallPath(d.timeline, d.touches, d.setPiece);
      const touches = [...d.touches].sort((a, b) => a.t - b.t);
      const first = touches[0]?.t ?? Infinity;
      for (let t = 0; t <= plan.duration; t += 20) {
        const slot = ringAt(plan, touches, t);
        if (t > first + 20) expect(slot, `${name}: sem destaque aos ${t} ms`).toBeGreaterThanOrEqual(0);
        const last = [...touches].reverse().find(x => x.t <= t)?.slot
          ?? (plan.openingCarrier && t >= plan.startAt && t < plan.openingCarrier.until ? plan.openingCarrier.slot : -1);
        expect(slot, `${name}: portador incorreto aos ${t} ms`).toBe(last);
      }
    }
  });

  it('destaca o cobrador durante a corrida de um pênalti antes do primeiro toque', () => {
    const { sides } = sidesFor();
    const kick = buildShootoutKick({
      sides,
      prev: kickoffPositions(sides, 'left'),
      takerSlot: 10,
      goalkeeperSlot: 11,
      isGoal: true,
      kickIndex: 0,
      seed: 1,
    });
    const plan = planBallPath(kick.timeline, kick.touches, true);
    expect(ringAt(plan, kick.touches, kick.timeline.cut ?? 0)).toBe(10);
    expect(ringAt(plan, kick.touches, kick.touches[0].t - 1)).toBe(10);
    expect(ringAt(plan, kick.touches, kick.touches[0].t)).toBe(10);
  });

});
