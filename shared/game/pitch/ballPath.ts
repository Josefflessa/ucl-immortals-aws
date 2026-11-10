/**
 * Where the ball is DRAWN in a scripted play. The timeline gives the ball's true path in
 * pitch metres, but the portraits are drawn at a fixed screen size, so a ball at a player's
 * feet would sit inside his portrait. This plans, once per play, which stretches the ball
 * spends at someone's feet (held: drawn on the edge of his portrait) and which it spends
 * travelling between two touches (free: its true path, bent so it leaves the edge of one
 * portrait and arrives on the edge of the next). Every moment has one place, computed from
 * the play's clock alone: no springs, so the ball never jumps or lags behind.
 *
 * The plan is in pitch metres; `drawBall` turns it into screen pixels each frame, with the
 * portrait sizes and offsets the pitch is using right then.
 */
import { BALL_SLOT, SLOT_COUNT, type Point } from './geometry';
import type { Touch } from './plays';
import { sampleTimeline, smoothingTime, type Timeline } from './timeline';

/**
 * How the drawn players are smoothed: a weighted average over ±150 ms of the timeline,
 * centred so there is no lag. Starts, stops and turns become gentle curves. The ball is
 * not smoothed here (`drawBall` places it). The weights sum to 1.
 */
export const PLAYER_SMOOTHING: readonly (readonly [number, number])[] = [
  [-150, 1 / 16], [-100, 2 / 16], [-50, 3 / 16], [0, 4 / 16], [50, 3 / 16], [100, 2 / 16], [150, 1 / 16],
];

/**
 * Players as drawn (smoothed) and the ball's true spot, at time t of a play. The smoothing never
 * reaches across the scene's cut: they appear in place, not gliding from where they were.
 */
export function sampleDrawn(timeline: Timeline, t: number, out: Float32Array, scratch: Float32Array): void {
  out.fill(0);
  for (const [offset, weight] of PLAYER_SMOOTHING) {
    sampleTimeline(timeline, smoothingTime(timeline, t, offset), scratch);
    for (let i = 0; i < BALL_SLOT * 3; i++) out[i] += scratch[i] * weight;
  }
  sampleTimeline(timeline, t, scratch);
  for (let i = BALL_SLOT * 3; i < SLOT_COUNT * 3; i++) out[i] = scratch[i];
}

/** The ball counts as at a player's feet within this distance of him (true path, metres). */
const HELD_M = 2.6;
/** Travelling between two players, the ball is free for at least this long (ms). */
const MIN_FREE_MS = 160;
/** A ball taken off a carrier standing within TAKEN_CLOSE_M of the taker is free this long between them. */
const TAKEN_FREE_MS = 300;
const TAKEN_CLOSE_M = 3.5;
/** A touch from further away than this (true path, metres) does not bend the ball to his portrait. */
const REACH_M = 3.2;
/** A ball moving faster than this relative to a player (m/s) is not at his feet. */
const CARRY_REL_SPEED = 6;
/** Higher than this (m) the ball is never at his feet: met at head height, it only touches him. */
const HELD_MAX_Z = 1;
/** After a touch, the ball may settle at his feet within this long (ms); later, it was first time. */
const SETTLE_MS = 240;
/** Two touches by one player this close (ms), the ball within his reach between them, are one stretch. */
const MERGE_MS = 300;
/** A stretch at someone's feet lasts at least this long on screen (ms): the ball slides round his edge, never jumps. */
const TOUCH_MS = 120;
/** At someone's feet for less than this (ms), the ball was played first time: no control, no slide. */
const QUICK_TOUCH_MS = 400;
const TOUCH_MAX_MS = 520;
/** The ball's bend towards a portrait edge is spread over its first / last metres of travel. */
const MELT_M = 5;
const MIN_MELT_MS = 140;
const STEP_MS = 20;
/** The fastest a taker's portrait goes round a ball on its spot (radians per second): ~300°/s. */
const MAX_TURN = 5.2;
/** The fastest the ball goes round a carrier as he turns (radians per second): ~200°/s. */
const CARRY_TURN = 3.5;
/** A pass may wait this long or less (ms) at either end and still go at an even pace. */
const MAX_END_WAIT_MS = 450;
/** The bend from one portrait's edge to the next is spread over the first / last metres of travel. */
const MELT_D = 10;
/** Carrying it, the ball goes out and back with his stride: this far (m), every this many metres. */
const STRIDE_PUSH_M = 0.16;
const STRIDE_M = 1.9;
/** A carrier counts as running (and the ball goes in front of him) above this, over 200 ms (m). */
const RUNNING_M = 0.25;

/** Where the ball touches a player's portrait: on its edge, the way `dir` points (unit, metres). */
export interface BallAnchor {
  slot: number;
  t: number;
  dir: Point;
  /** The player minus the ball (true path) at t, metres, and both heights. */
  rel: Point;
  playerZ: number;
  ballZ: number;
}

export type BallPhase =
  /** At `slot`'s feet. `inDir`/`outDir`: the side it arrives on / leaves from (null: the way he faces). */
  | {
    kind: 'held'; slot: number; t0: number; t1: number; outDir: Point | null; inDir: Point | null;
    /** The side of him it sits on (angle, metres), every STEP_MS. */
    track: Float32Array;
    /** How far he has run (m), every STEP_MS: the stride the ball goes out and back with. */
    pace: Float32Array;
    /** How long it takes to come round (or under) him to the front, and to go to the side it leaves from (ms). */
    inMs: number;
    outMs: number;
    /** Received and played on at once: one slide from `inDir` to `outDir`, no carry between. */
    brief: boolean;
  }
  /** Travelling: the true path, bent from `from`'s edge (melting over `meltA` ms) to `to`'s (over the last `meltB` ms). */
  | {
    kind: 'free'; t0: number; t1: number; from: BallAnchor | null; to: BallAnchor | null; meltA: number; meltB: number;
    /** How far the true ball has travelled (m), every STEP_MS: the bends are spread over distance. */
    dist?: Float32Array;
    /** The true ball (x, y, z in metres), every STEP_MS (the last one at t1). */
    samples?: Float32Array;
    /** The ball travels the whole way (it never waits on the way): it can go at an even pace. */
    travels?: boolean;
    /** It ends at a first-time touch (on its own path, no edge to reach). */
    intoTouch?: boolean;
  };

