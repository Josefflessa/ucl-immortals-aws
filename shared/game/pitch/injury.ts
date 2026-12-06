/**
 * The injury as a play of its own: the moment he is hurt, the stoppage and his team-mates around him,
 * with him lying on the grass until the scene ends (nobody leaves the pitch: the engine keeps him on it,
 * weakened). Scripted in the frame of the hurt player's team (it attacks towards x = 105)
 * and mirrored when it plays the other way, like the red card. The clock is fixed so the narration's
 * three stages line up with it:
 *   stage 1 (0 .. BUILDUP)   the move that ends in the injury;
 *   stage 2 (.. ARRIVAL)     he is down, his team-mates come to him;
 *   stage 3 (.. END)         the stamp with his name, still on the grass.
 */
import type { MatchEvent } from '../engine/teamModel';
import { injuryLabelOf, type InjuryKind, type InjuryVariant } from '../injuries';
import { seededRandom } from '../random';
import { BALL_SLOT, mirrorPoint, otherSide, PITCH_LENGTH, PITCH_WIDTH, PLAYERS_PER_SIDE, roleOfSlot, sideOfTeam, slotBase, slotOfPlayer, type Point, type PitchSides, type Side } from './geometry';
import { CUT_MS, CUT_SNAP_MS, SPEED } from './motion';
import { createPositionBuffer, EASE_LINEAR, EASE_ROLL, EASE_SMOOTH, mirrorTimeline, type Key, type Timeline } from './timeline';
import type { Beat, CastEntry, DangerTiming, PitchView, Touch } from './plays';
import { clamp, cutEntry, dist, ENTRY_FADE_MS, frameLayout, Scene, spreadOut, unit } from './redcard';

/** The fixed clock of the scene (ms from its start). */
export const INJURY_BUILDUP_MS = 2150;
export const INJURY_CONTACT_MS = 2400;
export const INJURY_ARRIVAL_MS = 4600;
export const INJURY_END_MS = 7200;

export const INJURY_TIMING: DangerTiming = {
  leadMs: 0,
  strikeMs: INJURY_ARRIVAL_MS - INJURY_BUILDUP_MS,
  aftermathMs: INJURY_END_MS - INJURY_ARRIVAL_MS,
  buildUpMs: INJURY_BUILDUP_MS,
  contactMs: INJURY_CONTACT_MS,
  arrivalMs: INJURY_ARRIVAL_MS,
  endMs: INJURY_END_MS,
  decisiveMs: 0,
};

const C = INJURY_CONTACT_MS;
const A = INJURY_ARRIVAL_MS;
const END = INJURY_END_MS;

export interface InjuryInput {
  sides: PitchSides;
  /** The injury event. */
  event: MatchEvent;
  /** The rival who hurt him, when the engine's foul says so. */
  opponentId?: string;
  kind: InjuryKind;
  variant: InjuryVariant;
  prev: Float32Array;
  sentOff: ReadonlySet<number>;
  entry: 'fade' | 'cut';
  seed: number;
}

export interface InjuryTimeline {
  timeline: Timeline;
  /** The camera's path: centre x, y and zoom (as z). */
  camera: Key[];
  cast: CastEntry[];
  beats: Beat[];
  touches: Touch[];
  focus: [PitchView, PitchView, PitchView];
  timing: DangerTiming;
  injuredSide: Side;
  injuredSlot: number;
  /** The rival in the play (-1 when none). */
  opponentSlot: number;
  kind: InjuryKind;
  variant: InjuryVariant;
  /** Who was hurt and who hurt him (card ids), for the narration. */
  injuredId?: string;
  opponentId?: string;
}

interface Ctx {
  sc: Scene;
  S: Point;
  ys: 1 | -1;
  V: number;
  O: number;
  /** The hurt player's team-mates (nearest to the spot first). */
  vMates: number[];
  server: number;
  E: number;
}

/** He is down until the scene ends (the portrait stays lying, he does not get up). */
function goDown(sc: Scene, V: number, t: number, how: 'dive' | 'down', dx: number, dy: number): void {
  sc.fall(V, t, how, END - t, dx, dy);
}

/** The run-up, so that he is at the spot at the moment. */
const runStart = (S: Point, speed: number): Point => ({ x: S.x - (speed * (C - ENTRY_FADE_MS)) / 1000, y: S.y });

/** Where he must start to be at `p` at time t running at `speed` along x (negative: coming from the front). */
const startFor = (p: Point, speed: number, t: number): Point => ({ x: p.x - (speed * (t - ENTRY_FADE_MS)) / 1000, y: p.y });

