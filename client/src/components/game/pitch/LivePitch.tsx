/**
 * The live pitch. Positions come from the PitchDirector every animation frame and
 * are written straight to the elements' transforms (no React render per frame).
 * The camera eases towards the play in the same loop, and dots and faces keep a
 * real-world scale (a face is always smaller than the goal mouth). React only
 * renders when the snapshot changes: cast, cues, cards and beats.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Flag, Hand, HeartPulse, Repeat, ShieldCheck, Target } from 'lucide-react';
import type { Cue } from '@shared/game/pitch';
import type { Player } from '@shared/game/gameData';
import { statKey } from '@shared/game/gameEngine';
import { BALL_SLOT, roleOfSlot, SHOOTOUT_CONTACT_MS, sideOfSlot, slotBase } from '@shared/game/pitch';
import PlayerPortrait from '../PlayerPortrait';
import type { PitchBeat, PitchDirector } from './PitchDirector';
import { BALL_CONTROL_ROTATION_RAD_PER_SEC, BALL_RECEPTION_BLEND_MS, BALL_RELEASE_ALIGNMENT_RAD_PER_SEC, BALL_STRIKE_CONTACT_BLEND_MS, advanceBallContactDirection, ballControlBlendWeight, ballReceptionBlendWeight, blendBallToPlayerSurface, constrainBallOutsideSurface, faceSurfaceRadius, firstMeaningfulBallContactDirection, hasMeaningfulBallContactDirection, isInitialPossessionTouch, resolveBallArrivalDirection, resolveBallContactDirection } from './ballReception';
import { BALL_RENDER_SMOOTH_MS, BALL_TRAIL_OPACITY, BALL_TRAIL_SAMPLE_AGES_MS, sampleBallTrailAt, type TimedBallPoint } from './ballMotion';
import { DEFAULT_PITCH_THEME, type BoardStyle, type PitchTheme } from './pitchThemes';
import './livePitch.css';

interface LivePitchProps {
  director: PitchDirector;
  players: ReadonlyMap<string, Player>;
  colors: { left: string; right: string };
  /** Club names, for the radio view label ("FC PORTO · NO ATAQUE"). */
  teamNames?: { left: string; right: string };
  /** At the final whistle the pitch dims under this card. */
  finalCard?: { title: string; score: string; line: string } | null;
  className?: string;
  /** Look of the grass, lines and surroundings (prototype of the "Gramado" cosmetic). */
  theme?: PitchTheme;
}

// The drawing shows a margin around the pitch so the nets, a corner taker and a
// ball going behind the goal stay in view. View box in pitch metres:
const VIEW_X = -3;
const VIEW_Y = -2.5;
const VIEW_W = 111;
const VIEW_H = 73;
const GOAL_WIDTH_M = 10; // as drawn (see GOAL_Y_MIN / GOAL_Y_MAX)
/** A one-touch player glows at least this long after his touch (a quick pass still reads). */
const GLOW_HOLD_MS = 450;
/** The next to touch the ball lights up this much before it, as the drawn ball reaches him. */
const GLOW_LEAD_MS = 90;
/** A subtle two-foot carry beat: one visual cycle for roughly five metres of travel. */
const SLOTS = Array.from({ length: 22 }, (_, i) => i);
const THREAT = { left: '#22C55E', right: '#EF4444' } as const;
const CARD_COLOR: Record<string, string> = { yellow: '#facc15', red: '#ef4444' };
/**
 * The camera follows its target like a critically damped spring: it starts and
 * stops smoothly, never with a jolt, and settles in ~0.9 s (~0.6 s on the strike).
 */
const CAMERA_SPRING = 4.4;
/** A scripted camera (a red card scene) follows its path closely: it already moves smoothly. */
const SCRIPTED_SPRING = 7.5;
/** The players' motion filter: weights at -90, -45, +45, +90 ms around now (and the centre). */
const SMOOTH_TAPS: readonly (readonly [number, number])[] = [[-90, 1 / 9], [-45, 2 / 9], [45, 2 / 9], [90, 1 / 9]];
const SMOOTH_CENTRE = 3 / 9;
/** Longer samples are used only when a slow first touch does not travel far enough to resolve its direction. */
const CONTACT_DIRECTION_LOOKAHEAD_MS = [64, 128, 192, 256, 320] as const;
const STRIKE_SPRING = 6.5;
/** The close-up on the strike: starts this long before it and takes this long, eased. */
const PUSH_IN_LEAD_MS = 450;
const PUSH_IN_MS = 1000;
const PUSH_IN_SPRING = 8;
/** How far (in metres) the camera may look past the drawing's ends, to frame a goal with grass behind it. */
const CAMERA_SLACK_M = 10;

interface HeldBallSurface {
  x: number;
  y: number;
  dx: number;
  dy: number;
  rx: number;
  ry: number;
  angle: number;
  ballRadius: number;
  clearance: number;
  lift: number;
  maxAngularSpeed: number;
}

const CHIP_TEXT: Record<Cue['kind'], string> = {
  foul: 'Falta', yellow: 'Cartão amarelo', red: 'Expulso', injury: 'Lesão',
  corner: 'Escanteio', duel: 'Desarme', shot: 'Finalização', tactic: '',
};

function chipIcon(cue: Cue): ReactNode {
  switch (cue.kind) {
    case 'yellow':
    case 'red': return <span className="live-pitch__chip-card" style={{ background: CARD_COLOR[cue.kind] }} />;
    case 'foul': return <Hand size={14} aria-hidden="true" />;
    case 'injury': return <HeartPulse size={14} aria-hidden="true" />;
    case 'corner': return <Flag size={14} aria-hidden="true" />;
    case 'duel': return <ShieldCheck size={14} aria-hidden="true" />;
    case 'shot': return <Target size={14} aria-hidden="true" />;
    case 'tactic': return <Repeat size={14} aria-hidden="true" />;
  }
}

/** How long a notice stays, and which ones matter most when several come at once. */
const CHIP_MS = 1800;
// Only what the narration also reads out: cards, injuries and changes of tactics.
const CHIP_PRIORITY: Partial<Record<Cue['kind'], number>> = { red: 5, injury: 4, yellow: 4, tactic: 3 };
type QueuedCue = Cue & { id: number };

/**
 * The game moves a minute every 0.22 s, far faster than anyone can read. Notices
 * are queued and shown one at a time for CHIP_MS; when the queue backs up, the
 * least important ones are dropped. Duels and passing shots are not shown at all.
 */