/** A ball struck where it lay: the striker's portrait stops on its edge (`ball`, and `dir` from him to it: metres). */
export interface PortraitNudge {
  slot: number;
  t: number;
  ball: Point;
  /** The side of the ball his portrait is drawn on (angle, metres), every STEP_MS from 0 to `t`. */
  side: Float32Array;
}

export interface BallPlan {
  phases: BallPhase[];
  nudges: PortraitNudge[];
  duration: number;
  startAt: number;
  /** A set-piece taker owns the stationary ball while lining up, before the first touch. */
  openingCarrier?: { slot: number; until: number };
}

const unit = (x: number, y: number): Point | null => {
  const l = Math.hypot(x, y);
  return l > 1e-4 ? { x: x / l, y: y / l } : null;
};

/**
 * Plans the drawn ball of one play from its timeline and its touches. `setPiece`: the play opens
 * with a ball struck from its spot (a corner, a free kick, a penalty).
 */
export function planBallPath(timeline: Timeline, touches: readonly Touch[], setPiece = false): BallPlan {
  const duration = timeline.duration;
  const n = Math.floor(duration / STEP_MS) + 1;
  const frames: Float32Array[] = [];
  const scratch = new Float32Array(SLOT_COUNT * 3);
  for (let i = 0; i < n; i++) {
    const f = new Float32Array(SLOT_COUNT * 3);
    sampleDrawn(timeline, i * STEP_MS, f, scratch);
    frames.push(f);
  }
  // The play is planned from its cut on (the scene re-placed: see Timeline.cut). Before it the
  // ball is drawn where it truly is, and nothing is planned (or blended) across the jump.
  const open = Math.min(duration, timeline.cut ?? 0);
  const firstFrame = Math.min(n - 1, Math.ceil(open / STEP_MS));
  const at = (t: number) => frames[Math.max(firstFrame, Math.min(n - 1, Math.round(t / STEP_MS)))];
  const B = BALL_SLOT * 3;
  const still = (t: number) => { const a = at(t), b = at(t + STEP_MS); return Math.hypot(b[B] - a[B], b[B + 1] - a[B + 1]) < 0.3 * STEP_MS / 1000; };
  // The ball lay still just before t (sampled exactly: the strike may start between two samples).
  const waitA = new Float32Array(SLOT_COUNT * 3), waitB = new Float32Array(SLOT_COUNT * 3);
  const waitedStill = (t: number) => {
    sampleTimeline(timeline, Math.max(0, t - 120), waitA);
    sampleTimeline(timeline, Math.max(0, t - 20), waitB);
    return Math.hypot(waitB[B] - waitA[B], waitB[B + 1] - waitA[B + 1]) < 0.05;
  };
  const gap = (slot: number, f: Float32Array) => Math.hypot(f[slot * 3] - f[B], f[slot * 3 + 1] - f[B + 1]);
  // How fast the ball moves relative to a player (m/s): a carried ball goes with him.
  const relSpeed = (slot: number, t: number) => {
    const a = at(t - STEP_MS), b = at(t + STEP_MS);
    const dx = (b[B] - a[B]) - (b[slot * 3] - a[slot * 3]);
    const dy = (b[B + 1] - a[B + 1]) - (b[slot * 3 + 1] - a[slot * 3 + 1]);
    return Math.hypot(dx, dy) / (2 * STEP_MS / 1000);
  };
  // At his feet: close to him and going with him. A ball flying past him, or met first time (a
  // header, a volley), is never at his feet: it only touches his edge.
  const held = (slot: number, t: number) => {
    const f = at(t);
    return gap(slot, f) < HELD_M && f[B + 2] < HELD_MAX_Z && relSpeed(slot, t) < CARRY_REL_SPEED;
  };
  const list = [...touches].filter(t => t.t >= open && t.t <= duration).sort((a, b) => a.t - b.t);
  if (list.length === 0) return { phases: [{ kind: 'free', t0: 0, t1: duration, from: null, to: null, meltA: 0, meltB: 0 }], nudges: [], duration, startAt: open };
  const openingCarrier = setPiece ? { slot: list[0].slot, until: list[0].t } : undefined;
  const opening: BallPhase[] = open > 0 ? [{ kind: 'free', t0: 0, t1: open, from: null, to: null, meltA: 0, meltB: 0 }] : [];

  // Each touch: from when the ball is at his feet (arrive) to when it leaves them (release).
  const spans = list.map((touch, k) => {
    const lo = k > 0 ? list[k - 1].t : open;
    const hi = k < list.length - 1 ? list[k + 1].t : duration;
    // A set piece: the ball waits on its spot for the run-up. Walking up to it is not having it.
    const struckStill = setPiece && k === 0 && waitedStill(touch.t);
    // A ball still arriving fast when he touches it may settle at his feet a moment later (a
    // first touch that kills it). If it never does, it was met first time: only a touch.
    let start = touch.t;
    if (!struckStill && !held(touch.slot, start)) {
      for (let d = STEP_MS; d <= SETTLE_MS && touch.t + d <= hi; d += STEP_MS) {
        if (held(touch.slot, touch.t + d)) { start = touch.t + d; break; }
      }
    }
    const kept = !struckStill && held(touch.slot, start);
    // Settled a moment later or not, it is his from the touch (no limbo before he has it), as
    // long as it is within his reach then (a stretch from metres away waits for the ball).
    let arrive = kept && gap(touch.slot, at(touch.t)) < REACH_M ? touch.t : start;
    if (kept && start === touch.t) {
      while (arrive - STEP_MS >= lo && held(touch.slot, arrive - STEP_MS)) arrive -= STEP_MS;
      if (arrive - STEP_MS < lo && k === 0 && lo === open && held(touch.slot, open)) arrive = open;
    }
    let release = start;
    if (kept) {
      while (release + STEP_MS <= hi && held(touch.slot, release + STEP_MS)) release += STEP_MS;
      if (release + STEP_MS > hi && k === list.length - 1 && held(touch.slot, duration)) release = duration;
    } else arrive = release = touch.t;
    return { slot: touch.slot, t: touch.t, arrive, release, struckStill };
  });
  // Consecutive touches by one player who keeps it within reach: one stretch at his feet (a
  // touch past a man and the next one is still his ball, not two trips round his portrait).
  const within = (slot: number, t0: number, t1: number) => {
    for (let t = t0; t <= t1; t += STEP_MS) if (gap(slot, at(t)) >= REACH_M) return false;
    return true;
  };
  const merged: typeof spans = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && last.slot === s.slot && !s.struckStill
      && (last.release >= s.arrive || (s.arrive - last.release <= MERGE_MS && within(s.slot, last.release, s.arrive)))) {
      last.release = Math.max(last.release, s.release);
      continue;
    }
    merged.push({ ...s });
  }
  // Between two players the ball is free for a moment at least (no hop from one portrait to the next).
  // Two players side by side (a tackle: the ball changes hands in a flash) get longer, so the
  // ball eases across to the new owner instead of snapping to him.
  for (let k = 0; k < merged.length - 1; k++) {
    const a = merged[k], b = merged[k + 1];
    // (A tackle can take the ball within a few frames of the carrier's last touch: the hand-over
    // still takes `need`, eating into both stretches at the feet.)
    const mid = (Math.max(a.t, a.release) + Math.min(b.t, b.arrive)) / 2;
    const f = at(mid);
    const need = Math.hypot(f[a.slot * 3] - f[b.slot * 3], f[a.slot * 3 + 1] - f[b.slot * 3 + 1]) < TAKEN_CLOSE_M ? TAKEN_FREE_MS : MIN_FREE_MS;
    if (b.arrive - a.release >= need) continue;
    a.release = Math.max(a.arrive, Math.min(a.release, mid - need / 2));
    b.arrive = Math.min(b.release, Math.max(b.arrive, mid + need / 2));
  }

  const sideDirAt = (slot: number, t: number, sign: 1 | -1): Point => {
    const pl = at(t), q = at(t + sign * 100);
    return unit(q[B] - pl[slot * 3], q[B + 1] - pl[slot * 3 + 1]) ?? { x: sign, y: 0 };
  };
  // Received and played on at once (a one-touch pass, a lay-off): a first-time touch, like a header.
  // No control and no slide round him: the ball goes straight on, played where it is met.
  for (const s of merged) {
    if (s.struckStill || s.release - s.arrive < STEP_MS || s.release - s.arrive >= QUICK_TOUCH_MS) continue;
    if (s.arrive === open || s.release === duration) continue;
    s.arrive = s.release; // played where it leaves him: the wait at his feet is spread over the ball's way in
  }
  // A stretch at someone's feet always lasts a moment, long enough for the ball to slide round
  // his edge to the side it leaves from (a first-time touch keeps to its own path: see the phases).
  merged.forEach((s, k) => {
    const pre = sideDirAt(s.slot, s.t, -1), post = sideDirAt(s.slot, s.t, 1);
    let turn = Math.abs(Math.atan2(post.y, post.x) - Math.atan2(pre.y, pre.x));
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    const touchMs = Math.max(TOUCH_MS, Math.min(TOUCH_MAX_MS, turn / SLIDE_RATE * 1000));
    if (s.struckStill || s.release - s.arrive >= touchMs || s.release - s.arrive < STEP_MS) return;
    const TOUCH = touchMs;
    const lo = k > 0 ? merged[k - 1].release + MIN_FREE_MS / 2 : open;
    const hi = k < merged.length - 1 ? merged[k + 1].arrive - MIN_FREE_MS / 2 : duration;
    const mid = (s.arrive + s.release) / 2;
    // (Only while the ball is within his reach: a touch from metres away stays a touch.)
    if (gap(s.slot, at(mid)) >= REACH_M) return;
    let from = Math.max(lo, Math.min(s.arrive, mid - TOUCH / 2));
    let to = Math.min(hi, Math.max(s.release, mid + TOUCH / 2));
    while (from < s.arrive && gap(s.slot, at(from)) >= REACH_M) from += STEP_MS;
    while (to > s.release && gap(s.slot, at(to)) >= REACH_M) to -= STEP_MS;
    s.arrive = Math.min(s.arrive, from);
    s.release = Math.max(s.release, to);
  });
  const ballAt = (t: number): Point => { const f = at(t); return { x: f[B], y: f[B + 1] }; };
  const playerAt = (slot: number, t: number): Point => { const f = at(t); return { x: f[slot * 3], y: f[slot * 3 + 1] }; };
  const travelDir = (t: number, sign: 1 | -1): Point | null => {
    const p = ballAt(t), q = ballAt(t + sign * 60);
    return unit((q.x - p.x) * sign, (q.y - p.y) * sign);
  };
  // The side of the player the ball comes in on, or goes out from.
  const sideDir = (slot: number, t: number, sign: 1 | -1): Point => {
    const p = playerAt(slot, t), q = ballAt(t + sign * 100);
    return unit(q.x - p.x, q.y - p.y) ?? (() => { const v = travelDir(t, sign); return v ? { x: v.x * sign, y: v.y * sign } : { x: 1, y: 0 }; })();
  };
  // A touch from further than this (a stretch, a lunge) leaves the ball on its own path.
  const reachable = (slot: number, t: number) => gap(slot, at(t)) < REACH_M;
  // (Sampled at the exact time: the drawn ball is on the portrait's edge right then.)
  const exact = new Float32Array(SLOT_COUNT * 3);
  const anchor = (slot: number, t: number, dir: Point): BallAnchor => {
    const f = exact;
    sampleDrawn(timeline, t, f, scratch);
    return { slot, t, dir, rel: { x: f[slot * 3] - f[B], y: f[slot * 3 + 1] - f[B + 1] }, playerZ: f[slot * 3 + 2], ballZ: f[B + 2] };
  };
  // How long the ball takes to cover its first (or last) metres of a free stretch.
  const meltTime = (t0: number, t1: number, fromEnd: boolean): number => {
    const origin = ballAt(fromEnd ? t1 : t0);
    for (let d = STEP_MS; d <= t1 - t0; d += STEP_MS) {
      const p = ballAt(fromEnd ? t1 - d : t0 + d);
      if (Math.hypot(p.x - origin.x, p.y - origin.y) >= MELT_M) return Math.max(MIN_MELT_MS, d);
    }
    return t1 - t0;
  };

  // The way a carrier runs, every STEP_MS (angle, metres): the ball goes in front of him. It
  // turns with him, slowly when he walks, never faster than CARRY_TURN.
  const carryTrack = (slot: number, t0: number, t1: number, fallback: Point | null): Float32Array => {
    const steps = Math.max(1, Math.ceil((t1 - t0) / STEP_MS) + 1);
    const track = new Float32Array(steps);
    const runDir = (t: number): Point | null => {
      const a = playerAt(slot, t - 100), b = playerAt(slot, t + 100);
      return Math.hypot(b.x - a.x, b.y - a.y) > RUNNING_M ? unit(b.x - a.x, b.y - a.y) : null;
    };
    const first = runDir(t0) ?? (() => { for (let t = t0; t <= t1; t += STEP_MS) { const r = runDir(t); if (r) return r; } return null; })() ?? fallback ?? { x: 1, y: 0 };
    let a = Math.atan2(first.y, first.x);
    const maxStep = CARRY_TURN * STEP_MS / 1000;
    for (let i = 0; i < steps; i++) {
      track[i] = a;
      const t = t0 + (i + 1) * STEP_MS;
      const r = runDir(t);
      if (!r) continue;
      let d = Math.atan2(r.y, r.x) - a;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      const p0 = playerAt(slot, t - 100), p1 = playerAt(slot, t + 100);
      const speed = Math.hypot(p1.x - p0.x, p1.y - p0.y) * 5;
      const step = maxStep * Math.min(1, 0.35 + speed / 5);
      a += Math.max(-step, Math.min(step, d));
    }
    return track;
  };

  // How far a player has run since t0 (m), every STEP_MS.
  const paceTrack = (slot: number, t0: number, t1: number): Float32Array => {
    const steps = Math.max(1, Math.ceil((t1 - t0) / STEP_MS) + 1);
    const pace = new Float32Array(steps);
    let last = playerAt(slot, t0);
    for (let i = 1; i < steps; i++) {
      const q = playerAt(slot, Math.min(t1, t0 + i * STEP_MS));
      pace[i] = pace[i - 1] + Math.hypot(q.x - last.x, q.y - last.y);
      last = q;
    }
    return pace;
  };
  // A taker walking about a ball on its spot: the side of it his portrait shows on, turning
  // round it (never across it) and ending behind it, the side he strikes from.
  const walkRound = (slot: number, t1: number, ball: Point, end: Point): Float32Array => {
    const steps = Math.max(1, Math.ceil(t1 / STEP_MS) + 1);
    const side = new Float32Array(steps);
    const maxStep = MAX_TURN * STEP_MS / 1000;
    const p0 = playerAt(slot, 0);
    let a = Math.atan2(p0.y - ball.y, p0.x - ball.x);
    for (let i = 0; i < steps; i++) {
      side[i] = a;
      const p = playerAt(slot, (i + 1) * STEP_MS);
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < 0.2) continue;
      let d = Math.atan2(p.y - ball.y, p.x - ball.x) - a;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      a += Math.max(-maxStep, Math.min(maxStep, d));
    }
    let to = Math.atan2(end.y, end.x) - side[steps - 1];
    while (to > Math.PI) to -= 2 * Math.PI;
    while (to < -Math.PI) to += 2 * Math.PI;
    const walk = Float32Array.from(side);
    let b = side[steps - 1] + to;
    side[steps - 1] = b;
    for (let i = steps - 2; i >= 0; i--) {
      b += Math.max(-maxStep, Math.min(maxStep, walk[i] - b));
      side[i] = b;
    }
    return side;
  };

  const phases: BallPhase[] = opening;
  const nudges: PortraitNudge[] = [];
  // Where the last stretch at someone's feet ended, and the edge the ball left from (null: it
  // left from its own spot, a set piece struck where it lay).
  let lastT = open;
  let lastAnchor: BallAnchor | null = null;
  merged.forEach((s, k) => {
    const instant = s.release - s.arrive < STEP_MS;
    // The ball comes in, and goes out, along its own path: it meets his edge on the side it comes
    // from and leaves from the side it goes to, so a pass is never bent sideways on its way.
    const inSide = s.arrive === open && k === 0 ? null : sideDir(s.slot, s.arrive, -1);
    const outSide = s.release === duration && k === merged.length - 1 ? null : sideDir(s.slot, s.release, 1);
    // A ball struck where it lay stays where it is: his portrait stops at its edge instead.
    if (s.struckStill) {
      // (Where it lies, sampled exactly just before the strike.)
      sampleTimeline(timeline, Math.max(0, s.t - 20), waitB);
      const pl = playerAt(s.slot, s.t), b = { x: waitB[B], y: waitB[B + 1] };
      const kick = unit(b.x - pl.x, b.y - pl.y) ?? outSide ?? { x: 1, y: 0 };
      nudges.push({ slot: s.slot, t: s.t, ball: b, side: walkRound(s.slot, s.t, b, { x: -kick.x, y: -kick.y }) });
    }
    // A first-time touch (a header, a volley, a block, a deflection, a save) keeps the ball on its
    // own path, straight in and straight out through the point it is met: bent to his edge, it
    // would swerve on its way in, as if deflected before he touched it.
    let arriveDir = s.struckStill || instant ? null : inSide;
    let releaseDir = s.struckStill || instant ? null : outSide;
    let held: BallPhase | null = null;
    if (!instant) {
      const track = carryTrack(s.slot, s.arrive, s.release, inSide ?? outSide);
      const front = track[0], last = track[track.length - 1];
      // A ball that has to go round him meets his edge from the side, tangent to it (the pass aims
      // a little off his centre, still straight), and rolls on round him without stopping; one
      // played on leaves the same way. The slide that is left eases from (or into) SLIDE_RATE:
      // it neither brakes to a stop on his edge nor sets off from one.
      const glance = (side: Point | null, to: number): { dir: Point | null; rest: number } => {
        if (!side) return { dir: null, rest: 0 };
        const a = Math.atan2(side.y, side.x);
        const turn = wrapAngle(to - a);
        const tangent = Math.sign(turn) * Math.max(0, Math.min(TANGENT_MAX, Math.abs(turn) - TANGENT_FREE));
        const m = a + tangent;
        return { dir: { x: Math.cos(m), y: Math.sin(m) }, rest: Math.abs(turn) - Math.abs(tangent) };
      };
      const stay = s.release - s.arrive;
      const slideMs = (rest: number) => Math.max(SLIDE_MIN_MS, SLIDE_EASE * rest / SLIDE_RATE * 1000);
      const inG = glance(arriveDir, front), outG = glance(releaseDir, last);
      let inMs = inG.dir ? slideMs(inG.rest) : 0;
      let outMs = outG.dir ? slideMs(outG.rest) : 0;
      // Received and played on at once: one even slide from where it comes in towards where it
      // leaves, as far round as it can go at SLIDE_RATE; the rest of the turn is the pass's aim.
      const brief = !!arriveDir && !!releaseDir && stay <= inMs + outMs + CARRY_MIN_MS;
      if (brief && arriveDir && releaseDir) {
        const a = Math.atan2(arriveDir.y, arriveDir.x), b = Math.atan2(releaseDir.y, releaseDir.x);
        const turn = wrapAngle(b - a), sign = Math.sign(turn) || 1;
        // Each end takes its share of the tangent; what is left is slid at an even pace.
        const each = Math.max(0, Math.min(TANGENT_MAX, (Math.abs(turn) - TANGENT_FREE) / 2));
        const rest = Math.min(Math.abs(turn) - 2 * each, SLIDE_RATE * stay / 1000);
        const a0 = a + sign * each, b0 = a0 + sign * rest;
        arriveDir = { x: Math.cos(a0), y: Math.sin(a0) };
        releaseDir = { x: Math.cos(b0), y: Math.sin(b0) };
        inMs = outMs = 0;
      } else {
        if (inG.dir) arriveDir = inG.dir;
        if (outG.dir) releaseDir = outG.dir;
      }
      held = { kind: 'held', slot: s.slot, t0: s.arrive, t1: s.release, inDir: arriveDir, outDir: releaseDir, track, pace: paceTrack(s.slot, s.arrive, s.release), inMs, outMs, brief };
    }
    if (s.arrive > lastT) {
      const to = arriveDir && reachable(s.slot, s.arrive) ? anchor(s.slot, s.arrive, arriveDir) : null;
      const length = s.arrive - lastT;
      const meltA = lastAnchor ? Math.min(length, meltTime(lastT, s.arrive, false)) : 0;
      const meltB = to ? Math.min(length, meltTime(lastT, s.arrive, true)) : 0;
      phases.push({ kind: 'free', t0: lastT, t1: s.arrive, from: lastAnchor, to, meltA, meltB, intoTouch: instant && !s.struckStill });
    }
    if (held) phases.push(held);
    lastT = s.release;
    lastAnchor = releaseDir && reachable(s.slot, s.release) ? anchor(s.slot, s.release, releaseDir) : null;
  });
  if (lastT < duration) {
    phases.push({ kind: 'free', t0: lastT, t1: duration, from: lastAnchor, to: null, meltA: lastAnchor ? Math.min(duration - lastT, meltTime(lastT, duration, false)) : 0, meltB: 0 });
  }
  const exactBall = (t: number, out: Float32Array) => { sampleTimeline(timeline, t, scratch); out[0] = scratch[B]; out[1] = scratch[B + 1]; out[2] = scratch[B + 2]; };
  const ba = new Float32Array(3), bb = new Float32Array(3);
  // How far the true ball travels through each free stretch, for spreading its bends.
  for (const p of phases) {
    if (p.kind !== 'free') continue;
    const steps = Math.max(1, Math.ceil((p.t1 - p.t0) / STEP_MS) + 1);
    const dist = new Float32Array(steps);
    const samples = new Float32Array(steps * 3);
    exactBall(p.t0, ba);
    samples.set(ba, 0);
    for (let k = 1; k < steps; k++) {
      exactBall(Math.min(p.t1, p.t0 + k * STEP_MS), bb);
      dist[k] = dist[k - 1] + Math.hypot(bb[0] - ba[0], bb[1] - ba[1]);
      samples.set(bb, k * 3);
      ba.set(bb);
    }
    p.dist = dist;
    p.samples = samples;
    // A ball waiting on the way (on its spot before a set piece, say) does not travel the
    // stretch: spread evenly, it would crawl from where it was. A short wait at either end (at
    // the passer's feet, or parked where it is met) is part of the pass.
    let rest = 0;
    p.travels = true;
    for (let k = 1; k < steps; k++) {
      rest = dist[k] - dist[k - 1] < 0.02 ? rest + 1 : 0;
      const atStart = k * STEP_MS <= MAX_END_WAIT_MS && dist[k] < 0.02;
      if (rest >= 3 && !atStart && (steps - 1 - k) * STEP_MS > MAX_END_WAIT_MS) { p.travels = false; break; }
    }
  }
  // Two free stretches in a row can meet if the melts overlap: the bends add up as weights, so
  // they must not exceed the stretch.
  for (const p of phases) {
    if (p.kind !== 'free') continue;
    const length = p.t1 - p.t0;
    if (p.from && p.to && p.meltA + p.meltB > length) { p.meltA = length; p.meltB = length; }
  }
  return { phases, nudges, duration, startAt: open, openingCarrier };
}