function slideMove(c: Ctx): void {
  const { sc, S, ys, V, O, E } = c;
  // He drives on with the ball, the chaser comes from behind and goes in hard.
  const v0 = runStart(S, 7);
  sc.place(V, v0.x, v0.y);
  sc.run(V, E, v0.x, v0.y);
  sc.b.key(V, C, S.x, S.y, 0, EASE_LINEAR);
  sc.carry(V, E, C - 100);
  const o0 = { x: v0.x - 4, y: v0.y + ys * 2.4 };
  sc.place(O, o0.x, o0.y);
  sc.run(O, E, o0.x, o0.y);
  sc.run(O, C - 280, S.x - 2.4, S.y + ys * 0.5, 9.4);
  sc.slide(O, C, { x: S.x + 0.3, y: S.y }, 450);
  goDown(sc, V, C, 'dive', 1.6, -ys * 0.4);
  sc.ball(C, S.x + 0.8, S.y);
  sc.ball(C + 1000, S.x + 7, S.y - ys * 2, 0, EASE_ROLL);
}

function stampMove(c: Ctx): void {
  const { sc, S, ys, V, O, E } = c;
  // Both go for the ball in the middle and the rival's studs come down on his foot.
  const v0 = runStart(S, 6.6);
  sc.place(V, v0.x, v0.y);
  sc.run(V, E, v0.x, v0.y);
  sc.b.key(V, C, S.x, S.y, 0, EASE_LINEAR);
  sc.carry(V, E, C - 100);
  const o0 = { x: startFor({ x: S.x + 1.6, y: S.y }, -6.5, C - 200).x, y: S.y + ys * 7 };
  sc.place(O, o0.x, o0.y);
  sc.run(O, E, o0.x, o0.y);
  sc.run(O, C - 200, S.x + 1.6, S.y + ys * 1.8, 8.4);
  sc.lunge(O, C, { x: S.x + 0.3, y: S.y + ys * 0.3 });
  sc.hop(V, C + 40, 0.4, 400);
  goDown(sc, V, C + 280, 'down', 0.5, -ys * 0.5);
  sc.ball(C, S.x + 0.9, S.y);
  sc.ball(C + 900, S.x + 4.4, S.y - ys * 2.2, 0, EASE_ROLL);
}

function shoulderMove(c: Ctx): void {
  const { sc, S, ys, V, O, E } = c;
  // A rival runs level with him and throws his shoulder in.
  const v0 = runStart(S, 7);
  sc.place(V, v0.x, v0.y);
  sc.run(V, E, v0.x, v0.y);
  sc.b.key(V, C, S.x, S.y, 0, EASE_LINEAR);
  sc.carry(V, E, C - 100);
  const o0 = { x: v0.x + 1.2, y: v0.y + ys * 3.6 };
  sc.place(O, o0.x, o0.y);
  sc.run(O, E, o0.x, o0.y);
  sc.run(O, C - 260, S.x - 0.4, S.y + ys * 2.5, 8.2);
  sc.lunge(O, C, { x: S.x + 0.1, y: S.y + ys * 0.5 });
  goDown(sc, V, C, 'dive', 0.6, -ys * 2.4);
  sc.ball(C, S.x + 0.8, S.y);
  sc.ball(C + 1000, S.x + 8, S.y - ys * 1.4, 0, EASE_ROLL);
}

/** A long ball from a team-mate, so that two players go up for it. */
function longBall(c: Ctx, dir: Point): void {
  const { sc, S, V, server, E } = c;
  const kick = { x: S.x - 25, y: S.y + dir.y };
  if (server >= 0) {
    sc.place(server, kick.x, kick.y);
    sc.run(server, E + 450, kick.x, kick.y);
  }
  sc.place(BALL_SLOT, kick.x + 0.6, kick.y);
  sc.ball(E + 450, kick.x + 0.6, kick.y);
  sc.ball(C - 60, S.x, S.y, 1.5, EASE_SMOOTH, 7);
  sc.touches.push({ t: E + 450, slot: server >= 0 ? server : V });
}