function useNoticeQueue(cue: QueuedCue | null, tactic: QueuedCue | null, active: boolean): QueuedCue | null {
  const queue = useRef<QueuedCue[]>([]);
  const seen = useRef(0);
  const [shown, setShown] = useState<QueuedCue | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showNext = () => {
    const next = queue.current.shift() ?? null;
    setShown(next);
    timer.current = next ? setTimeout(showNext, CHIP_MS) : null;
  };
  useEffect(() => {
    for (const item of [cue, tactic]) {
      if (!item || item.id <= seen.current || !(item.kind in CHIP_PRIORITY)) continue;
      seen.current = Math.max(seen.current, item.id);
      queue.current.push(item);
    }
    queue.current.sort((a, b) => (CHIP_PRIORITY[b.kind] ?? 0) - (CHIP_PRIORITY[a.kind] ?? 0));
    queue.current = queue.current.slice(0, 2);
    if (!timer.current && queue.current.length > 0) showNext();
  }, [cue, tactic]);
  // A danger takes the whole screen: pending notices are dropped.
  useEffect(() => {
    if (active) return;
    queue.current = [];
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setShown(null);
  }, [active]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return shown;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

const ZONE_WORDS = ['NA DEFESA', 'NO MEIO-CAMPO', 'NO ATAQUE'] as const;

const NET_DEPTH = 2.6;
/** A goal's net in pitch metres; `bulge` pushes its back out (in metres) around `y`. */
function netPath(side: 'left' | 'right', y: number, bulge: number): string {
  const sign = side === 'left' ? -1 : 1;
  const line = side === 'left' ? 0 : 105;
  const back = line + sign * NET_DEPTH;
  const peak = back + sign * bulge;
  return `M${line} 29 L${back} 29 Q${peak} ${y} ${back} 39 L${line} 39 Z`;
}
function netValues(side: 'left' | 'right', y: number): string {
  return [netPath(side, y, 0), netPath(side, y, 0.9), netPath(side, y, 0.3), netPath(side, y, 0)].join(';');
}

/** On the pitch a long name is reduced to its last word ("José Luis Rodríguez" → "Rodríguez"). */
function compactName(name: string): string {
  if (name.length <= 11) return name;
  const parts = name.split(/\s+/);
  return parts[parts.length - 1] ?? name;
}

export default function LivePitch({ director, players, colors, teamNames, finalCard, className, theme = DEFAULT_PITCH_THEME }: LivePitchProps) {
  const snap = useSyncExternalStore(director.subscribe, director.getSnapshot, director.getSnapshot);
  const frameRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ballRef = useRef<HTMLDivElement>(null);
  const ballSkinRef = useRef<HTMLSpanElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const faceRefs = useRef(new Map<number, HTMLDivElement>());
  // Portraits that would overlap are pushed slightly apart.
  const castSlotsRef = useRef<number[]>([]);
  castSlotsRef.current = snap.cast.map(c => c.slot);
  const faceOffsets = useRef(new Map<number, { x: number; y: number }>());
  const size = useRef({ w: 0, h: 0 });
  const camera = useRef({ x: 52.5, y: 34, zoom: 1, vx: 0, vy: 0, vz: 0, still: 0, promoted: false });
  // Each portrait's name tag, measured to keep tags from overlapping.
  const nameRefs = useRef(new Map<number, HTMLSpanElement>());
  const focusRef = useRef(snap.focus);
  focusRef.current = snap.focus;
  const strikeRef = useRef<typeof snap.strikeFocus>(null);
  const strikeFocusRef = useRef(snap.strikeFocus);
  strikeFocusRef.current = snap.mode === 'danger' || snap.mode === 'shootout' ? snap.strikeFocus : null;
  // In a danger the camera follows the ball, leaning towards the goal under attack.
  const attackedGoalRef = useRef<'left' | 'right' | null>(null);
  attackedGoalRef.current = snap.mode === 'danger' && snap.strikeFocus ? (snap.strikeFocus.x > 52.5 ? 'right' : 'left') : null;
  const keeperSlots = useRef(new Set<number>());
  const notice = useNoticeQueue(snap.cue, snap.tactic, snap.mode === 'flow');
  // In the radio view there are no players on screen: markers sit on the ball.
  const radio = snap.mode === 'flow' || snap.mode === 'idle';
  const castRef = useRef(snap.cast);
  castRef.current = snap.cast;
  const touchesRef = useRef(snap.touches);
  touchesRef.current = snap.touches;
  const radioRef = useRef(radio);
  radioRef.current = radio;
  // The zone keeps its last place while the players are on, so it can fade back in.
  const lastZone = useRef(snap.zone);
  if (snap.zone) lastZone.current = snap.zone;


  // Beats: cut (fade), strike contact, net ripple, save and post flashes.
  const [effects, setEffects] = useState({ cutId: 0, strike: false, tackle: null as PitchBeat | null, lunge: null as PitchBeat | null, pose: null as PitchBeat | null, card: null as PitchBeat | null, whistle: null as PitchBeat | null, contact: null as PitchBeat | null, tug: null as PitchBeat | null });
  // A sliding tackle: who is on the ground, until he gets up. A lunge: who darts in, briefly.
  const [downSlot, setDownSlot] = useState(-1);
  const [lungeSlot, setLungeSlot] = useState(-1);
  const downRef = useRef(-1);
  downRef.current = downSlot;
  const lungeRef = useRef(-1);
  lungeRef.current = lungeSlot;
  // A bicycle kick (upside down in the air) or a diving header (flat, head first).
  const [pose, setPose] = useState<{ slot: number; kind: 'flip' | 'dive' | 'fall' } | null>(null);
  const poseRef = useRef(pose);
  poseRef.current = pose;
  useEffect(() => {
    const b = effects.pose;
    if (!b || b.slot === undefined || (b.kind !== 'flip' && b.kind !== 'dive' && b.kind !== 'fall')) return;
    setPose({ slot: b.slot, kind: b.kind });
    const timer = setTimeout(() => setPose(null), b.ms ?? 600);
    return () => clearTimeout(timer);
  }, [effects.pose]);
  useEffect(() => {
    const b = effects.tackle;
    if (!b || b.slot === undefined) return;
    setDownSlot(b.slot);
    const timer = setTimeout(() => setDownSlot(-1), b.ms ?? 650);
    return () => clearTimeout(timer);
  }, [effects.tackle]);
  useEffect(() => {
    const b = effects.lunge;
    if (!b || b.slot === undefined) return;
    setLungeSlot(b.slot);
    const timer = setTimeout(() => setLungeSlot(-1), b.ms ?? 400);
    return () => clearTimeout(timer);
  }, [effects.lunge]);
  // The referee: his whistle (a ring round him) and the card he holds up.
  const refElRef = useRef<HTMLDivElement>(null);
  const [refCard, setRefCard] = useState<{ id: number; card: 'yellow' | 'red'; slot: number; label?: string } | null>(null);
  // The picture flushes in the colour of the card when it is shown.
  const [cardFlash, setCardFlash] = useState<{ id: number; card: 'yellow' | 'red' } | null>(null);
  useEffect(() => {
    const b = effects.card;
    if (!b || !b.card) return;
    setRefCard({ id: b.id, card: b.card, slot: b.slot ?? -1, label: b.label });
    setCardFlash({ id: b.id, card: b.card });
    const timer = setTimeout(() => setRefCard(null), b.ms ?? 1500);
    return () => clearTimeout(timer);
  }, [effects.card]);
  // A hand on the shirt: a line between the two players while it lasts.
  const [tug, setTug] = useState<{ a: number; b: number } | null>(null);
  const tugRef = useRef(tug);
  tugRef.current = tug;
  const tugElRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = effects.tug;
    if (!b || b.slot === undefined || b.slot2 === undefined) return;
    setTug({ a: b.slot, b: b.slot2 });
    const timer = setTimeout(() => setTug(null), b.ms ?? 700);
    return () => clearTimeout(timer);
  }, [effects.tug]);
  // A foul says what it is where it happens: an icon and a caption.
  const [contactPop, setContactPop] = useState<{ id: number; icon: string; text: string } | null>(null);
  const contactAnchor = useRef<{ x: number; y: number } | null>(null);
  const contactElRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = effects.contact;
    if (!b) return;
    contactAnchor.current = { x: b.x, y: b.y };
    setContactPop({ id: b.id, icon: b.icon ?? '', text: b.label ?? '' });
    const timer = setTimeout(() => setContactPop(null), b.ms ?? 2000);
    return () => clearTimeout(timer);
  }, [effects.contact]);
  useEffect(() => {
    if (snap.referee) return;
    setContactPop(null);
    setRefCard(null);
  }, [snap.referee]);
  // Counts the plays started, so the frame loop can set everybody's heading when a new one begins.
  const sceneRef = useRef(0);
  useEffect(() => { sceneRef.current++; }, [snap.cast]);
  const lastBeat = useRef(0);
  // The save pulse and the net are started straight from the frame loop, on the very frame
  // the beat is reached (no React round trip, which would show them a few frames late).
  const flashRef = useRef<HTMLDivElement>(null);
  const kickRef = useRef<HTMLDivElement>(null);
  const skidRef = useRef<HTMLDivElement>(null);
  const ghostRefs = useRef<(HTMLDivElement | null)[]>([]);
  const holderRef = useRef(-1);
  const instantBeat = useRef(0);
  const netAnimLeft = useRef<SVGAnimateElement>(null);
  const netAnimRight = useRef<SVGAnimateElement>(null);
  useEffect(() => {
    const fresh = snap.beats.filter(b => b.id > lastBeat.current);
    if (fresh.length === 0) return;
    lastBeat.current = fresh[fresh.length - 1].id;
    setEffects(prev => {
      const next = { ...prev };
      for (const b of fresh) {
        if (b.kind === 'cut') { next.cutId = b.id; next.strike = false; }
        else if (b.kind === 'strike') next.strike = true;
        else if (b.kind === 'normal' || b.kind === 'save') next.strike = false;
        else if (b.kind === 'tackle') next.tackle = b;
        else if (b.kind === 'lunge') next.lunge = b;
        else if (b.kind === 'flip' || b.kind === 'dive' || b.kind === 'fall') next.pose = b;
        else if (b.kind === 'tug') next.tug = b;
        else if (b.kind === 'card') next.card = b;
        else if (b.kind === 'whistle') next.whistle = b;
        else if (b.kind === 'contact') next.contact = b;
      }
      return next;
    });
  }, [snap.beats]);
  useEffect(() => {
    setEffects(prev => (prev.strike ? { ...prev, strike: false } : prev));
  }, [snap.mode, snap.cast]);


  useEffect(() => {
    const set = new Set<number>();
    for (const s of SLOTS) if (roleOfSlot(director.sides, s) === 'GK') set.add(s);
    keeperSlots.current = set;
  }, [director]);

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => { size.current = { w: el.clientWidth, h: el.clientHeight }; };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let frame = 0;
    // Some embedded browsers keep a visible page but never deliver animation frames. If a
    // frame does not come within 250 ms while the page is visible, a timer drives the loop.
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    let timerLoop = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timerLoop) { timer = setTimeout(() => tick(performance.now()), 16); return; }
      frame = requestAnimationFrame(tick);
      const check = () => {
        // Hidden: browsers pause frames on purpose; look again later.
        if (document.visibilityState !== 'visible') { watchdog = setTimeout(check, 500); return; }
        cancelAnimationFrame(frame);
        timerLoop = true;
        tick(performance.now());
      };
      watchdog = setTimeout(check, 250);
    };
    let lastTime = performance.now();
    const prev = new Float32Array(BALL_SLOT * 2);
    let primed = false;
    let spin = 0;
    let lastBall = { x: 0, y: 0 };
    const trailHistory: TimedBallPoint[] = [];
    const refBuf = new Float32Array(3);
    const camBuf = new Float32Array(3);
    const drawn = new Float32Array((BALL_SLOT + 1) * 3);
    const tap = new Float32Array((BALL_SLOT + 1) * 3);
    const outgoingDirectionSamplesX = new Float32Array(CONTACT_DIRECTION_LOOKAHEAD_MS.length);
    const outgoingDirectionSamplesY = new Float32Array(CONTACT_DIRECTION_LOOKAHEAD_MS.length);
    // Where the ball is drawn relative to its true spot: at the feet of whoever's portrait has it.
    const ballAdj = { x: 0, y: 0 };
    // The holder and where he and the ball's true path were last frame (screen px), so a
    // controlled ball moves with him and not with the pass still running through him.
    let prevHolder = -1;
    // Which way from the holder the ball sits (screen, unit): keep the received contact point
    // stable through possession, then let the authored outgoing path carry the ball away.
    const anchor = { slot: -1, x: 1, y: 0 };
    const releaseAim = { slot: -1, t: -1, x: 1, y: 0 };
    let receptionTouchAt = -1;
    const receptionStartOffset = { x: 0, y: 0 };
    const receptionStartDirection = { x: 1, y: 0 };
    // A new play: everybody faces the way he is about to move (see the start of the frame).
    let seenScene = sceneRef.current;
    let sceneAt = -1e9;
    const faceBuf = new Float32Array((BALL_SLOT + 1) * 3);
    const prevTrue = { x: 0, y: 0 };
    const prevHeld = { x: 0, y: 0 };
    // The strike burst and the save pulse, anchored where the ball was drawn when they fired.
    const bursts: { el: HTMLDivElement | null; px: number; py: number; ax: number; ay: number; lift: number; armed: boolean }[] = [
      { el: null, px: 0, py: 0, ax: 0, ay: 0, lift: 0, armed: false },
      { el: null, px: 0, py: 0, ax: 0, ay: 0, lift: 0, armed: false },
    ];
    let pendingKick = false;
    // A sliding tackle's mark on the grass (or a lunge's short streak): from where he set
    // off, following him while he moves, then fading where he stopped.
    const skid = { on: false, slot: -1, fx: 0, fy: 0, ex: 0, ey: 0, at: 0, moveMs: 0, fadeMs: 0, lunge: false };
    // The white outline: whoever has the ball at his feet, or (for a moment) whoever just
    // touched it — a header, a volley, a strike.
    let lit = -1;
    // During the shot's flight the portraits not in it step back a little (the striker and the
    // keeper stay as they are), so the ball has room and a near miss never reads as a touch.
    const aside = new Set<number>();
    // Smoothed velocities (pitch metres per second) of every player and of the ball, and
    // the way each player faces (his running direction, kept when he stops).
    const velX = new Float32Array(BALL_SLOT + 1);
    const velY = new Float32Array(BALL_SLOT + 1);
    const facing = new Float32Array(BALL_SLOT * 2);
    const downW = new Float32Array(BALL_SLOT);
    const lungeW = new Float32Array(BALL_SLOT);
    const flipW = new Float32Array(BALL_SLOT);
    const diveW = new Float32Array(BALL_SLOT);
    const fallW = new Float32Array(BALL_SLOT);
    const faceScaleX = new Float32Array(BALL_SLOT);
    const faceScaleY = new Float32Array(BALL_SLOT);
    const faceAngle = new Float32Array(BALL_SLOT);
    const faceShiftY = new Float32Array(BALL_SLOT);
    for (let s = 0; s < BALL_SLOT; s++) facing[s * 2] = s < 11 ? 1 : -1;
    // The touch rhythm of a carry, and the spring that places the ball at the holder's feet.
    // From the strike until the ball arrives nobody has it at his feet (it is in flight).
    let shotInFlight = false;
    let strikeContactPending = false;
    // Where the ball was drawn at the strike (relative to its true spot), and when: that
    // difference melts away over the flight, so the ball always travels forward.
    const strikeAdj = { x: 0, y: 0 };
    const strikeStartAdj = { x: 0, y: 0 };
    let strikeAt = 0;
    let strikeFlightMs = 1350;
    const adjVel = { x: 0, y: 0 };
    let ballSpeed = 0;
    let pendingFlash = false;
    const reduced = prefersReducedMotion();
    // Beats from before this mount are history, not something to play now.
    instantBeat.current = director.getSnapshot().beats.reduce((max, beat) => Math.max(max, beat.id), 0);
    const tick = (time: number) => {
      if (watchdog) { clearTimeout(watchdog); watchdog = null; }
      const dt = Math.min(0.1, Math.max(0.001, (time - lastTime) / 1000));
      lastTime = time;
      // The true positions (they fire the beats), then the players as drawn: a weighted
      // average over ±90 ms, centred so there is no lag. Turns become arcs, starts and stops
      // ease in and out, and every contact still lands on its frame.
      const truePos = director.sample();
      const pos = drawn;
      pos.set(truePos);
      if (!reduced && !radioRef.current) {
        for (let i = 0; i < BALL_SLOT * 3; i++) pos[i] *= SMOOTH_CENTRE;
        for (const [offset, weight] of SMOOTH_TAPS) {
          director.sampleAt(offset, tap);
          for (let i = 0; i < BALL_SLOT * 3; i++) pos[i] += tap[i] * weight;
        }
      }
      // A new play begins: everybody faces the way he is about to move, with no speed carried over
      // from where he was before. Otherwise a runner's ball starts behind him (the side the jump to
      // his place came from) and swings round to the front.
      let sceneChanged = false;
      if (seenScene !== sceneRef.current) {
        sceneChanged = true;
        seenScene = sceneRef.current;
        const now = director.getSnapshot();
        // Screen-space corrections belong to one scene. Carrying them into a new one can
        // make the first touch inherit the previous play's direction or strike velocity.
        ballAdj.x = 0;
        ballAdj.y = 0;
        strikeAdj.x = 0;
        strikeAdj.y = 0;
        strikeStartAdj.x = 0;
        strikeStartAdj.y = 0;
        adjVel.x = 0;
        adjVel.y = 0;
        prevHolder = -1;
        prevHeld.x = 0;
        prevHeld.y = 0;
        lastBall = { x: truePos[BALL_SLOT * 3], y: truePos[BALL_SLOT * 3 + 1] };
        velX[BALL_SLOT] = 0;
        velY[BALL_SLOT] = 0;
        ballSpeed = 0;
        shotInFlight = false;
        strikeContactPending = false;
        strikeAdj.x = 0;
        strikeAdj.y = 0;
        pendingKick = false;
        pendingFlash = false;
        holderRef.current = -1;
        trailHistory.length = 0;
        sceneAt = time;
        anchor.slot = -1;
        releaseAim.slot = -1;
        releaseAim.t = -1;
        receptionTouchAt = -1;
        receptionStartDirection.x = 1;
        receptionStartDirection.y = 0;
        primed = false;
        if (now.mode !== 'flow' && now.cast.length > 0) {
          director.sampleAt(650, faceBuf);
          for (let s = 0; s < BALL_SLOT; s++) {
            const dx = faceBuf[s * 3] - truePos[s * 3];
            const dy = faceBuf[s * 3 + 1] - truePos[s * 3 + 1];
            const d = Math.hypot(dx, dy);
            if (d > 0.8) { facing[s * 2] = dx / d; facing[s * 2 + 1] = dy / d; }
            velX[s] = 0;
            velY[s] = 0;
          }
        }
      }
      // Beats reached on this frame: pulse and net now, in the same frame as the ball.
      let camKick = false;
      for (const b of director.getSnapshot().beats) {
        if (b.id <= instantBeat.current) continue;
        instantBeat.current = b.id;
        if (b.kind === 'contact') camKick = true;
        // The strike burst and the save pulse fire below, where the ball is drawn on this frame.
        if (b.kind === 'strike') {
          pendingKick = true;
          shotInFlight = true;
          strikeContactPending = true;
          strikeStartAdj.x = ballAdj.x;
          strikeStartAdj.y = ballAdj.y;
          strikeFlightMs = b.flightMs ?? 1350;
          strikeAt = time;
        }
        else if (b.kind === 'normal' || b.kind === 'cut') { shotInFlight = false; strikeContactPending = false; }
        else if (b.kind === 'save') {
          // The first flight is over; a rebound is loose until another player controls it.
          // A later strike beat starts a fresh shot (and a fresh contact anchor).
          shotInFlight = false;
          strikeContactPending = false;
          pendingFlash = true;
        }
        else if (b.kind === 'post' || b.kind === 'block') pendingFlash = true;
        else if ((b.kind === 'tackle' || b.kind === 'lunge') && b.slot !== undefined && b.fx !== undefined && b.fy !== undefined) {
          const lunge = b.kind === 'lunge';
          // A slide moves for its launch and glide (560 ms); a lunge for its dart and brake.
          Object.assign(skid, { on: true, slot: b.slot, fx: b.fx, fy: b.fy, ex: b.fx, ey: b.fy, at: time, moveMs: lunge ? Math.max(120, (b.ms ?? 400) - 80) : 560, fadeMs: lunge ? 320 : 1100, lunge });
          skidRef.current?.classList.toggle('live-pitch__skid--lunge', lunge);
        }
        else if (b.kind === 'net') {
          const right = b.x > 52.5;
          const anim = right ? netAnimRight.current : netAnimLeft.current;
          anim?.setAttribute('values', netValues(right ? 'right' : 'left', b.y));
          try { anim?.beginElement(); } catch { /* no SMIL support: the net just stays still */ }
        }
      }
      const playTime = director.playTime();
      const ballOffset = BALL_SLOT * 3;
      // A short, centred render filter softens keyframe speed changes in free flight.
      // Recorded contacts stay exact, and possession keeps its own surface constraint.
      if (!reduced && !radioRef.current && playTime >= 0 && holderRef.current < 0) {
        let contactSafe = 1;
        for (const touch of touchesRef.current) {
          const distance = Math.abs(touch.t - playTime);
          if (distance < BALL_RENDER_SMOOTH_MS) contactSafe = Math.min(contactSafe, distance / BALL_RENDER_SMOOTH_MS);
        }
        const weight = contactSafe * contactSafe * (3 - 2 * contactSafe);
        if (weight > 0) {
          const centerX = pos[ballOffset], centerY = pos[ballOffset + 1], centerZ = pos[ballOffset + 2];
          director.sampleAt(-BALL_RENDER_SMOOTH_MS, tap);
          const beforeX = tap[ballOffset], beforeY = tap[ballOffset + 1], beforeZ = tap[ballOffset + 2];
          director.sampleAt(BALL_RENDER_SMOOTH_MS, tap);
          const filteredX = beforeX * 0.25 + centerX * 0.5 + tap[ballOffset] * 0.25;
          const filteredY = beforeY * 0.25 + centerY * 0.5 + tap[ballOffset + 1] * 0.25;
          const filteredZ = beforeZ * 0.25 + centerZ * 0.5 + tap[ballOffset + 2] * 0.25;
          pos[ballOffset] = centerX + (filteredX - centerX) * weight;
          pos[ballOffset + 1] = centerY + (filteredY - centerY) * weight;
          pos[ballOffset + 2] = centerZ + (filteredZ - centerZ) * weight;
        }
      }
      const { w, h } = size.current;
      const sx = w / VIEW_W;
      const sy = h / VIEW_H;

      // Camera: ease towards the play (or the whole pitch), clamped to the drawing.
      // Build-up framing, then the close-up on the strike and the goal.
      const focus = reduced ? null : strikeRef.current ?? focusRef.current;
      let target = focus ?? { x: 52.5, y: 34, zoom: 1 };
      // A red card scene has its own camera: with the move, tight on the foul, with the offender.
      const onScript = !reduced && director.sampleCamera(camBuf);
      if (onScript) target = { x: camBuf[0], y: camBuf[1], zoom: camBuf[2] };
      const goalSide = attackedGoalRef.current;
      // How far into the close-up on the strike: it starts as the shooter shapes up and is
      // there just after the strike, one smooth push-in (no jolt at the strike, and no
      // second move once the ball has arrived).
      const strikeFocus = strikeFocusRef.current;
      const now = director.getSnapshot();
      const contactAt = now.mode === 'shootout' ? SHOOTOUT_CONTACT_MS : now.timing.contactMs;
      // An epic: the camera starts closing in a little earlier.
      const pushLead = now.epic ? PUSH_IN_LEAD_MS + 250 : PUSH_IN_LEAD_MS;
      const into = reduced || !strikeFocus || playTime < 0 ? 0 : Math.min(1, Math.max(0, (playTime - (contactAt - pushLead)) / PUSH_IN_MS));
      const pushIn = into * into * (3 - 2 * into);
      if (!reduced && goalSide && focusRef.current) {
        // Build-up, like a broadcast: on the ball, with room ahead of it towards the goal.
        const ahead = goalSide === 'right' ? 9 : -9;
        target = {
          x: pos[BALL_SLOT * 3] + ahead,
          y: pos[BALL_SLOT * 3 + 1] * 0.75 + 34 * 0.25,
          zoom: Math.min(2.2, Math.max(1.7, focusRef.current.zoom)),
        };
      }
      if (strikeFocus && pushIn > 0) {
        target = {
          x: target.x + (strikeFocus.x - target.x) * pushIn,
          y: target.y + (strikeFocus.y - target.y) * pushIn,
          zoom: target.zoom + (strikeFocus.zoom - target.zoom) * pushIn,
        };
      }
      const cam = camera.current;
      // The push-in target already moves smoothly: the camera keeps close to it.
      const spring = pushIn > 0 ? PUSH_IN_SPRING : strikeRef.current ? STRIKE_SPRING : onScript ? SCRIPTED_SPRING : CAMERA_SPRING;
      const step = Math.min(dt, 0.05);
      // A foul shakes the picture for a moment (the spring brings it back).
      if (camKick && !reduced) { cam.vx += 9; cam.vy += 6; }
      const ty = target.y;
      cam.vx += (spring * spring * (target.x - cam.x) - 2 * spring * cam.vx) * step;
      cam.vy += (spring * spring * (ty - cam.y) - 2 * spring * cam.vy) * step;
      cam.vz += (spring * spring * (target.zoom - cam.zoom) - 2 * spring * cam.vz) * step;
      cam.x += cam.vx * step;
      cam.y += cam.vy * step;
      cam.zoom = Math.max(1, cam.zoom + cam.vz * step);
      if (reduced) { cam.x = target.x; cam.y = ty; cam.zoom = target.zoom; }
      const z = cam.zoom;
      const half = 50 / z;
      // Zoomed in, it may look a little past the ends of the drawing (grass behind the goal).
      const slackX = ((CAMERA_SLACK_M / VIEW_W) * 100) * Math.min(1, Math.max(0, (z - 1) / 0.5));
      const cx = Math.min(100 - half + slackX, Math.max(half - slackX, ((cam.x - VIEW_X) / VIEW_W) * 100));
      const cy = Math.min(100 - half, Math.max(half, ((cam.y - VIEW_Y) / VIEW_H) * 100));
      if (cameraRef.current) {
        cameraRef.current.style.transform = `translate(${50 - z * cx}%, ${50 - z * cy}%) scale(${z})`;
        // While the camera moves, the grass is its own layer (moved, not redrawn, each frame:
        // the redraw of the whole pitch is what stutters on phones); once it has settled, it
        // goes back to being drawn, so its lines are crisp again at the new zoom.
        const moving = Math.abs(cam.vx) + Math.abs(cam.vy) > 0.08 || Math.abs(cam.vz) > 0.004;
        cam.still = moving ? 0 : cam.still + step;
        const promote = cam.still < 0.4;
        if (promote !== cam.promoted) {
          cam.promoted = promote;
          cameraRef.current.style.willChange = promote ? 'transform' : 'auto';
        }
      }
      // Only the grass is scaled by the camera. Players, faces, names and the ball are
      // placed in screen pixels at their real size, so they stay sharp at any zoom.
      const tx = ((50 - z * cx) / 100) * w;
      const tyPx = ((50 - z * cy) / 100) * h;
      const X = (x: number) => (x - VIEW_X) * sx * z + tx;
      const Y = (y: number) => (y - VIEW_Y) * sy * z + tyPx;
      const touchExitDirection = (touch: { t: number; slot: number }, arrivalX: number, arrivalY: number) => {
        const offset = touch.t - playTime;
        director.sampleAt(offset, faceBuf);
        const ballOffset = BALL_SLOT * 3;
        const startX = X(faceBuf[ballOffset]);
        const startY = Y(faceBuf[ballOffset + 1]) - faceBuf[ballOffset + 2] * sy * z * 0.5;
        let sampleCount = 0;
        for (let index = 0; index < CONTACT_DIRECTION_LOOKAHEAD_MS.length; index++) {
          director.sampleAt(offset + CONTACT_DIRECTION_LOOKAHEAD_MS[index], tap);
          const outgoingX = X(tap[ballOffset]) - startX;
          const outgoingY = Y(tap[ballOffset + 1]) - tap[ballOffset + 2] * sy * z * 0.5 - startY;
          outgoingDirectionSamplesX[index] = outgoingX;
          outgoingDirectionSamplesY[index] = outgoingY;
          sampleCount = index + 1;
          if (hasMeaningfulBallContactDirection(outgoingX, outgoingY)) break;
        }
        const outgoing = firstMeaningfulBallContactDirection(
          outgoingDirectionSamplesX,
          outgoingDirectionSamplesY,
          sampleCount,
        );
        return resolveBallContactDirection(
          outgoing?.x ?? 0,
          outgoing?.y ?? 0,
          arrivalX,
          arrivalY,
          facing[touch.slot * 2] * sx * z,
          facing[touch.slot * 2 + 1] * sy * z,
        );
      };
      const touchArrivalDirection = (touch: { t: number; slot: number }, currentX: number, currentY: number) => {
        director.sampleAt(touch.t - playTime, faceBuf);
        const ballOffset = BALL_SLOT * 3;
        const playerOffset = touch.slot * 3;
        const ballX = X(faceBuf[ballOffset]);
        const ballY = Y(faceBuf[ballOffset + 1]) - faceBuf[ballOffset + 2] * sy * z * 0.5;
        const playerX = X(faceBuf[playerOffset]) + (faceOffsets.current.get(touch.slot)?.x ?? 0);
        const playerY = Y(faceBuf[playerOffset + 1]) - faceBuf[playerOffset + 2] * sy * z * 0.5
          + (faceOffsets.current.get(touch.slot)?.y ?? 0);
        return resolveBallArrivalDirection(ballX, ballY, playerX, playerY, currentX, currentY);
      };
      if (sceneChanged) {
        prevTrue.x = X(truePos[BALL_SLOT * 3]);
        prevTrue.y = Y(truePos[BALL_SLOT * 3 + 1]);
      }

      // Real-world scale: a dot ~1.9 m and a face under half the goal mouth, never unreadable.
      const pxPerM = sx * z;
      const dotPx = Math.min(22, Math.max(10, 2 * pxPerM));
      // A face is about a third of the goal mouth on screen: the goal always dwarfs the keeper.
      const facePx = Math.min(66, Math.max(26, GOAL_WIDTH_M * pxPerM * 0.42));
      const ballPx = Math.min(20, Math.max(10, 1.7 * pxPerM));
      if (layerRef.current) {
        layerRef.current.style.setProperty('--dot', `${dotPx}px`);
        layerRef.current.style.setProperty('--face', `${facePx}px`);
        layerRef.current.style.setProperty('--ball', `${ballPx}px`);
      }
      if (zoneRef.current) zoneRef.current.style.setProperty('--strength', String(0.72 + director.pressure * 0.28));

      // Callouts: relax the portraits apart (in screen pixels), smoothly, never jumping.
      const faceL = facePx;
      const cast = castSlotsRef.current;
      const gap = 3;
      const anchors = cast.map(s => {
        // The portrait and its tag (below it for the left side, above for the right).
        const tag = nameRefs.current.get(s);
        const tagW = tag?.offsetWidth ?? 0;
        const tagH = (tag?.offsetHeight ?? 0) + 2;
        const below = sideOfSlot(s) === 'left' ? 1 : -1;
        return { s, x: X(pos[s * 3]), y: Y(pos[s * 3 + 1]), hw: Math.max(faceL, tagW) / 2 + gap, hh: (faceL + tagH) / 2 + gap, cy: (below * tagH) / 2 };
      });
      const goal = anchors.map(a => {
        const o = faceOffsets.current.get(a.s) ?? { x: 0, y: 0 };
        return { x: o.x * 0.96, y: o.y * 0.96 }; // drift home slowly when there is room
      });
      for (let iteration = 0; iteration < 12; iteration++) {
        for (let i = 0; i < anchors.length; i++) {
          for (let j = i + 1; j < anchors.length; j++) {
            const a = anchors[i], b = anchors[j];
            // Opponents in a duel (a challenge, a block) may overlap a little, which reads as
            // the contact it is; their tags sit on opposite sides. Team-mates stay apart, tags too.
            const duel = sideOfSlot(a.s) !== sideOfSlot(b.s);
            let dx = a.x + goal[i].x - (b.x + goal[j].x);
            const dy = duel ? a.y + goal[i].y - (b.y + goal[j].y) : a.y + a.cy + goal[i].y - (b.y + b.cy + goal[j].y);
            const ox = (duel ? faceL * 0.7 : a.hw + b.hw) - Math.abs(dx);
            const oy = (duel ? faceL * 0.7 : a.hh + b.hh) - Math.abs(dy);
            if (ox <= 0 || oy <= 0) continue;
            // Apart along the shorter way out (sideways when level, so tags sit side by side).
            if (ox < oy) {
              if (Math.abs(dx) < 0.01) dx = i % 2 ? 1 : -1;
              const push = (ox / 2) * Math.sign(dx);
              goal[i].x += push; goal[j].x -= push;
            } else {
              const sy = dy === 0 ? (a.cy >= b.cy ? 1 : -1) : Math.sign(dy);
              goal[i].y += (oy / 2) * sy; goal[j].y -= (oy / 2) * sy;
            }
          }
        }
      }
      const follow = 1 - Math.pow(1 - 0.45, dt * 60);
      anchors.forEach((a, i) => {
        const prevOff = faceOffsets.current.get(a.s) ?? { x: 0, y: 0 };
        const next = { x: prevOff.x + (goal[i].x - prevOff.x) * follow, y: prevOff.y + (goal[i].y - prevOff.y) * follow };
        faceOffsets.current.set(a.s, next);
      });
      for (const s of Array.from(faceOffsets.current.keys())) if (!cast.includes(s)) faceOffsets.current.delete(s);

      for (let s = 0; s < 22; s++) {
        const x = pos[s * 3];
        const y = pos[s * 3 + 1];
        const height = pos[s * 3 + 2];
        const vx = primed ? (x - prev[s * 2]) / dt : 0;
        const vy = primed ? (y - prev[s * 2 + 1]) / dt : 0;
        let shapeX = 1, shapeY = 1, angle = 0, shiftY = 0;
        prev[s * 2] = x;
        prev[s * 2 + 1] = y;
        // A keeper in the air with lateral speed is diving: lean the body into it.
        let pose = '';
        if (keeperSlots.current.has(s) && height > 0.12) {
          const lean = Math.max(-75, Math.min(75, vy * 9));
          pose = ` rotate(${Math.abs(vy) > 1 ? lean : 0}deg) scaleY(1.12)`;
          shapeY *= 1.12;
          angle = Math.abs(vy) > 1 ? lean * Math.PI / 180 : 0;
        } else if (height > 0.05) {
          shapeX *= 1 + height * 0.3;
          shapeY *= 1 + height * 0.3;
          pose = ` scale(${1 + height * 0.3})`;
        }
        // Down on the grass after a slide, or stretching into a lunge (eased in and out over ~140 ms).
        const ease = Math.min(1, dt / 0.14);
        downW[s] += ((s === downRef.current ? 1 : 0) - downW[s]) * ease;
        lungeW[s] += ((s === lungeRef.current ? 1 : 0) - lungeW[s]) * ease;
        // A bicycle kick turns him over in the air; a diving header lays him flat, head first.
        const poseNow = poseRef.current;
        flipW[s] += ((poseNow?.slot === s && poseNow.kind === 'flip' ? 1 : 0) - flipW[s]) * Math.min(1, dt / 0.12);
        diveW[s] += ((poseNow?.slot === s && poseNow.kind === 'dive' ? 1 : 0) - diveW[s]) * Math.min(1, dt / 0.1);
        // A body going over: tips to the side and shrinks a little, quick on the way down.
        fallW[s] += ((poseNow?.slot === s && poseNow.kind === 'fall' ? 1 : 0) - fallW[s]) * Math.min(1, dt / 0.08);
        if (fallW[s] > 0.01) pose += ` rotate(${(fallW[s] * (s < 11 ? 78 : -78)).toFixed(1)}deg) scale(${(1 - 0.1 * fallW[s]).toFixed(3)})`;
        if (flipW[s] > 0.01) pose += ` rotate(${(flipW[s] * 180).toFixed(1)}deg)`;
        if (diveW[s] > 0.01) {
          shapeX *= 1 + 0.25 * diveW[s];
          shapeY *= 1 - 0.14 * diveW[s];
          pose += ` scale(${(1 + 0.25 * diveW[s]).toFixed(3)},${(1 - 0.14 * diveW[s]).toFixed(3)})`;
        }
        // A slide should read as a low, stretched movement, not a portrait crushed flat.
        if (downW[s] > 0.01) pose += ` translateY(${(downW[s] * 11).toFixed(1)}%) scale(${(1 + 0.14 * downW[s]).toFixed(3)},${(1 - 0.16 * downW[s]).toFixed(3)})`;
        else if (lungeW[s] > 0.01) pose += ` scale(${(1 + 0.22 * lungeW[s]).toFixed(3)})`;
        if (downW[s] > 0.01) {
          shapeX *= 1 + 0.14 * downW[s];
          shapeY *= 1 - 0.16 * downW[s];
          shiftY = facePx * downW[s] * 0.11;
        } else if (lungeW[s] > 0.01) {
          // The frame-loop stretch composes with the CSS 1.1 scale on the portrait image.
          shapeX *= (1 + 0.22 * lungeW[s]) * 1.1;
          shapeY *= (1 + 0.22 * lungeW[s]) * 1.1;
        }
        faceScaleX[s] = shapeX;
        faceScaleY[s] = shapeY;
        faceAngle[s] = angle;
        faceShiftY[s] = shiftY;
        const follow = 1 - Math.pow(1 - 0.25, dt * 60);
        velX[s] += (vx - velX[s]) * follow;
        velY[s] += (vy - velY[s]) * follow;
        const running = Math.hypot(velX[s], velY[s]);
        if (running > 0.8) {
          facing[s * 2] += (velX[s] / running - facing[s * 2]) * follow;
          facing[s * 2 + 1] += (velY[s] / running - facing[s * 2 + 1]) * follow;
        }
        const dot = dotRefs.current[s];
        if (dot) dot.style.transform = `translate3d(${X(x)}px,${Y(y)}px,0)${pose}`;
        const face = faceRefs.current.get(s);
        if (face) {
          // Only the portrait leans into a dive; the name tag stays level.
          const o = faceOffsets.current.get(s) ?? { x: 0, y: 0 };
          // Lift the portrait away from its ground shadow when the player jumps.
          const lift = height * sy * z * 0.5;
          face.style.transform = `translate3d(${X(x) + o.x}px,${Y(y) + o.y - lift}px,0)`;
          face.style.setProperty('--pose', pose || 'none');
          // Off the ground (a hop, a header): his shadow stays on the grass below.
          face.style.setProperty('--air', height > 0.05 ? height.toFixed(2) : '0');
        }
      }
      // The referee, in a red card scene.
      const refEl = refElRef.current;
      if (refEl) {
        if (director.sampleReferee(refBuf)) {
          refEl.style.opacity = '1';
          // The scale goes in the same transform: a separate scale property would scale the place too.
          refEl.style.transform = `translate3d(${X(refBuf[0])}px,${Y(refBuf[1])}px,0) scale(var(--ref-scale, 1))`;
        } else if (refEl.style.opacity !== '0') refEl.style.opacity = '0';
      }
      const tugEl = tugElRef.current;
      if (tugEl) {
        const t = tugRef.current;
        if (t) {
          const ax = X(pos[t.a * 3]), ay = Y(pos[t.a * 3 + 1]), bx = X(pos[t.b * 3]), by = Y(pos[t.b * 3 + 1]);
          tugEl.style.width = `${Math.hypot(bx - ax, by - ay).toFixed(1)}px`;
          tugEl.style.transform = `translate3d(${ax}px,${ay}px,0) rotate(${Math.atan2(by - ay, bx - ax)}rad)`;
          tugEl.style.opacity = '1';
        } else if (tugEl.style.opacity !== '0') tugEl.style.opacity = '0';
      }
      const contactEl = contactElRef.current;
      if (contactEl && contactAnchor.current) contactEl.style.transform = `translate3d(${X(contactAnchor.current.x)}px,${Y(contactAnchor.current.y)}px,0)`;
      const ballWasPrimed = primed;
      const ballFollow = 1 - Math.pow(1 - 0.3, dt * 60);
      const bvx = ballWasPrimed ? (pos[BALL_SLOT * 3] - lastBall.x) / dt : 0;
      const bvy = ballWasPrimed ? (pos[BALL_SLOT * 3 + 1] - lastBall.y) / dt : 0;
      primed = true;
      velX[BALL_SLOT] += (Math.max(-60, Math.min(60, bvx)) - velX[BALL_SLOT]) * ballFollow;
      velY[BALL_SLOT] += (Math.max(-60, Math.min(60, bvy)) - velY[BALL_SLOT]) * ballFollow;
      ballSpeed = Math.hypot(velX[BALL_SLOT], velY[BALL_SLOT]);
      // On the ball, from the play's own record of who touches it (never from just being near):
      // the last player to touch it has it while it stays at his feet; a struck or passed ball
      // belongs to nobody until the next touch.
      const gapTo = (s: number) => Math.hypot(pos[s * 3] - pos[BALL_SLOT * 3], pos[s * 3 + 1] - pos[BALL_SLOT * 3 + 1]);
      let lastTouch: { t: number; slot: number } | null = null;
      let nextTouch: { t: number; slot: number } | null = null;
      if (playTime >= 0 && !radioRef.current) {
        for (const touch of touchesRef.current) {
          if (touch.t > playTime) { nextTouch = touch; break; }
          lastTouch = touch;
        }
      }
      const sameCarrier = lastTouch?.slot === holderRef.current;
      // The authored foot point sits about half a metre from the player. A compact margin
      // keeps real touches attached but lets a pass leave the carrier promptly.
      const controlRadius = sameCarrier ? 1.3 : 1.1;
      const holder = lastTouch && !shotInFlight && pos[BALL_SLOT * 3 + 2] < 0.9 && gapTo(lastTouch.slot) < controlRadius ? lastTouch.slot : -1;
      holderRef.current = holder;

      // Keep the ball on the visible edge of the holder. Its contact direction turns slowly
      // toward his facing while he carries it; the radius stays fixed, with no forward bob.
      let adjX = 0;
      let adjY = 0;
      let heldSurface: HeldBallSurface | null = null;
      if (holder < 0) anchor.slot = -1;
      if (holder >= 0) {
        const off = faceOffsets.current.get(holder);
        const speed = Math.hypot(velX[holder], velY[holder]);
        let fx = facing[holder * 2] * sx;
        let fy = facing[holder * 2 + 1] * sy;
        const flen = Math.hypot(fx, fy) || 1;
        fx /= flen; fy /= flen;
        // Keep the arrival side on contact, then let the ball turn at a calm, fixed angular rate.
        const hx = X(pos[holder * 3]) + (off?.x ?? 0), hy = Y(pos[holder * 3 + 1]) + (off?.y ?? 0);
        const carrierTouch = lastTouch?.slot === holder ? lastTouch : null;
        const controlBlend = carrierTouch
          ? ballControlBlendWeight(playTime - carrierTouch.t)
          : 1;
        const releaseCandidate = nextTouch?.slot === holder && !isInitialPossessionTouch(nextTouch)
          ? nextTouch
          : null;
        let exitDirection: { x: number; y: number } | null = null;
        if (releaseCandidate) {
          exitDirection = touchExitDirection(releaseCandidate, anchor.x, anchor.y);
          releaseAim.slot = holder;
          releaseAim.t = releaseCandidate.t;
          releaseAim.x = exitDirection.x;
          releaseAim.y = exitDirection.y;
        } else if (
          lastTouch?.slot === holder
          && releaseAim.slot === holder
          && playTime >= releaseAim.t
          && playTime - releaseAim.t <= 120
        ) {
          // Keep the prepared contact point for the first frames after a pass touch, until
          // the ball has actually left the carrier's control radius.
          exitDirection = { x: releaseAim.x, y: releaseAim.y };
        }
        if (holder !== anchor.slot) {
          const bx0 = X(pos[BALL_SLOT * 3]) + ballAdj.x - hx, by0 = Y(pos[BALL_SLOT * 3 + 1]) + ballAdj.y - hy;
          const blen = Math.hypot(bx0, by0);
          // Start possession at the point where the arriving ball was drawn; don't snap it
          // forward just because the carrier happens to face another direction.
          Object.assign(anchor, blen > 1 ? { slot: holder, x: bx0 / blen, y: by0 / blen } : { slot: holder, x: fx, y: fy });
        } else {
          const targetDirection = exitDirection ?? { x: fx, y: fy };
          const turnWeight = controlBlend * (exitDirection ? 1 : Math.min(1, speed / 2));
          const turnRate = exitDirection ? BALL_RELEASE_ALIGNMENT_RAD_PER_SEC : BALL_CONTROL_ROTATION_RAD_PER_SEC;
          const maxTurn = turnRate * turnWeight * Math.max(0, dt);
          const turned = advanceBallContactDirection(anchor, targetDirection, maxTurn);
          anchor.x = turned.x;
          anchor.y = turned.y;
        }
        fx = anchor.x; fy = anchor.y;
        const holderX = X(pos[holder * 3]) + (off?.x ?? 0);
        const playerLift = pos[holder * 3 + 2] * sy * z * 0.5;
        const holderY = Y(pos[holder * 3 + 1]) + (off?.y ?? 0) - playerLift + faceShiftY[holder];
        const holderSize = faceRefs.current.has(holder) ? facePx : dotPx;
        const radius = faceSurfaceRadius(
          fx,
          fy,
          holderSize * faceScaleX[holder] / 2,
          holderSize * faceScaleY[holder] / 2,
          faceAngle[holder],
        );
        const ballLift = pos[BALL_SLOT * 3 + 2] * sy * z * 0.5;
        const ballRadius = ballPx * (1 + pos[BALL_SLOT * 3 + 2] * 0.12) / 2;
        const clearance = Math.max(2, pxPerM * 0.12);
        const reach = radius + ballRadius + clearance;
        heldSurface = {
          x: holderX, y: holderY, dx: fx, dy: fy,
          rx: holderSize * faceScaleX[holder] / 2,
          ry: holderSize * faceScaleY[holder] / 2,
          angle: faceAngle[holder], ballRadius, clearance, lift: ballLift,
          maxAngularSpeed: exitDirection ? BALL_RELEASE_ALIGNMENT_RAD_PER_SEC : BALL_CONTROL_ROTATION_RAD_PER_SEC,
        };
        adjX = holderX + fx * reach - X(pos[BALL_SLOT * 3]);
        adjY = holderY + fy * reach + ballLift - Y(pos[BALL_SLOT * 3 + 1]);
      }
      // Only the timeline's next touch may meet the ball to a player. Nearest-player
      // attraction bends airborne passes and can depict a contact the play never had.
      let receiver = -1;
      let receiverWeight = 0;
      let openingPossession = false;
      let directReception = false;
      let newReception = false;
      if (holder < 0 && nextTouch && nextTouch.slot !== lastTouch?.slot && !radioRef.current && !shotInFlight) {
        const untilTouch = nextTouch.t - playTime;
        const firstTouch = touchesRef.current[0] ?? null;
        const opening = firstTouch !== null
          && nextTouch.t === firstTouch.t
          && nextTouch.slot === firstTouch.slot
          && isInitialPossessionTouch(nextTouch)
          && playTime < nextTouch.t;
        if (opening || untilTouch <= BALL_RECEPTION_BLEND_MS) {
          const approach = opening ? 1 : ballReceptionBlendWeight(untilTouch);
          receiver = nextTouch.slot;
          receiverWeight = approach;
          openingPossession = opening;
        }
      }
      if (receiver >= 0 && receiverWeight > 0) {
        if (nextTouch && receptionTouchAt !== nextTouch.t) {
          receptionTouchAt = nextTouch.t;
          receptionStartOffset.x = ballAdj.x;
          receptionStartOffset.y = ballAdj.y;
          newReception = true;
        }
        const off = faceOffsets.current.get(receiver);
        const playerX = X(pos[receiver * 3]) + (off?.x ?? 0);
        const playerLift = pos[receiver * 3 + 2] * sy * z * 0.5;
        const playerY = Y(pos[receiver * 3 + 1]) + (off?.y ?? 0) - playerLift + faceShiftY[receiver];
        const size = faceRefs.current.has(receiver) ? facePx : dotPx;
        const ballLift = pos[BALL_SLOT * 3 + 2] * sy * z * 0.5;
        if (newReception) {
          const arrivalX = X(pos[BALL_SLOT * 3]) + ballAdj.x - playerX;
          const arrivalY = Y(pos[BALL_SLOT * 3 + 1]) + ballAdj.y - ballLift - playerY;
          const arrivalDirection = nextTouch
            ? touchArrivalDirection(nextTouch, arrivalX, arrivalY)
            : resolveBallContactDirection(0, 0, arrivalX, arrivalY);
          receptionStartDirection.x = arrivalDirection.x;
          receptionStartDirection.y = arrivalDirection.y;
        }
        const contactOffset = blendBallToPlayerSurface({
          ballX: X(pos[BALL_SLOT * 3]),
          ballY: Y(pos[BALL_SLOT * 3 + 1]),
          ballLift,
          offsetX: receptionStartOffset.x,
          offsetY: receptionStartOffset.y,
          playerX,
          playerY,
          playerRadiusX: size * faceScaleX[receiver] / 2,
          playerRadiusY: size * faceScaleY[receiver] / 2,
          playerAngle: faceAngle[receiver],
          ballRadius: ballPx * (1 + pos[BALL_SLOT * 3 + 2] * 0.12) / 2,
          clearance: Math.max(2, pxPerM * 0.12),
          arrivalDirection: receptionStartDirection,
        }, receiverWeight);
        if (sceneChanged && openingPossession) {
          ballAdj.x = contactOffset.x;
          ballAdj.y = contactOffset.y;
          adjVel.x = 0;
          adjVel.y = 0;
        } else {
          // The reception blend is already eased over time; applying another spring here
          // would make it lag behind the touch and then catch up abruptly on the next frame.
          if (dt > 0) {
            adjVel.x = (contactOffset.x - ballAdj.x) / dt;
            adjVel.y = (contactOffset.y - ballAdj.y) / dt;
          }
          ballAdj.x = contactOffset.x;
          ballAdj.y = contactOffset.y;
        }
        directReception = true;
        adjX = contactOffset.x;
        adjY = contactOffset.y;
      } else {
        receptionTouchAt = -1;
      }
      const springW = holder >= 0 ? 24 : shotInFlight ? 34 : 16;
      // Who glows: the holder; or whoever just touched the ball (a one-touch pass, a header, a
      // strike, a save), long enough to be seen and until the ball has left him; and the next
      // to touch it a beat early, as the drawn ball (which glides to his feet) gets there. Only
      // real touches: nobody lights up for passing close by.
      const glow = holder >= 0 ? holder
        : nextTouch && nextTouch.t - playTime <= GLOW_LEAD_MS ? nextTouch.slot
          : lastTouch && (playTime - lastTouch.t < GLOW_HOLD_MS || (!shotInFlight && gapTo(lastTouch.slot) < 2.2)) ? lastTouch.slot : -1;
      const shooter = shotInFlight && lastTouch ? lastTouch.slot : -1;
      for (const { slot, role } of castRef.current) {
        const step = shotInFlight && slot !== shooter && role !== 'goalkeeper';
        if (step === aside.has(slot)) continue;
        faceRefs.current.get(slot)?.classList.toggle('live-pitch__face--aside', step);
        if (step) aside.add(slot); else aside.delete(slot);
      }
      if (glow !== lit) {
        dotRefs.current[lit]?.classList.remove('live-pitch__dot--ball');
        faceRefs.current.get(lit)?.classList.remove('live-pitch__face--ball');
        lit = glow;
      }
      // Portrait nodes can be mounted again for a new cast while the same slot stays lit.
      // Reapply to the current node so the ring cannot disappear during a carried ball.
      if (glow >= 0) {
        dotRefs.current[glow]?.classList.add('live-pitch__dot--ball');
        faceRefs.current.get(glow)?.classList.add('live-pitch__face--ball');
      }
      if (shotInFlight) {
        if (strikeContactPending && lastTouch) {
          const striker = lastTouch.slot;
          const face = faceRefs.current.has(striker);
          const off = face ? faceOffsets.current.get(striker) : undefined;
          const playerX = X(pos[striker * 3]) + (off?.x ?? 0);
          const playerLift = pos[striker * 3 + 2] * sy * z * 0.5;
          const playerY = Y(pos[striker * 3 + 1]) + (off?.y ?? 0) - playerLift + faceShiftY[striker];
          const ballX = X(pos[BALL_SLOT * 3]);
          const ballY = Y(pos[BALL_SLOT * 3 + 1]) - pos[BALL_SLOT * 3 + 2] * sy * z * 0.5;
          // Follow the authored outgoing path so the contact leaves from its matching side.
          const dx = ballX + ballAdj.x - playerX;
          const dy = ballY + ballAdj.y - playerY;
          const outgoing = touchExitDirection(lastTouch, dx, dy);
          // Prepare the exact circumference point for the real outgoing path. Possession has
          // already been aligning this anchor; this final projection removes only the small
          // remaining error so the ball cannot leave from the top when the play goes right.
          const contactDirection = outgoing;
          const ballScale = 1 + pos[BALL_SLOT * 3 + 2] * 0.12;
          const strikerSize = face ? facePx : dotPx;
          const surfaceRadius = faceSurfaceRadius(
            contactDirection.x,
            contactDirection.y,
            strikerSize * faceScaleX[striker] / 2,
            strikerSize * faceScaleY[striker] / 2,
            faceAngle[striker],
          );
          const contactRadius = surfaceRadius + ballPx * ballScale / 2 + Math.max(2, pxPerM * 0.12);
          const contactX = playerX + contactDirection.x * contactRadius;
          const contactY = playerY + contactDirection.y * contactRadius;
          strikeAdj.x = contactX - ballX;
          strikeAdj.y = contactY - (Y(pos[BALL_SLOT * 3 + 1]) - pos[BALL_SLOT * 3 + 2] * sy * z * 0.5);
          strikeContactPending = false;
        }
        // The strike's offset melts away along its flight; a rebound strike has less time to arrival.
        const u = Math.min(1, (time - strikeAt) / Math.max(1, strikeFlightMs));
        const keep = 1 - u * u * (3 - 2 * u);
        const contactBlend = ballControlBlendWeight(time - strikeAt, BALL_STRIKE_CONTACT_BLEND_MS);
        const contactX = strikeStartAdj.x + (strikeAdj.x - strikeStartAdj.x) * contactBlend;
        const contactY = strikeStartAdj.y + (strikeAdj.y - strikeStartAdj.y) * contactBlend;
        adjX = contactX * keep;
        adjY = contactY * keep;
        ballAdj.x = adjX;
        ballAdj.y = adjY;
        adjVel.x = 0;
        adjVel.y = 0;
      }
      // A controlled ball follows the holder, not its true path (which may still be running
      // through him): the path's own motion relative to him is taken out of the offset. On the
      // first touch the ball keeps its speed only up to what reaches his feet without running
      // past them, so it settles there at once instead of overshooting and coming back.
      const trueX = X(pos[BALL_SLOT * 3]);
      const trueY = Y(pos[BALL_SLOT * 3 + 1]);
      if (holder >= 0) {
        const heldX = X(pos[holder * 3]);
        const heldY = Y(pos[holder * 3 + 1]);
        if (holder === prevHolder) {
          ballAdj.x -= trueX - prevTrue.x - (heldX - prevHeld.x);
          ballAdj.y -= trueY - prevTrue.y - (heldY - prevHeld.y);
        } else if (dt > 0) {
          // The ball as drawn, relative to him (px/s).
          const vx = (trueX - prevTrue.x) / dt + adjVel.x - velX[holder] * sx * z;
          const vy = (trueY - prevTrue.y) / dt + adjVel.y - velY[holder] * sy * z;
          const dx = adjX - ballAdj.x;
          const dy = adjY - ballAdj.y;
          const d = Math.hypot(dx, dy) || 1;
          const along = Math.max(0, Math.min((vx * dx + vy * dy) / d, springW * d));
          adjVel.x = (dx / d) * along;
          adjVel.y = (dy / d) * along;
        }
        prevHeld.x = heldX;
        prevHeld.y = heldY;
      }
      prevTrue.x = trueX;
      prevTrue.y = trueY;
      prevHolder = holder;
      for (let i = 0; i < 2 && !shotInFlight && !directReception; i++) {
        const h2 = Math.min(dt, 0.05) / 2;
        adjVel.x += (springW * springW * (adjX - ballAdj.x) - 2 * springW * adjVel.x) * h2;
        adjVel.y += (springW * springW * (adjY - ballAdj.y) - 2 * springW * adjVel.y) * h2;
        ballAdj.x += adjVel.x * h2;
        ballAdj.y += adjVel.y * h2;
      }
      // The spring makes possession feel soft, but it must never pull the ball through
      // the portrait while it catches up after a touch or a change of direction.
      if (heldSurface) {
        const trueX = X(pos[BALL_SLOT * 3]);
        const trueY = Y(pos[BALL_SLOT * 3 + 1]);
        const contact = constrainBallOutsideSurface({
          ballX: trueX + ballAdj.x,
          ballY: trueY + ballAdj.y - heldSurface.lift,
          playerX: heldSurface.x,
          playerY: heldSurface.y,
          playerRadiusX: heldSurface.rx,
          playerRadiusY: heldSurface.ry,
          playerAngle: heldSurface.angle,
          ballRadius: heldSurface.ballRadius,
          clearance: heldSurface.clearance,
          velocityX: adjVel.x,
          velocityY: adjVel.y,
          fallbackX: heldSurface.dx,
          fallbackY: heldSurface.dy,
          maxAngularSpeed: heldSurface.maxAngularSpeed,
        });
        if (contact.collided) {
          ballAdj.x = contact.x - trueX;
          ballAdj.y = contact.y + heldSurface.lift - trueY;
          adjVel.x = contact.velocityX;
          adjVel.y = contact.velocityY;
        }
      }
      const bx = X(pos[BALL_SLOT * 3]) + ballAdj.x;
      const by = Y(pos[BALL_SLOT * 3 + 1]) + ballAdj.y;
      const bz = pos[BALL_SLOT * 3 + 2];
      // Bursts: armed on their beat at the ball as drawn, then kept on that spot of the pitch.
      if (layerRef.current) layerRef.current.style.setProperty('--burst', `${pxPerM * 5.4}px`);
      bursts[0].el = kickRef.current;
      bursts[1].el = flashRef.current;
      [pendingKick, pendingFlash].forEach((pending, i) => {
        const burst = bursts[i];
        if (pending && burst.el) {
          Object.assign(burst, { px: pos[BALL_SLOT * 3], py: pos[BALL_SLOT * 3 + 1], ax: ballAdj.x, ay: ballAdj.y, lift: bz, armed: true });
          burst.el.classList.remove('live-pitch__burst--on');
          void burst.el.offsetWidth; // restart the animation
          burst.el.classList.add('live-pitch__burst--on');
        }
        if (burst.armed && burst.el) {
          burst.el.style.transform = `translate3d(${X(burst.px) + burst.ax}px,${Y(burst.py) + burst.ay - burst.lift * sy * z * 0.5}px,0)`;
        }
      });
      pendingKick = false;
      pendingFlash = false;
      // The tackle's mark: it grows with him while he slides, then stays and fades.
      const skidEl = skidRef.current;
      if (skidEl) {
        const age = time - skid.at;
        if (skid.on && age <= skid.moveMs) { skid.ex = pos[skid.slot * 3]; skid.ey = pos[skid.slot * 3 + 1]; }
        const fade = skid.on ? (age <= skid.moveMs ? 1 : 1 - (age - skid.moveMs) / skid.fadeMs) : 0;
        if (fade <= 0 || radioRef.current) {
          skid.on = false;
          skidEl.style.opacity = '0';
        } else {
          const off = faceOffsets.current.get(skid.slot) ?? { x: 0, y: 0 };
          const x0 = X(skid.fx) + off.x, y0 = Y(skid.fy) + off.y;
          const x1 = X(skid.ex) + off.x, y1 = Y(skid.ey) + off.y;
          const length = Math.hypot(x1 - x0, y1 - y0);
          skidEl.style.width = `${length}px`;
          skidEl.style.transform = `translate3d(${x0}px,${y0}px,0) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`;
          skidEl.style.opacity = String(Math.min(1, length / 6) * fade * (skid.lunge ? 0.7 : 1));
        }
      }
      // A ball played (struck or passed) leaves a short, frame-rate independent trail.
      const trailProgress = Math.max(0, Math.min(1, (ballSpeed - 7) / 12));
      const trail = radioRef.current || holder >= 0 ? 0 : trailProgress * trailProgress * (3 - 2 * trailProgress);
      if (radioRef.current || holder >= 0) trailHistory.length = 0;
      else {
        trailHistory.unshift({ x: bx, y: by - bz * sy * z * 0.5, at: time });
        while (trailHistory.length > 1 && trailHistory[trailHistory.length - 1].at < time - BALL_TRAIL_SAMPLE_AGES_MS[2] - BALL_RENDER_SMOOTH_MS) trailHistory.pop();
      }
      ghostRefs.current.forEach((ghost, i) => {
        if (!ghost) return;
        const age = BALL_TRAIL_SAMPLE_AGES_MS[i] ?? BALL_TRAIL_SAMPLE_AGES_MS[2];
        const oldest = trailHistory[trailHistory.length - 1];
        const coverage = oldest ? Math.max(0, Math.min(1, (time - oldest.at) / age)) : 0;
        const point = sampleBallTrailAt(trailHistory, time - age);
        const p = point ?? { x: bx, y: by - bz * sy * z * 0.5 };
        ghost.style.opacity = String(trail * BALL_TRAIL_OPACITY[i] * coverage);
        ghost.style.transform = `translate3d(${p.x}px,${p.y}px,0) scale(${0.82 - i * 0.14})`;
      });
      if (ballRef.current) ballRef.current.style.transform = `translate3d(${bx}px,${by - bz * sy * z * 0.5}px,0) scale(${1 + bz * 0.12})`;
      // The ball rolls: it spins with the distance it covers, in the direction it travels.
      const mx = pos[BALL_SLOT * 3] - lastBall.x;
      const my = pos[BALL_SLOT * 3 + 1] - lastBall.y;
      const moved = Math.hypot(mx, my);
      if (primed && moved < 6) spin += moved * (mx >= 0 ? 1 : -1) * 55;
      lastBall = { x: pos[BALL_SLOT * 3], y: pos[BALL_SLOT * 3 + 1] };
      if (ballSkinRef.current) ballSkinRef.current.style.transform = `rotate(${spin}deg)`;
      // In the air, the shadow shrinks and softens.
      if (shadowRef.current) {
        const lift = Math.min(1, bz / 4);
        shadowRef.current.style.transform = `translate3d(${bx}px,${by}px,0) scale(${1 - lift * 0.45})`;
        shadowRef.current.style.opacity = String(1 - lift * 0.6);
      }
      schedule();
    };
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      if (watchdog) clearTimeout(watchdog);
      if (timer) clearTimeout(timer);
    };
  }, [director]);

  const playerAtSlot = (slot: number) => {
    const side = sideOfSlot(slot);
    const squad = director.sides[side];
    const playerId = squad.playerIds[slot - slotBase(side)];
    return playerId ? players.get(statKey(squad.teamId, playerId)) : undefined;
  };
  const castSlots = new Set(snap.cast.map(c => c.slot));
  strikeRef.current = effects.strike ? snap.strikeFocus : null;

  return (
    <div ref={frameRef} className={`live-pitch${radio ? ' live-pitch--radio' : ''} ${className ?? ''}`} style={{ background: theme.surround }} role="img" aria-label="Campo ao vivo da partida">
      <div ref={cameraRef} className="live-pitch__camera">
        <PitchFieldSvg theme={theme} netAnimLeft={netAnimLeft} netAnimRight={netAnimRight} />
        <PitchLight theme={theme} />

        {lastZone.current && (() => {
          // The third where the game is, lit in the colour of the side with the ball,
          // with chevrons pointing the way it attacks. It glides between thirds and
          // fades out while the players are on.
          const zone = lastZone.current;
          const start = [0, 35, 70][zone.third];
          const x0 = zone.side === 'left' ? start : 105 - start - 35;
          const towardRight = zone.side === 'left';
          return (
            <div
              ref={zoneRef}
              className={`live-pitch__zone${radio && !finalCard ? '' : ' live-pitch__zone--off'}`}
              style={{ transform: `translateX(${(x0 / 35) * 100}%)`, ['--zone' as string]: colors[zone.side] }}
            >
              <svg className={`live-pitch__zone-arrow${towardRight ? '' : ' live-pitch__zone-arrow--left'}`} viewBox="0 0 30 12" aria-hidden="true">
                <path d="M2 1l5 5-5 5M12 1l5 5-5 5M22 1l5 5-5 5" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {teamNames && (
                <span className="live-pitch__zone-label">
                  <span className="live-pitch__zone-team">{teamNames[zone.side]}</span>
                  <span>{ZONE_WORDS[zone.third]}</span>
                </span>
              )}
            </div>
          );
        })()}
      </div>
      <div ref={layerRef} className="live-pitch__layer">
        <div ref={shadowRef} className="live-pitch__shadow" />
        <div ref={skidRef} className="live-pitch__skid" aria-hidden="true" />
        {SLOTS.map(slot => {
          const side = sideOfSlot(slot);
          const hidden = snap.sentOff.has(slot) || castSlots.has(slot);
          const keeper = keeperSlots.current.has(slot) || roleOfSlot(director.sides, slot) === 'GK';
          return (
            <div
              key={slot}
              ref={el => { dotRefs.current[slot] = el; }}
              className={`live-pitch__dot${keeper ? ' live-pitch__dot--keeper' : ''}${hidden ? ' live-pitch__dot--hidden' : ''}${snap.injured.has(slot) ? ' live-pitch__dot--injured' : ''}${downSlot === slot ? ' live-pitch__dot--down' : ''}${lungeSlot === slot ? ' live-pitch__dot--lunge' : ''}`}
              style={{ background: colors[side] }}
            >
              <span className="live-pitch__num">{(slot % 11) + 1}</span>
            </div>
          );
        })}
        {snap.cast.map(({ slot, role }) => {
          const player = playerAtSlot(slot);
          return (
            <div
              key={`face-${slot}`}
              ref={el => { if (el) faceRefs.current.set(slot, el); else faceRefs.current.delete(slot); }}
              className={`live-pitch__face${snap.referee && role === 'defender' ? ' live-pitch__face--culprit' : ''}${snap.referee && role === 'finisher' ? ' live-pitch__face--victim' : ''}${sideOfSlot(slot) === 'right' ? ' live-pitch__face--label-top' : ''}${downSlot === slot ? ' live-pitch__face--down' : ''}${lungeSlot === slot ? ' live-pitch__face--lunge' : ''}`}
              style={{ ['--ring' as string]: colors[sideOfSlot(slot)] }}
            >
              <div className="live-pitch__face-img">
                {player && <PlayerPortrait playerId={player.id} photoUrl={player.photoUrl} lowRes={false} alt="" />}
              </div>
              {player && (
                <span ref={el => { if (el) nameRefs.current.set(slot, el); else nameRefs.current.delete(slot); }} className="live-pitch__name">
                  {compactName(player.shortName)}
                </span>
              )}
            </div>
          );
        })}
        <div ref={tugElRef} className="live-pitch__tug" style={{ opacity: 0 }} aria-hidden="true" />
        <div ref={refElRef} className="live-pitch__ref" style={{ opacity: 0, ['--ref-scale' as string]: refCard ? 1.25 : 1 }} aria-hidden="true">
          {effects.whistle && <span key={effects.whistle.id} className="live-pitch__ref-ring" />}
          {refCard && <span key={refCard.id} className={`live-pitch__ref-card live-pitch__ref-card--${refCard.card}`} />}
        </div>
        {contactPop && (
          <div ref={contactElRef} key={contactPop.id} className="live-pitch__contact" aria-hidden="true">
            <span className="live-pitch__contact-ring" />
            <span className="live-pitch__contact-icon">{contactPop.icon}</span>
            <span className="live-pitch__contact-text">{contactPop.text}</span>
          </div>
        )}
        {/* The strike burst and the save pulse (sized in metres via --burst, placed each frame). */}
        <div ref={kickRef} className="live-pitch__burst live-pitch__kick" aria-hidden="true">
          <svg viewBox="-2.7 -2.7 5.4 5.4">
            <circle r="1.1" fill="none" stroke="#fff" strokeWidth=".3" />
            <path d="M1.5 0H2.6M-1.5 0H-2.6M0 1.5V2.6M0 -1.5V-2.6M1.1 1.1L1.8 1.8M-1.1 -1.1L-1.8 -1.8M1.1 -1.1L1.8 -1.8M-1.1 1.1L-1.8 1.8" stroke="#fff" strokeWidth=".22" strokeLinecap="round" />
          </svg>
        </div>
        <div ref={flashRef} className="live-pitch__burst live-pitch__flash" aria-hidden="true">
          <svg viewBox="-2.7 -2.7 5.4 5.4"><circle r="2.2" fill="none" stroke="#fff" strokeWidth=".5" /></svg>
        </div>
        {[0, 1, 2].map(i => <div key={`ghost-${i}`} ref={el => { ghostRefs.current[i] = el; }} className="live-pitch__ghost" />)}
        <div ref={ballRef} className="live-pitch__ball"><span ref={ballSkinRef} className="live-pitch__ball-skin" /></div>
      </div>

      {refCard && (() => {
        const carded = playerAtSlot(refCard.slot);
        return (
          <div key={`stamp-${refCard.id}`} className={`live-pitch__stamp live-pitch__stamp--${refCard.card}`} role="status">
            <span className={`live-pitch__stamp-card${refCard.card === 'red' && refCard.label ? ' live-pitch__stamp-card--double' : ''}`} />
            {carded && <span className="live-pitch__stamp-face"><PlayerPortrait playerId={carded.id} photoUrl={carded.photoUrl} lowRes={false} alt="" /></span>}
            <span className="live-pitch__stamp-text">
              <b>{refCard.card === 'red' ? 'EXPULSO' : (refCard.label ?? 'ADVERTIDO')}</b>
              {carded && <i>{carded.shortName}</i>}
              {refCard.card === 'red' && refCard.label && <em>{refCard.label}</em>}
            </span>
          </div>
        );
      })()}
      {cardFlash && <div key={cardFlash.id} className={`live-pitch__card-flash live-pitch__card-flash--${cardFlash.card}`} aria-hidden="true" />}
      {effects.cutId > 0 && <div key={effects.cutId} className="live-pitch__cut" aria-hidden="true" />}
      {(() => {
        // One quiet notice at the top of the pitch for the quick events of the game.
        const chip = notice;
        if (!chip) return null;
        const name = chip.slots[0] !== undefined ? playerAtSlot(chip.slots[0])?.shortName : undefined;
        const text = chip.kind === 'tactic' ? chip.label : CHIP_TEXT[chip.kind];
        return (
          <div key={chip.id} className="live-pitch__chip" style={{ ['--team' as string]: chip.side ? colors[chip.side] : '#94a3b8' }} role="status">
            <span className="live-pitch__chip-icon">{chipIcon(chip)}</span>
            <span className="live-pitch__chip-text">{text}</span>
            {name && <span className="live-pitch__chip-name">{name}</span>}
          </div>
        );
      })()}
      {finalCard && (
        <div className="live-pitch__final" role="status">
          <span className="live-pitch__final-title">{finalCard.title}</span>
          <span className="live-pitch__final-score">{finalCard.score}</span>
          <span className="live-pitch__final-line">{finalCard.line}</span>
        </div>
      )}
      {snap.threat && (
        <div className="live-pitch__threat" style={{ background: THREAT[snap.threat.side], transform: `scaleX(${snap.threat.stage / 3})` }} />
      )}
    </div>
  );
}