/** What the pitch is drawing right now, for `drawBall` (screen pixels). */
export interface BallFrame {
  /** Pixels per pitch metre, along x and y. */
  kx: number;
  ky: number;
  /** A player's portrait centre as drawn (offsets and jump included). */
  center(slot: number): Point;
  /** From a portrait's centre to the ball's centre resting on its edge, the way (dx, dy) points (px). */
  reach(slot: number, dx: number, dy: number): number;
  /** A portrait's offset from its pitch spot (px), so the plan's metres line up with it. */
  offset(slot: number): Point;
  /** A pitch spot (m) on screen (px). */
  project(p: Point): Point;
  /** How high a height (m) draws above the grass (px). */
  lift(z: number): number;
}

const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const angleOf = (p: Point) => Math.atan2(p.y, p.x);
const lerpAngle = (a: number, b: number, u: number) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * u;
};
/** Sliding round his edge, the ball takes at least this long (ms) and turns at most this fast (radians/s, ~250°/s). */
const SLIDE_MIN_MS = 120;
const SLIDE_RATE = 4.4;
/** A slide that starts (or ends) at SLIDE_RATE and eases to rest takes this much longer than an even one. */
const SLIDE_EASE = 1.5;
/** A ball that has to go round him meets (or leaves) his edge up to this far round from its own side (radians, ~65°)... */
const TANGENT_MAX = 1.13;
/** ...beyond the first ~25° of the turn, which it simply slides. */
const TANGENT_FREE = 0.44;
/** A slide from SLIDE_RATE to rest over u in 0..1 (1.5u - 0.5u³: monotone, starting at SLIDE_EASE times the even pace). */
const slideIn = (u: number) => { const k = u <= 0 ? 0 : u >= 1 ? 1 : u; return 1.5 * k - 0.5 * k * k * k; };
/** From rest up to SLIDE_RATE (the mirror image). */
const slideOut = (u: number) => 1 - slideIn(1 - u);
/** Less than this long at his feet between coming in and going out (ms) is a touch, not a carry. */
const CARRY_MIN_MS = 250;