function headsMove(c: Ctx): void {
  const { sc, S, ys, V, O } = c;
  longBall(c, { x: 0, y: -ys * 3 });
  const hv = startFor({ x: S.x - 0.5, y: S.y - ys * 0.6 }, 5.5, C - 500);
  sc.place(V, hv.x, hv.y);
  sc.run(V, C - 500, S.x - 0.5, S.y - ys * 0.6, 5.5);
  sc.hop(V, C, 0.85, 520);
  const ho = startFor({ x: S.x + 0.5, y: S.y + ys * 0.6 }, -5.5, C - 500);
  sc.place(O, ho.x, ho.y);
  sc.run(O, C - 500, S.x + 0.5, S.y + ys * 0.6, 5.5);
  sc.hop(O, C, 0.85, 520);
  // The heads meet: he drops where he lands, the other goes down too and is quickly up.
  goDown(sc, V, C + 270, 'down', -0.9, -ys * 0.4);
  sc.fall(O, C + 270, 'down', 1300, 0.8, ys * 0.4);
  sc.ball(C + 1000, S.x + 5, S.y + ys * 1.8, 0, EASE_ROLL, 1.4);
}

function landingMove(c: Ctx): void {
  const { sc, S, ys, V, O } = c;
  longBall(c, { x: 0, y: -ys * 3 });
  const lv = startFor({ x: S.x - 0.4, y: S.y - ys * 0.4 }, 5.5, C - 480);
  sc.place(V, lv.x, lv.y);
  sc.run(V, C - 480, S.x - 0.4, S.y - ys * 0.4, 5.5);
  sc.hop(V, C - 60, 0.9, 520);
  const lo = startFor({ x: S.x + 0.8, y: S.y + ys * 0.9 }, -5.5, C - 480);
  sc.place(O, lo.x, lo.y);
  sc.run(O, C - 480, S.x + 0.8, S.y + ys * 0.9, 5.5);
  sc.hop(O, C - 60, 0.8, 520);
  // He wins the ball, comes down on the wrong leg and crumples.
  goDown(sc, V, C + 220, 'down', 0.4, ys * 0.5);
  sc.ball(C + 1000, S.x + 5, S.y - ys * 1.8, 0, EASE_ROLL, 1.4);
}

function sprintMove(c: Ctx): void {
  const { sc, S, ys, V, O, E } = c;
  // A flat-out run with the ball, a grab at the back of the thigh, and he pulls up.
  const v0 = runStart(S, 7.8);
  sc.place(V, v0.x, v0.y);
  sc.run(V, E, v0.x, v0.y);
  sc.b.key(V, C, S.x, S.y, 0, EASE_LINEAR);
  sc.carry(V, E, C - 100);
  sc.b.key(V, C + 380, S.x + 1.1, S.y, 0, EASE_SMOOTH);
  const o0 = { x: v0.x - 4.4, y: v0.y + ys * 3 };
  sc.place(O, o0.x, o0.y);
  sc.run(O, E, o0.x, o0.y);
  sc.run(O, C, S.x - 3.4, S.y + ys * 2, 8);
  sc.run(O, C + 900, S.x - 1.4, S.y + ys * 3.4, 3);
  goDown(sc, V, C + 380, 'down', 0.5, ys * 0.4);
  sc.ball(C - 80, S.x + 0.8, S.y);
  sc.ball(C + 1100, S.x + 9, S.y - ys * 0.6, 0, EASE_ROLL);
}

function stretchMove(c: Ctx): void {
  const { sc, S, ys, V, O, server, E } = c;
  // A pass ahead of him, a stretch to reach it and something goes at the back of the leg.
  const from = { x: S.x - 24, y: S.y - ys * 3 };
  if (server >= 0) {
    sc.place(server, from.x, from.y);
    sc.run(server, E + 450, from.x, from.y);
  }
  sc.place(BALL_SLOT, from.x + 0.6, from.y);
  sc.ball(E + 450, from.x + 0.6, from.y);
  sc.ball(C, S.x + 2.6, S.y, 0, EASE_LINEAR);
  sc.touches.push({ t: E + 450, slot: server >= 0 ? server : V });
  const sv = startFor({ x: S.x, y: S.y }, 6.6, C - 200);
  sc.place(V, sv.x, sv.y);
  sc.run(V, C - 200, S.x, S.y, 6.6);
  sc.lunge(V, C, { x: S.x + 2.4, y: S.y });
  // The rival trails him, jogging, and stops a few metres behind.
  const so = startFor({ x: S.x + 3, y: S.y + ys * 4.6 }, 5, C + 600);
  sc.place(O, so.x, so.y);
  sc.run(O, C + 600, S.x + 3, S.y + ys * 4.6, 5);
  goDown(sc, V, C + 300, 'down', 0.5, ys * 0.3);
  sc.ball(C + 1100, S.x + 8, S.y + ys * 0.4, 0, EASE_ROLL);
}