/* ── Pitch themes (prototype of the "Gramado" cosmetic) ── */

/** Small deterministic noise so painted details look hand-made but never move between renders. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) >>> 0;
    return value / 4294967296;
  };
}

/** Clip that keeps margin decoration off the pitch (a hair outside the lines). */
function OffPitchClip({ id }: { id: string }) {
  return <clipPath id={id}><path clipRule="evenodd" d="M-30 -20H135V90H-30Z M-.45 -.45V68.45H105.45V-.45Z" /></clipPath>;
}

/** The grass in the theme's tones and pattern, inside the lines (105 × 68 m). */
function PitchGrass({ theme }: { theme: PitchTheme }) {
  const id = useId().replace(/:/g, '');
  const [a, b] = theme.grass;
  if (theme.pattern === 'checker') {
    return <g>{Array.from({ length: 10 * 8 }, (_, i) => {
      const col = i % 10;
      const row = Math.floor(i / 10);
      return <rect key={i} x={col * 10.5} y={row * 8.5} width="10.5" height="8.5" fill={(col + row) % 2 ? b : a} />;
    })}</g>;
  }
  if (theme.pattern === 'diagonal') {
    return (
      <g>
        <defs>
          <pattern id={`mow-${id}`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
            <rect width="6" height="12" fill={a} /><rect x="6" width="6" height="12" fill={b} />
          </pattern>
        </defs>
        <rect x="0" y="0" width="105" height="68" fill={`url(#mow-${id})`} />
      </g>
    );
  }
  if (theme.pattern === 'earth') {
    // Bare earth with grass surviving where nobody runs: along the touchlines and in the corners.
    const rand = seeded(7);
    const patches = Array.from({ length: 80 }, () => {
      const nearEdge = rand() < 0.7;
      const x = rand() * 105;
      const y = nearEdge ? (rand() < 0.5 ? rand() * 12 : 68 - rand() * 12) : rand() * 68;
      return { x, y, rx: 1 + rand() * 3.6, ry: .6 + rand() * 2, rot: rand() * 180, o: 0.3 + rand() * 0.35 };
    });
    return (
      <g>
        <defs>
          <filter id={`soft-${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".55" /></filter>
          <radialGradient id={`dirt-${id}`} cx="50%" cy="50%" r="65%"><stop offset="0%" stopColor="#86694a" /><stop offset="100%" stopColor={a} /></radialGradient>
        </defs>
        <rect x="0" y="0" width="105" height="68" fill={`url(#dirt-${id})`} />
        <g filter={`url(#soft-${id})`}>
          {patches.map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={b} opacity={p.o} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />)}
        </g>
      </g>
    );
  }
  if (theme.pattern === 'sand') {
    // Sand with wind ripples: long, gently waving lines a shade darker.
    const rand = seeded(5);
    const ripples = Array.from({ length: 26 }, (_, i) => {
      const y = 1.5 + i * 2.6 + rand() * .8;
      const amp = .25 + rand() * .35;
      let d = `M0 ${y.toFixed(2)}`;
      for (let x = 7; x <= 105; x += 7) d += ` Q${x - 3.5} ${(y + (x / 7 % 2 ? amp : -amp)).toFixed(2)} ${x} ${y.toFixed(2)}`;
      return d;
    });
    return (
      <g>
        <rect x="0" y="0" width="105" height="68" fill={a} />
        <g fill="none" stroke={b} strokeWidth=".35" strokeLinecap="round" opacity=".9">{ripples.map((d, i) => <path key={i} d={d} />)}</g>
      </g>
    );
  }
  if (theme.pattern === 'wet') {
    // Soaked grass: the usual stripes plus long, soft reflections of the floodlights.
    return (
      <g>
        <defs>
          <linearGradient id={`sheen-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#cfe6ff" stopOpacity=".05" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 10.5} y="0" width="10.5" height="68" fill={i % 2 ? b : a} />)}
        {[30, 70].map(x => <rect key={x} x={x} y="0" width="12" height="68" fill={`url(#sheen-${id})`} />)}
      </g>
    );
  }
  return <g>{Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 10.5} y="0" width="10.5" height="68" fill={i % 2 ? b : a} />)}</g>;
}

const STAR = 'M0,-1 L.29,-.4 L.95,-.31 L.47,.15 L.59,.81 L0,.5 L-.59,.81 L-.47,.15 L-.95,-.31 L-.29,-.4Z';

/** A mark painted faintly on the grass around the centre spot (under the lines). */
function PitchEmblem({ theme }: { theme: PitchTheme }) {
  const color = theme.emblemColor ?? theme.line;
  if (theme.emblem === 'starball') {
    // The ball of stars: eight outlined stars on a ring and one in the middle.
    return (
      <g fill="none" stroke={color} strokeWidth=".09" strokeLinejoin="round">
        <circle cx="52.5" cy="34" r="8.1" strokeWidth=".06" strokeDasharray=".3 .35" />
        {Array.from({ length: 8 }, (_, i) => {
          const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
          return <path key={i} d={STAR} transform={`translate(${52.5 + Math.cos(angle) * 5.1} ${34 + Math.sin(angle) * 5.1}) rotate(${(i / 8) * 360}) scale(1.75)`} />;
        })}
        <path d={STAR} transform="translate(52.5 34) scale(2.1)" />
      </g>
    );
  }
  if (theme.emblem === 'laurel') {
    // A laurel wreath around the centre circle, closed at the bottom by a star.
    const leaves = (side: 1 | -1) => Array.from({ length: 11 }, (_, i) => {
      const angle = Math.PI / 2 + side * (0.12 + i * 0.075) * Math.PI;
      const x = 52.5 + Math.cos(angle) * 11.6;
      const y = 34 + Math.sin(angle) * 11.6;
      const tilt = (angle * 180) / Math.PI + (side === 1 ? 65 : 115);
      return <ellipse key={`${side}-${i}`} cx={x} cy={y} rx="1.25" ry=".45" transform={`rotate(${tilt} ${x} ${y})`} />;
    });
    return (
      <g fill={color}>
        {leaves(1)}{leaves(-1)}
        <path d={STAR} transform="translate(52.5 46.4) scale(1.1)" />
        <circle cx="52.5" cy="34" r="6.2" fill="none" stroke={color} strokeWidth=".12" strokeDasharray=".45 .45" />
      </g>
    );
  }
  if (theme.emblem === 'confetti') {
    // Confetti scattered in a ring around the centre circle.
    const rand = seeded(19);
    const colors = ['#f72585', '#ffb703', '#3a86ff', '#06d6a0', '#ffffff'];
    return (
      <g opacity=".75">
        {Array.from({ length: 46 }, (_, i) => {
          const angle = rand() * Math.PI * 2;
          const r = 10 + rand() * 3.5;
          const x = 52.5 + Math.cos(angle) * r;
          const y = 34 + Math.sin(angle) * r;
          return <rect key={i} x={x - .3} y={y - .12} width=".6" height=".24" fill={colors[i % colors.length]} transform={`rotate(${rand() * 180} ${x} ${y})`} />;
        })}
      </g>
    );
  }
  if (theme.emblem === 'sun') {
    return <g fill={color}>{Array.from({ length: 16 }, (_, i) => (
      <rect key={i} x="-.18" y="-7.8" width=".36" height="2.4" rx=".18" transform={`translate(52.5 34) rotate(${i * 22.5})`} />
    ))}</g>;
  }
  return null;
}

/** Soft marks on the grass, under the lines: wear or puddles. */
function PitchGround({ theme }: { theme: PitchTheme }) {
  const id = useId().replace(/:/g, '');
  if (theme.ground === 'worn') {
    // Where the ball lives the grass is gone: the goalmouths and the centre are bare and darker.
    return (
      <g>
        <defs>
          <radialGradient id={`wear-${id}`}><stop offset="0%" stopColor="#5a3e24" stopOpacity=".55" /><stop offset="100%" stopColor="#5a3e24" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx="5" cy="34" rx="9" ry="11" fill={`url(#wear-${id})`} />
        <ellipse cx="100" cy="34" rx="9" ry="11" fill={`url(#wear-${id})`} />
        <ellipse cx="52.5" cy="34" rx="12" ry="9" fill={`url(#wear-${id})`} />
      </g>
    );
  }
  if (theme.ground === 'puddles') {
    // Shallow puddles: darker water with a thin light rim, mostly in the goalmouths.
    const puddles: Array<[number, number, number, number]> = [[7, 31, 3, 1.4], [98, 37, 3.4, 1.5], [51, 41, 2.2, 1]];
    return (
      <g>
        <defs><filter id={`pud-${id}`} x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation=".4" /></filter></defs>
        <g filter={`url(#pud-${id})`}>
          {puddles.map(([x, y, rx, ry]) => (
            <g key={`${x}-${y}`}>
              <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#0a1c16" opacity=".4" />
              <ellipse cx={x - rx * .2} cy={y - ry * .25} rx={rx * .5} ry={ry * .28} fill="#bcd8f0" opacity=".1" />
            </g>
          ))}
        </g>
      </g>
    );
  }
  return null;
}

/** Bold decoration in the margin only (snow, sea and umbrellas, streamers). */
function PitchMargin({ theme }: { theme: PitchTheme }) {
  const id = useId().replace(/:/g, '');
  if (theme.margin === 'snowdrifts') {
    // Snow piled outside the lines: in front of the boards, behind the goals, deeper in the corners.
    const rand = seeded(11);
    const drifts: Array<{ x: number; y: number; rx: number; ry: number }> = [];
    for (let x = -3; x <= 108; x += 3.5) {
      drifts.push({ x: x + rand() * 2, y: -2.25 + rand() * .2, rx: 1.6 + rand() * 1.6, ry: .35 + rand() * .25 });
      drifts.push({ x: x + rand() * 2, y: 68.65 + rand() * .2, rx: 1.6 + rand() * 1.6, ry: .35 + rand() * .25 });
    }
    for (let y = 2; y <= 66; y += 4) {
      if (y > 20 && y < 44) continue; // keep the goals and nets clear (a pile is up to ~3 m tall)
      drifts.push({ x: -1.6 - rand() * .6, y: y + rand() * 2, rx: 1 + rand() * .6, ry: 1.8 + rand() * 1.4 });
      drifts.push({ x: 106.6 + rand() * .6, y: y + rand() * 2, rx: 1 + rand() * .6, ry: 1.8 + rand() * 1.4 });
    }
    const corners: Array<[number, number]> = [[-1.8, -1.6], [106.8, -1.6], [-1.8, 69.6], [106.8, 69.6]];
    return (
      <g>
        <defs>
          <filter id={`snow-${id}`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation=".35" /></filter>
          <OffPitchClip id={`off-${id}`} />
        </defs>
        <g fill="#f6fafc" filter={`url(#snow-${id})`} clipPath={`url(#off-${id})`}>
          {drifts.map((d, i) => <ellipse key={i} cx={d.x} cy={d.y} rx={d.rx} ry={d.ry} />)}
          {corners.map(([x, y]) => <ellipse key={`c${x}-${y}`} cx={x} cy={y} rx="4.2" ry="2.6" />)}
        </g>
      </g>
    );
  }
  if (theme.margin === 'beach') {
    // The sea along the top touchline (waves and foam), umbrellas and towels along the bottom one.
    const rand = seeded(29);
    let foam = 'M-3 -.75';
    for (let x = -3; x <= 108; x += 2.2) foam += ` Q${x + 1.1} ${(-.35 - rand() * .5).toFixed(2)} ${x + 2.2} -.75`;
    const umbrellaColors = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'];
    return (
      <g>
        <defs>
          <linearGradient id={`sea-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0e4d7a" /><stop offset=".7" stopColor="#1b8fb5" /><stop offset="1" stopColor="#5cc8d6" /></linearGradient>
          <OffPitchClip id={`off-${id}`} />
        </defs>
        <g clipPath={`url(#off-${id})`}>
          <rect x="-30" y="-20" width="165" height="19.25" fill={`url(#sea-${id})`} />
          <path d={foam} fill="none" stroke="#ffffff" strokeWidth=".35" strokeLinecap="round" opacity=".85" />
          <path d={foam} fill="none" stroke="#ffffff" strokeWidth=".18" opacity=".5" transform="translate(1.4 -.55)" />
          {Array.from({ length: 9 }, (_, i) => {
            const x = 5 + i * 12 + rand() * 3;
            const color = umbrellaColors[i % umbrellaColors.length];
            return (
              <g key={i}>
                <rect x={x + 1.4} y={69} width="1.9" height=".9" rx=".15" fill={umbrellaColors[(i + 2) % umbrellaColors.length]} opacity=".9" />
                <circle cx={x} cy={69.5} r="1.05" fill={color} />
                <path d={`M${x - 1.05} 69.5H${x + 1.05}M${x} 68.45V70.55`} stroke="#ffffff" strokeWidth=".12" opacity=".75" />
              </g>
            );
          })}
        </g>
      </g>
    );
  }
  if (theme.margin === 'streamers') {
    // Curling streamers down both ends (clear of the goals).
    const colors = ['#f72585', '#ffb703', '#3a86ff', '#06d6a0', '#ffffff'];
    const curl = (x: number, y0: number, y1: number, seed: number) => {
      const rand = seeded(seed);
      let d = `M${x} ${y0}`;
      for (let y = y0; y < y1; y += 1.4) d += ` q${(rand() - .5) * 1.8} .7 0 1.4`;
      return d;
    };
    return (
      <g>
        <defs><OffPitchClip id={`off-${id}`} /></defs>
        <g fill="none" strokeWidth=".22" strokeLinecap="round" clipPath={`url(#off-${id})`}>
          {[-2.4, -1.3].flatMap((x, k) => [
            <path key={`l1${k}`} d={curl(x, -2, 26, 3 + k)} stroke={colors[k]} />,
            <path key={`l2${k}`} d={curl(x, 42, 70, 7 + k)} stroke={colors[k + 2]} />,
          ])}
          {[106.4, 107.4].flatMap((x, k) => [
            <path key={`r1${k}`} d={curl(x, -2, 26, 13 + k)} stroke={colors[k + 1]} />,
            <path key={`r2${k}`} d={curl(x, 42, 70, 17 + k)} stroke={colors[(k + 3) % 5]} />,
          ])}
        </g>
      </g>
    );
  }
  return null;
}

/** Boards along both touchlines, in the margin. Pure decoration (no text: at this size it can't be read). */
function PitchBoards({ theme }: { theme: PitchTheme }) {
  const boards = theme.boards;
  if (!boards) return null;
  const count = 8;
  const width = 103 / count;
  const height = 1.5;
  const rows = [-2.2, 68.7];
  const rand = seeded(41);
  return (
    <g style={boards.glow ? { filter: `drop-shadow(0 0 .22px ${boards.glow})` } : undefined}>
      {rows.flatMap((y, rowIndex) => Array.from({ length: count }, (_, i) => {
        const x = 1 + i * width;
        const fill = boards.palette ? boards.palette[(i + rowIndex * 3) % boards.palette.length] : boards.fill;
        const tilt = boards.painted ? (rand() - .5) * 1.4 : 0;
        const cx = x + width / 2;
        const cy = y + height / 2;
        return (
          <g key={`${rowIndex}-${i}`} transform={tilt ? `rotate(${tilt.toFixed(2)} ${cx} ${cy})` : undefined}>
            <rect x={x + .08} y={y} width={width - .16} height={height} rx={boards.painted ? .04 : .12} fill={fill} stroke={boards.edge} strokeWidth=".06" />
            <BoardMotif motif={boards.motif} ink={boards.ink} x={x + .08} y={y} w={width - .16} h={height} seed={i * 7 + rowIndex * 31} />
          </g>
        );
      }))}
    </g>
  );
}

/** One board's decoration, drawn inside its rectangle. */
function BoardMotif({ motif, ink, x, y, w, h, seed }: { motif: BoardStyle['motif']; ink: string; x: number; y: number; w: number; h: number; seed: number }) {
  const cy = y + h / 2;
  if (motif === 'stars') {
    // An LED strip of small stars, the middle one bigger, with a faint light band behind.
    const n = 5;
    return (
      <g>
        <rect x={x} y={cy - .18} width={w} height=".36" fill={ink} opacity=".12" />
        {Array.from({ length: n }, (_, i) => {
          const sx = x + (w / n) * (i + .5);
          const big = i === Math.floor(n / 2);
          return <path key={i} d={STAR} fill={ink} transform={`translate(${sx} ${cy}) scale(${big ? .5 : .32})`} opacity={big ? 1 : .8} />;
        })}
      </g>
    );
  }
  if (motif === 'deco') {
    // Art déco: a gold rule top and bottom, a row of diamonds and fans between them.
    const n = 6;
    return (
      <g fill="none" stroke={ink} strokeWidth=".06">
        <line x1={x + .2} y1={y + .25} x2={x + w - .2} y2={y + .25} />
        <line x1={x + .2} y1={y + h - .25} x2={x + w - .2} y2={y + h - .25} />
        {Array.from({ length: n }, (_, i) => {
          const dx = x + (w / n) * (i + .5);
          return i % 2
            ? <path key={i} d={`M${dx - .35} ${cy + .3} L${dx} ${cy - .3} L${dx + .35} ${cy + .3} M${dx - .18} ${cy + .3} L${dx} ${cy} L${dx + .18} ${cy + .3}`} />
            : <rect key={i} x={dx - .2} y={cy - .2} width=".4" height=".4" fill={ink} stroke="none" transform={`rotate(45 ${dx} ${cy})`} />;
        })}
      </g>
    );
  }
  if (motif === 'snowflakes') {
    const n = 4;
    return (
      <g stroke={ink} strokeWidth=".07" strokeLinecap="round">
        {Array.from({ length: n }, (_, i) => {
          const fx = x + (w / n) * (i + .5);
          const r = i % 2 ? .38 : .5;
          return (
            <g key={i} transform={`translate(${fx} ${cy})`}>
              {[0, 60, 120].map(a => <line key={a} x1={-r} y1="0" x2={r} y2="0" transform={`rotate(${a})`} />)}
              {[0, 60, 120, 180, 240, 300].map(a => <path key={`b${a}`} d={`M${r * .55} 0 l.14 -.12 M${r * .55} 0 l.14 .12`} transform={`rotate(${a})`} fill="none" />)}
            </g>
          );
        })}
      </g>
    );
  }
  if (motif === 'brush') {
    // Hand-painted wall: two loose brush strokes and a few chipped spots.
    const rand = seeded(seed + 3);
    const strokes = Array.from({ length: 2 }, (_, i) => {
      const sy = y + .45 + i * .55 + (rand() - .5) * .15;
      return <path key={i} d={`M${x + .4 + rand() * .6} ${sy} q${w * .25} ${(rand() - .5) * .3} ${w * .5} 0 t${w * .35} ${(rand() - .5) * .2}`} fill="none" stroke={ink} strokeWidth={.16 + rand() * .1} strokeLinecap="round" opacity=".55" />;
    });
    return (
      <g>
        {strokes}
        {Array.from({ length: 3 }, (_, i) => <ellipse key={`c${i}`} cx={x + rand() * w} cy={y + rand() * h} rx={.18 + rand() * .2} ry={.1 + rand() * .1} fill="#cfc4ad" opacity=".8" />)}
      </g>
    );
  }
  if (motif === 'reflection') {
    // Wet boards: a thin highlight sliding along the top edge and a soft streak below it.
    return (
      <g>
        <rect x={x + .2} y={y + .18} width={w - .4} height=".1" rx=".05" fill={ink} />
        <rect x={x + w * .55} y={y + .5} width={w * .3} height=".5" rx=".2" fill={ink} opacity=".35" />
      </g>
    );
  }
  if (motif === 'zigzag') {
    let d = `M${x + .2} ${cy + .25}`;
    const steps = 10;
    for (let i = 1; i <= steps; i++) d += ` L${x + .2 + ((w - .4) / steps) * i} ${cy + (i % 2 ? -.25 : .25)}`;
    return <path d={d} fill="none" stroke={ink} strokeWidth=".12" strokeLinejoin="round" />;
  }
  return null;
}

/** Light and particles over the grass (under the players). */
function PitchLight({ theme }: { theme: PitchTheme }) {
  if (!theme.light && !theme.particles) return null;
  return (
    <div aria-hidden="true" className={`live-pitch__light${theme.light ? ` live-pitch__light--${theme.light}` : ''}`}>
      {theme.particles === 'flashes' ? <CameraFlashes />
        : theme.particles ? <span className={`live-pitch__particles live-pitch__particles--${theme.particles}`} /> : null}
    </div>
  );
}

// Camera flashes in the stands: each one has its own spot along the top or bottom margin and its
// own rhythm, so they pop one at a time like a real crowd, never all together.
const FLASHES = (() => {
  const rand = seeded(53);
  return Array.from({ length: 16 }, (_, i) => ({
    left: 2 + rand() * 96,
    top: i % 2 ? 0.8 + rand() * 1.6 : 97.6 + rand() * 1.6,
    duration: 3.2 + rand() * 4.5,
    delay: -rand() * 8,
    size: 2 + Math.round(rand() * 1.5),
  }));
})();

function CameraFlashes() {
  return (
    <>
      {FLASHES.map((flash, i) => (
        <span
          key={i}
          className="live-pitch__flash"
          style={{
            left: `${flash.left}%`,
            top: `${flash.top}%`,
            width: flash.size,
            height: flash.size,
            animationDuration: `${flash.duration}s`,
            animationDelay: `${flash.delay}s`,
          }}
        />
      ))}
    </>
  );
}

/** The field itself (grass, lines, goals and the theme's decoration), shared by the live pitch and the preview. */
function PitchFieldSvg({ theme, netAnimLeft, netAnimRight }: {
  theme: PitchTheme;
  netAnimLeft?: RefObject<SVGAnimateElement | null>;
  netAnimRight?: RefObject<SVGAnimateElement | null>;
}) {
  return (
      <svg className="live-pitch__field" viewBox="-3 -2.5 111 73" preserveAspectRatio="none" overflow="visible" aria-hidden="true">
        <defs>
          <pattern id="live-pitch-net" width="0.6" height="0.6" patternUnits="userSpaceOnUse">
            <path d="M0 0L0.6 0.6M0.6 0L0 0.6" stroke="rgba(255,255,255,.35)" strokeWidth=".06" />
          </pattern>
        </defs>
        <rect x="-30" y="-20" width="165" height="110" fill={theme.surround} />
        <PitchGrass theme={theme} />
        <PitchEmblem theme={theme} />
        <PitchGround theme={theme} />
        <g
          fill="none"
          stroke={theme.line}
          strokeWidth={theme.lineStyle === 'rope' ? '.42' : theme.lineStyle === 'chalk' ? '.38' : '.3'}
          strokeDasharray={theme.lineStyle === 'chalk' ? '3.1 .35 1.4 .25 2.2 .4' : theme.lineStyle === 'rope' ? '.9 .12' : undefined}
          strokeLinecap={theme.lineStyle === 'chalk' ? 'round' : undefined}
          style={theme.lineGlow ? { filter: `drop-shadow(0 0 .35px ${theme.lineGlow})` } : undefined}
        >
          <rect x="0" y="0" width="105" height="68" />
          <line x1="52.5" y1="0" x2="52.5" y2="68" />
          <circle cx="52.5" cy="34" r="9.15" />
          <rect x="0" y="13.84" width="16.5" height="40.32" />
          <rect x="0" y="24.84" width="5.5" height="18.32" />
          <rect x="88.5" y="13.84" width="16.5" height="40.32" />
          <rect x="99.5" y="24.84" width="5.5" height="18.32" />
          <path d="M16.5 26.7A9.15 9.15 0 0 1 16.5 41.3" />
          <path d="M88.5 26.7A9.15 9.15 0 0 0 88.5 41.3" />
        </g>
        <g fill={theme.line}>
          <circle cx="52.5" cy="34" r=".35" /><circle cx="11" cy="34" r=".35" /><circle cx="94" cy="34" r=".35" />
        </g>
        {/* Goals: net 2 m deep, posts drawn bold so the mouth always reads. */}
        <path d={netPath('left', 34, 0)} fill="url(#live-pitch-net)" stroke={theme.net} strokeWidth=".15">
          <animate ref={netAnimLeft} attributeName="d" dur="0.8s" begin="indefinite" fill="freeze" calcMode="spline" keyTimes="0;0.22;0.55;1" keySplines=".2 .8 .3 1;.4 0 .6 1;.4 0 .6 1"
            values={netValues('left', 34)} />
        </path>
        <path d={netPath('right', 34, 0)} fill="url(#live-pitch-net)" stroke={theme.net} strokeWidth=".15">
          <animate ref={netAnimRight} attributeName="d" dur="0.8s" begin="indefinite" fill="freeze" calcMode="spline" keyTimes="0;0.22;0.55;1" keySplines=".2 .8 .3 1;.4 0 .6 1;.4 0 .6 1"
            values={netValues('right', 34)} />
        </path>
        <g stroke={theme.posts} strokeWidth=".45" strokeLinecap="round">
          <line x1="0" y1="29" x2="0" y2="39" />
          <line x1="105" y1="29" x2="105" y2="39" />
        </g>
        {/* Boards first, so snow can sit on them; everything here stays outside the lines. */}
        <PitchBoards theme={theme} />
        <PitchMargin theme={theme} />
      </svg>
  );
}

/**
 * A still picture of a pitch theme: the field, its decoration and light, with no players.
 * Shown in the shop and on event rewards so the player sees the stadium before getting it.
 */
export function PitchPreview({ theme, className }: { theme: PitchTheme; className?: string }) {
  return (
    <div className={`live-pitch live-pitch--preview ${className ?? ''}`} style={{ background: theme.surround }} role="img" aria-label={`Gramado ${theme.name}`}>
      <div className="live-pitch__camera">
        <PitchFieldSvg theme={theme} />
        <PitchLight theme={theme} />
      </div>
    </div>
  );
}