/** An angle difference brought into -π..π (the short way round). */
function wrapAngle(d: number): number {
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/** A per-STEP_MS track, read at time e from its start (clamped to its ends). */
const sampleTrack1 = (track: Float32Array, e: number): number => {
  const k = Math.max(0, Math.min(track.length - 1, e / STEP_MS));
  const i0 = Math.floor(k), i1 = Math.min(track.length - 1, i0 + 1);
  return track[i0] + (track[i1] - track[i0]) * (k - i0);
};
const toPx = (dir: Point, f: BallFrame): Point => unit(dir.x * f.kx, dir.y * f.ky) ?? { x: 1, y: 0 };

/** From the true ball to its spot on a portrait's edge (px). `drift`: with the portrait's own offset (callouts, nudges). */
function anchorOffset(a: BallAnchor, f: BallFrame, drift = true): Point {
  const d = toPx(a.dir, f);
  const r = f.reach(a.slot, d.x, d.y);
  const o = drift ? f.offset(a.slot) : { x: 0, y: 0 };
  return {
    x: a.rel.x * f.kx + o.x + d.x * r,
    y: a.rel.y * f.ky + o.y - f.lift(a.playerZ) + f.lift(a.ballZ) + d.y * r,
  };
}

export interface DrawnBall {
  /** Added to the ball's true spot on screen (its height lift already applied). */
  dx: number;
  dy: number;
  /** Whose feet it is at (-1: travelling). */
  holder: number;
}

/**
 * The ring owner at t: the latest recorded touch, except that a set-piece taker owns the
 * stationary ball from the opening until that first touch. Never infer ownership from a future
 * touch or from a visual phase that starts early.
 */
export function carrierAt(plan: BallPlan, touches: readonly { t: number; slot: number }[], t: number): number {
  if (t < plan.startAt) return -1;
  if (plan.openingCarrier && t < plan.openingCarrier.until) return plan.openingCarrier.slot;
  let slot = -1, lastT = -Infinity;
  for (const touch of touches) {
    if (touch.t < plan.startAt || touch.t > t || touch.t > plan.duration) continue;
    if (touch.t >= lastT) { slot = touch.slot; lastT = touch.t; }
  }
  return slot;
}

/**
 * The white ring follows the last recorded toucher, including during passes and loose-ball flight.
 * On a set piece, the taker is highlighted from the opening until his first contact.
 */
export function ringAt(plan: BallPlan, touches: readonly { t: number; slot: number }[], t: number): number {
  return carrierAt(plan, touches, t);
}

/**
 * The drawn ball at time t: `trueX/Y` is the ball's true spot on screen (height lift
 * applied). Returns the offset to add to it.
 */
export function drawBall(plan: BallPlan, t: number, f: BallFrame, trueX: number, trueY: number): DrawnBall {
  const phases = plan.phases;
  let i = 0;
  while (i < phases.length - 1 && t >= phases[i].t1) i++;
  const p = phases[i];
  if (p.kind === 'held') {
    const c = f.center(p.slot);
    const e = t - p.t0;
    const length = p.t1 - p.t0;
    // Where it sits on his edge (an angle, in metres). Each slide's way round is fixed by the
    // plan alone, so a turn of about half a circle never flips to the other side mid-slide.
    const inA = p.inDir ? Math.atan2(p.inDir.y, p.inDir.x) : null;
    const outA = p.outDir ? Math.atan2(p.outDir.y, p.outDir.x) : null;
    const first = p.track[0], last = p.track[p.track.length - 1];
    let m: number;
    if (p.brief && inA !== null && outA !== null) {
      // Received and played on at once: one even slide round his edge (it came in rolling round
      // him and leaves the same way), from where it came in to where it leaves.
      m = inA + wrapAngle(outA - inA) * Math.max(0, Math.min(1, e / Math.max(1, length)));
    } else {
      // Rolling round him from where it met his edge, easing to the front of his run; and from
      // there, gathering pace, to the side it leaves from.
      m = sampleTrack1(p.track, e);
      if (inA !== null && e < p.inMs) m -= wrapAngle(first - inA) * (1 - slideIn(e / p.inMs));
      if (outA !== null && e > length - p.outMs) m += wrapAngle(outA - last) * slideOut((e - (length - p.outMs)) / p.outMs);
    }
    const dir = toPx({ x: Math.cos(m), y: Math.sin(m) }, f);
    // Out and back with his stride (as fast as he runs).
    const ran = sampleTrack1(p.pace, e);
    const speed = (sampleTrack1(p.pace, e + 50) - sampleTrack1(p.pace, e - 50)) * 10; // m/s
    const ease = smooth(e / 160) * smooth((length - e) / 160);
    const push = STRIDE_PUSH_M * (1 - Math.cos(2 * Math.PI * ran / STRIDE_M)) / 2 * Math.min(1, speed / 5) * ease;
    const r = f.reach(p.slot, dir.x, dir.y) + push * Math.hypot(dir.x * f.kx, dir.y * f.ky);
    return { dx: c.x + dir.x * r - trueX, dy: c.y + dir.y * r - trueY, holder: p.slot };
  }
  const length = Math.max(1, p.t1 - p.t0);
  const e = t - p.t0;
  let wA: number, wB: number;
  const total = p.dist ? p.dist[p.dist.length - 1] : 0;
  // On its way to a player (a pass, a cross, a shot the keeper meets): at an even pace all the
  // way, so it reaches him as fast as it left, never slowing as it gets there.
  if ((p.to || p.intoTouch) && p.travels && p.samples && p.dist && total > 0.3) {
    const o = steadyPace(p, e, length, total, f);
    // (Placed on screen exactly: the offset is taken from the true ball as drawn, not resampled.)
    const origin = f.project({ x: 0, y: 0 });
    return { dx: origin.x + o.x - trueX, dy: origin.y + o.y - trueY, holder: -1 };
  }
  if (p.dist && total > 1) {
    // Spread over the metres it travels (not its time), so a pass neither stalls nor surges.
    const done = sampleTrack1(p.dist, e);
    const span = Math.min(MELT_D, total);
    wA = p.from ? 1 - smooth(done / span) : 0;
    wB = p.to ? 1 - smooth((total - done) / span) : 0;
  } else if (p.from && p.to) {
    // From one edge to another with the ball hardly moving (a scramble): an even hand-over.
    const u = Math.max(0, Math.min(1, e / length));
    wA = 1 - u;
    wB = u;
  } else {
    wA = p.from ? 1 - smooth(e / Math.max(1, Math.min(length, p.meltA))) : 0;
    wB = p.to ? smooth((e - (length - Math.min(length, p.meltB))) / Math.max(1, Math.min(length, p.meltB))) : 0;
  }
  let dx = 0, dy = 0;
  if (p.from) {
    if (p.dist && total > 1) {
      // (Sideways, it goes from his edge to its line evenly: a straight line. Where his portrait is
      // drawn off its spot, that is let go over LEAVE_D: the ball does not follow it about.)
      const sp = splitOffset(anchorOffset(p.from, f, false), travelDir(p, f, false));
      const done = sampleTrack1(p.dist, e);
      const wS = 1 - done / total, wD = leaveSide(done, total);
      const o = f.offset(p.from.slot);
      dx += sp.along.x * wA + sp.side.x * wS + o.x * wD;
      dy += sp.along.y * wA + sp.side.y * wS + o.y * wD;
    } else { const o = anchorOffset(p.from, f); dx += o.x * wA; dy += o.y * wA; }
  }
  if (p.to) {
    const o = anchorOffset(p.to, f);
    if (p.dist && total > 1) {
      const sp = splitOffset(o, travelDir(p, f, true));
      const wS = sampleTrack1(p.dist, e) / total;
      dx += sp.along.x * wB + sp.side.x * wS;
      dy += sp.along.y * wB + sp.side.y * wS;
    } else if (wB > 0) { dx += o.x * wB; dy += o.y * wB; }
  }
  return { dx, dy, holder: -1 };
}

/** The way the true ball travels (screen, unit) at the start or the end of a free stretch. */
function travelDir(p: Extract<BallPhase, { kind: 'free' }>, f: BallFrame, atEnd: boolean): Point | null {
  const s = p.samples, dist = p.dist;
  if (!s || !dist) return null;
  const n = s.length / 3, total = dist[n - 1];
  let i0 = 0, i1 = n - 1;
  if (atEnd) { for (let j = n - 2; j >= 0; j--) if (total - dist[j] > 0.3) { i0 = j; break; } }
  else { for (let j = 1; j < n; j++) if (dist[j] > 0.3) { i1 = j; break; } }
  return unit((s[i1 * 3] - s[i0 * 3]) * f.kx, (s[i1 * 3 + 1] - s[i0 * 3 + 1]) * f.ky);
}

/**
 * Where a passer's portrait is drawn off its spot (callouts, nudges), the ball lets go of that
 * over this many metres, with no corner: spread over a whole shot, it would follow his portrait
 * about while it flies.
 */
const LEAVE_D = 10;
const leaveSide = (d: number, total: number) => { const u = Math.min(1, d / Math.min(LEAVE_D, total)); return (1 - u) * (1 - u); };

/** An edge offset (px) split into its part along the ball's way `d` and its part across it. */
function splitOffset(o: Point, d: Point | null): { along: Point; side: Point } {
  if (!d) return { along: o, side: { x: 0, y: 0 } };
  const k = o.x * d.x + o.y * d.y;
  return { along: { x: d.x * k, y: d.y * k }, side: { x: o.x - d.x * k, y: o.y - d.y * k } };
}

// Reused by steadyPace every frame (no allocation on the hot path).
let pathX = new Float32Array(256);
let pathY = new Float32Array(256);
let pathLen = new Float32Array(256);

/**
 * A free stretch ending at a player, at an even pace: the bent path (true path, from one
 * portrait's edge to the next) is walked by its length in proportion to the time. Returns where
 * the ball is, in screen pixels without the camera's translation (lift included).
 */
function steadyPace(p: Extract<BallPhase, { kind: 'free' }>, e: number, length: number, total: number, f: BallFrame): Point {
  const s = p.samples!, dist = p.dist!;
  const n = s.length / 3;
  if (pathLen.length < n) { pathX = new Float32Array(n * 2); pathY = new Float32Array(n * 2); pathLen = new Float32Array(n * 2); }
  const A = p.from ? splitOffset(anchorOffset(p.from, f, false), travelDir(p, f, false)) : null;
  const drift = p.from ? f.offset(p.from.slot) : { x: 0, y: 0 };
  const Bo = p.to ? splitOffset(anchorOffset(p.to, f), travelDir(p, f, true)) : { along: { x: 0, y: 0 }, side: { x: 0, y: 0 } };
  const span = Math.min(MELT_D, total);
  for (let i = 0; i < n; i++) {
    const d = dist[i];
    // Along its path the bend is spread over MELT_D (only its pace changes); sideways, evenly over
    // the whole way, so a straight pass stays a straight line from one edge to the other. The
    // passer's portrait drawn off its spot is let go over LEAVE_D.
    const wA = A ? 1 - smooth(d / span) : 0, wAs = A ? 1 - d / total : 0, wD = A ? leaveSide(d, total) : 0;
    const wB = 1 - smooth((total - d) / span), wBs = d / total;
    pathX[i] = s[i * 3] * f.kx + (A ? A.along.x * wA + A.side.x * wAs + drift.x * wD : 0) + Bo.along.x * wB + Bo.side.x * wBs;
    pathY[i] = s[i * 3 + 1] * f.ky - f.lift(s[i * 3 + 2]) + (A ? A.along.y * wA + A.side.y * wAs + drift.y * wD : 0) + Bo.along.y * wB + Bo.side.y * wBs;
    pathLen[i] = i === 0 ? 0 : pathLen[i - 1] + Math.hypot(pathX[i] - pathX[i - 1], pathY[i] - pathY[i - 1]);
  }
  // Where the even pace has it now.
  const target = pathLen[n - 1] * Math.max(0, Math.min(1, e / length));
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pathLen[mid] < target) lo = mid; else hi = mid; }
  const seg = pathLen[hi] - pathLen[lo];
  const u = seg > 1e-6 ? (target - pathLen[lo]) / seg : 0;
  const x = pathX[lo] + (pathX[hi] - pathX[lo]) * u;
  const y = pathY[lo] + (pathY[hi] - pathY[lo]) * u;
  return { x, y };
}