function twistMove(c: Ctx): void {
  const { sc, S, ys, V, O, E } = c;
  // A sharp turn with the ball, the foot stays in the grass and the ankle goes.
  const v0 = runStart(S, 6.4);
  sc.place(V, v0.x, v0.y);
  sc.run(V, E, v0.x, v0.y);
  sc.b.key(V, C - 350, S.x - 0.2, S.y, 0, EASE_LINEAR);
  sc.carry(V, E, C - 350);
  sc.b.key(V, C, S.x + 0.7, S.y - ys * 1.3, 0, EASE_SMOOTH);
  const o0 = { x: v0.x - 3.6, y: v0.y + ys * 3.4 };
  sc.place(O, o0.x, o0.y);
  sc.run(O, E, o0.x, o0.y);
  sc.run(O, C, S.x - 3.4, S.y + ys * 3.2, 7.4);
  sc.run(O, C + 900, S.x - 2.4, S.y + ys * 3.8, 2.6);
  goDown(sc, V, C + 100, 'down', 0.3, -ys * 0.5);
  sc.ball(C - 350, S.x + 0.8, S.y);
  sc.ball(C + 1000, S.x + 6, S.y + ys * 2, 0, EASE_ROLL);
}

/** The keeper: a back-pass to his feet, he plants to hit it and the leg gives way. */
function keeperMove(c: Ctx): void {
  const { sc, S, ys, V, server, E } = c;
  const from = { x: S.x + 12, y: S.y - ys * 5 };
  if (server >= 0) {
    sc.place(server, from.x, from.y);
    sc.run(server, E + 450, from.x, from.y);
  }
  sc.place(BALL_SLOT, from.x - 0.6, from.y);
  sc.ball(E + 450, from.x - 0.6, from.y);
  sc.ball(C - 120, S.x + 1, S.y, 0, EASE_LINEAR);
  sc.touches.push({ t: E + 450, slot: server >= 0 ? server : V });
  const kv = startFor({ x: S.x - 0.2, y: S.y }, 5, C - 150);
  sc.place(V, kv.x, kv.y);
  sc.run(V, C - 150, S.x - 0.2, S.y, 5);
  sc.lunge(V, C, { x: S.x + 1.2, y: S.y });
  goDown(sc, V, C + 280, 'down', 0.3, ys * 0.3);
  sc.ball(C + 1100, S.x + 5, S.y - ys * 3.4, 0, EASE_ROLL);
}

const SERVER_ROLES = ['CB', 'LB', 'RB', 'CDM', 'CM', 'LM', 'RM', 'LW', 'RW'];
const RIVAL_ROLES = ['CB', 'CDM', 'CM', 'LB', 'RB', 'CAM', 'LM', 'RM', 'ST', 'CF', 'LW', 'RW'];

export function buildInjuryTimeline(input: InjuryInput): InjuryTimeline {
  const { sides, event, sentOff } = input;
  const hurtSide = sideOfTeam(sides, event.teamId) ?? 'left';
  const rivalSide = otherSide(hurtSide);
  const mirror = hurtSide === 'right';
  const rng = seededRandom(input.seed);
  const live = (side: Side) => Array.from({ length: PLAYERS_PER_SIDE }, (_, i) => slotBase(side) + i).filter(s => !sentOff.has(s));
  const liveHurt = live(hurtSide);
  const liveRival = live(rivalSide);

  // Who: the hurt player, and the rival who goes in on him (the engine's foul, or a fitting player).
  let V = slotOfPlayer(sides, event.playerId, event.teamId);
  if (V < 0 || !liveHurt.includes(V)) V = liveHurt.find(s => roleOfSlot(sides, s) !== 'GK') ?? liveHurt[0];
  const keeper = roleOfSlot(sides, V) === 'GK';
  // A keeper is only ever hurt on his own: the move needs no rival, and the kinds that do are not drawn.
  const kind: InjuryKind = keeper ? 'muscle' : input.kind;
  const variant: InjuryVariant = keeper ? 'twist' : input.variant;
  let O = keeper ? -1 : slotOfPlayer(sides, input.opponentId, sides[rivalSide].teamId);
  if (!keeper && (O < 0 || !liveRival.includes(O) || roleOfSlot(sides, O) === 'GK')) {
    O = -1;
    for (const role of RIVAL_ROLES) {
      const hit = liveRival.filter(s => roleOfSlot(sides, s) === role);
      if (hit.length) { O = hit[Math.floor(rng() * hit.length)]; break; }
    }
    if (O < 0) O = liveRival.find(s => roleOfSlot(sides, s) !== 'GK') ?? liveRival[0];
  }

  const ys: 1 | -1 = rng() < 0.5 ? -1 : 1;
  // Off the middle of the pitch, where it is not crowded.
  const wide = 8 + rng() * 5;
  const r = rng();
  const S: Point = keeper
    ? { x: 12, y: 34 + ys * 13 }
    : { x: (kind === 'aerial' ? 52 : 50) + r * 20, y: 34 + ys * wide };
  const entryMs = input.entry === 'cut' ? CUT_MS : ENTRY_FADE_MS;

  // The one who plays the ball in (a long ball, a pass): a team-mate in a fitting role.
  const pickServer = (): number => {
    const mates = liveHurt.filter(s => s !== V && roleOfSlot(sides, s) !== 'GK');
    for (const role of SERVER_ROLES) {
      const hit = mates.filter(s => roleOfSlot(sides, s) === role);
      if (hit.length) return hit[Math.floor(rng() * hit.length)];
    }
    return mates[0] ?? -1;
  };
  const needsServer = kind === 'aerial' || variant === 'stretch' || keeper;
  const server = needsServer ? pickServer() : -1;

  // The layout of everyone else, in the scene's frame.
  const layout = frameLayout(sides, hurtSide, S, sentOff, 'tackle');
  const nearest = (side: Side, exclude: number[]): number[] => live(side)
    .filter(s => !exclude.includes(s) && roleOfSlot(sides, s) !== 'GK')
    .sort((a, b) => dist({ x: layout[a * 3], y: layout[a * 3 + 1] }, S) - dist({ x: layout[b * 3], y: layout[b * 3 + 1] }, S));
  const vMates = nearest(hurtSide, [V, server]);

  const scripted = new Set<number>([V, ...(O >= 0 ? [O] : []), ...(server >= 0 ? [server] : [])]);
  const free = Array.from({ length: 2 * PLAYERS_PER_SIDE }, (_, s) => s).filter(s => !sentOff.has(s) && !scripted.has(s));
  spreadOut(layout, free, [S], 3.2);

  const scene = new Scene(layout, { x: S.x, y: S.y });
  const ctx: Ctx = { sc: scene, S, ys, V, O, vMates, server, E: entryMs };
  if (keeper) keeperMove(ctx);
  else if (kind === 'contact') (variant === 'slide' ? slideMove : variant === 'stamp' ? stampMove : shoulderMove)(ctx);
  else if (kind === 'aerial') (variant === 'heads' ? headsMove : landingMove)(ctx);
  else (variant === 'sprint' ? sprintMove : variant === 'stretch' ? stretchMove : twistMove)(ctx);
  // What happened, said on the pitch: its icon and caption pop up where it happens.
  const label = injuryLabelOf(kind, variant);
  scene.beat(C, 'contact', S.x, S.y, { icon: label.icon, label: label.text, ms: 1700 });

  // The rest of the pitch moves with the play, so nothing stands still, then comes to a halt.
  const chase = kind === 'contact' || variant === 'sprint' || variant === 'twist';
  const shift = chase ? Math.max(0, 0.5 * (S.x - scene.where(V, 0).x)) : 1.8;
  for (const slot of free) {
    const p = scene.where(slot);
    scene.run(slot, C, clamp(p.x + shift, 2, PITCH_LENGTH - 2), p.y, 4.6);
  }

  // The rival backs away from him, hands up; two team-mates come to see how he is.
  const spots = { V: scene.where(V, C + 700), O: O >= 0 ? scene.where(O, C + 700) : S };
  if (O >= 0) {
    const away = unit(spots.V, spots.O);
    const back = { x: clamp(spots.V.x + away.x * 5, 2, PITCH_LENGTH - 2), y: clamp(spots.V.y + away.y * 5, 2, PITCH_WIDTH - 2) };
    scene.run(O, Math.max(scene.b.lastTime(O) + 250, C + 1250), back.x, back.y, 2.6);
  }
  const team = vMates.slice(0, 2);
  team.forEach((slot, i) => {
    const a = Math.atan2(34 - spots.V.y, 52.5 - spots.V.x) + (i === 0 ? -0.5 : 0.7);
    scene.run(slot, C + 500 + i * 150, clamp(spots.V.x + Math.cos(a) * 5.2, 2, PITCH_LENGTH - 2), clamp(spots.V.y + Math.sin(a) * 5.2, 2, PITCH_WIDTH - 2), SPEED.sprint);
  });
  // Whoever has no part in it keeps drifting a little towards the spot until the stage-3 stamp, then holds.
  for (const slot of free) {
    if (team.includes(slot)) continue;
    const p = scene.where(slot);
    const d = unit(p, S);
    scene.run(slot, A + 80, clamp(p.x + d.x * 2, 2, PITCH_LENGTH - 2), clamp(p.y + d.y * 2, 2, PITCH_WIDTH - 2), 3, EASE_LINEAR);
  }

  const down = scene.where(V, C + 900);
  // The stamp with his name comes with stage 3, while they treat him.
  scene.beat(A, 'injury', down.x, down.y, { slot: V, ms: END - A, label: 'LESIONADO' });

  // The camera: with the move, tight on him as he drops, then still for the stamp.
  const vAt = (t: number) => scene.where(V, t);
  if (chase) {
    for (let t = 0; t < C - 300; t += 300) scene.camGo(t, clamp(vAt(t).x + 4, 22, 86), 34 + (vAt(t).y - 34) * 0.55, 1.4);
  } else {
    scene.camGo(0, clamp(S.x - 5, 22, 86), 34 + (S.y - 34) * 0.8, 1.6);
  }
  // As he drops the camera closes on him, then holds for the stamp.
  scene.camGo(C + 400, clamp(down.x, 20, 90), down.y, 1.9);
  const still = { x: clamp(down.x + 0.4, 20, 90), y: down.y };
  scene.camGo(A + 300, still.x, still.y, 2.2);
  scene.camGo(END, still.x, still.y, 2.2);

  // The ball sits where the move left it until the end.
  const ballEnd = scene.where(BALL_SLOT);
  scene.ball(END, ballEnd.x, ballEnd.y);
  const ballTrack = scene.b.track(BALL_SLOT) as Key[];
  if (ballTrack.length > 1) { ballTrack[0].x = ballTrack[1].x; ballTrack[0].y = ballTrack[1].y; ballTrack[0].z = ballTrack[1].z; }

  let timeline = scene.b.build(END);
  if (input.entry === 'cut') { cutEntry(timeline, input.prev, sentOff); timeline.cut = CUT_SNAP_MS; }
  let camera = scene.cam;
  let beats = [...scene.beats].sort((a, b) => a.t - b.t);
  const viewAt = (p: Point, zoom: number): PitchView => ({ x: clamp(p.x, 14, PITCH_LENGTH - 14), y: clamp(p.y, 16, PITCH_WIDTH - 16), zoom });
  let focus: [PitchView, PitchView, PitchView] = [
    viewAt({ x: S.x - 3, y: S.y }, 1.9),
    viewAt({ x: S.x + 1, y: S.y }, 2.3),
    viewAt({ x: down.x, y: down.y }, 2.3),
  ];
  if (mirror) {
    const flip = (keys: Key[]) => keys.map(k => ({ ...k, x: PITCH_LENGTH - k.x, y: PITCH_WIDTH - k.y }));
    timeline = mirrorTimeline(timeline);
    camera = flip(camera);
    beats = beats.map(beat => (beat.kind === 'cut' ? beat : {
      ...beat, ...mirrorPoint(beat),
      ...(beat.fx !== undefined && beat.fy !== undefined ? { fx: PITCH_LENGTH - beat.fx, fy: PITCH_WIDTH - beat.fy } : {}),
    }));
    focus = focus.map(f => ({ ...mirrorPoint(f), zoom: f.zoom })) as [PitchView, PitchView, PitchView];
  }
  const cast: CastEntry[] = [{ slot: V, role: 'finisher' }];
  if (O >= 0) cast.push({ slot: O, role: 'defender' });
  const idOf = (slot: number) => sides[slot < PLAYERS_PER_SIDE ? 'left' : 'right'].playerIds[slot % PLAYERS_PER_SIDE];
  return {
    timeline, camera, cast, beats, touches: [...scene.touches].sort((a, b) => a.t - b.t), focus, timing: INJURY_TIMING,
    injuredSide: hurtSide, injuredSlot: V, opponentSlot: O, kind, variant, injuredId: idOf(V), opponentId: O >= 0 ? idOf(O) : undefined,
  };
}