/** After a set piece is struck, the taker's portrait goes back to his own spot over this long. */
const NUDGE_OUT_MS = 320;

/**
 * How far a portrait is drawn off its spot (px) so it never covers a ball waiting on its spot
 * (a corner, a free kick, a penalty): close to it, he is drawn on its edge, on a side that turns
 * round the ball as he moves and is behind it when he strikes.  `center` is the portrait's centre without it.
 */
export function portraitNudge(plan: BallPlan, slot: number, t: number, f: BallFrame, center: Point): Point {
  for (const n of plan.nudges) {
    if (n.slot !== slot || t > n.t + NUDGE_OUT_MS) continue;
    const b = f.project(n.ball);
    const dist = Math.hypot(center.x - b.x, center.y - b.y);
    const k = Math.max(0, Math.min(n.side.length - 1, t / STEP_MS));
    const i0 = Math.floor(k), i1 = Math.min(n.side.length - 1, i0 + 1);
    const m = lerpAngle(n.side[i0], n.side[i1], k - i0);
    const d = toPx({ x: Math.cos(m), y: Math.sin(m) }, f);
    const r = f.reach(slot, -d.x, -d.y);
    // Fully on the edge when overlapping it, easing back to his own spot further away.
    const margin = r * 0.6;
    const near = smooth((r + margin - dist) / margin);
    const fade = t <= n.t ? 1 : 1 - smooth((t - n.t) / NUDGE_OUT_MS);
    const w = near * fade;
    if (w <= 0) return { x: 0, y: 0 };
    let x = center.x + (b.x + d.x * r - center.x) * w;
    let y = center.y + (b.y + d.y * r - center.y) * w;
    // Easing in, he never covers it: at most he touches its edge.
    const gap = Math.hypot(x - b.x, y - b.y);
    if (gap < r && gap > 1e-3 && t <= n.t) { x = b.x + (x - b.x) / gap * r; y = b.y + (y - b.y) / gap * r; }
    return { x: x - center.x, y: y - center.y };
  }
  return { x: 0, y: 0 };
}
