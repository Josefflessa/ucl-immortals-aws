/**
 * The live pitch. Positions come from the PitchDirector every animation frame and
 * are written straight to the elements' transforms (no React render per frame).
 * The camera eases towards the play in the same loop, and dots and faces keep a
 * real-world scale (a face is always smaller than the goal mouth). React only
 * renders when the snapshot changes: cast, cues, cards and beats.
 */
import { memo, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Flag, Hand, HeartPulse, Repeat, Target } from 'lucide-react';
import type { Cue } from '@shared/game/pitch';
import type { Player } from '@shared/game/gameData';
import { statKey } from '@shared/game/gameEngine';
import { BALL_SLOT, drawBall, ringAt, PLAYER_SMOOTHING, portraitNudge, roleOfSlot, SHOOTOUT_CONTACT_MS, sideOfSlot, slotBase, type BallFrame } from '@shared/game/pitch';
import PlayerPortrait from '../PlayerPortrait';
import { isPitchBeatFresh,type PitchBeat, type PitchDirector } from './PitchDirector';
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
  /** Freeze the pitch while a full-screen overlay or a user pause covers it. */
  suspended?: boolean;
}

// The drawing shows a margin around the pitch so the nets, a corner taker and a
// ball going behind the goal stay in view. View box in pitch metres:
const VIEW_X = -3;
const VIEW_Y = -2.5;
const VIEW_W = 111;
const VIEW_H = 73;
const GOAL_WIDTH_M = 10; // as drawn (see GOAL_Y_MIN / GOAL_Y_MAX)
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
/** The ball's trail: its ghosts sit this far apart behind it (ms), from a history kept this long. */
const TRAIL_STEP_MS = 28;
const TRAIL_KEEP_MS = 160;
const STRIKE_SPRING = 6.5;
/** The close-up on the strike: starts this long before it and takes this long, eased. */
const PUSH_IN_LEAD_MS = 450;
const PUSH_IN_MS = 1000;
const PUSH_IN_SPRING = 8;
/** How far (in metres) the camera may look past the drawing's ends, to frame a goal with grass behind it. */
const CAMERA_SLACK_M = 10;

/** Distance from the centre to a posed portrait's edge along a screen-space direction. */
function faceSurfaceRadius(dx: number, dy: number, rx: number, ry: number, angle = 0): number {
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return Math.min(rx, ry);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const ux = (dx * cos + dy * sin) / length;
  const uy = (-dx * sin + dy * cos) / length;
  return 1 / Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2);
}

const CHIP_TEXT: Record<Cue['kind'], string> = {
  foul: 'Falta', yellow: 'Cartão amarelo', red: 'Expulso', injury: 'Lesão',
  corner: 'Escanteio', shot: 'Finalização', tactic: '',
};

function chipIcon(cue: Cue): ReactNode {
  switch (cue.kind) {
    case 'yellow':
    case 'red': return <span className="live-pitch__chip-card" style={{ background: CARD_COLOR[cue.kind] }} />;
    case 'foul': return <Hand size={14} aria-hidden="true" />;
    case 'injury': return <HeartPulse size={14} aria-hidden="true" />;
    case 'corner': return <Flag size={14} aria-hidden="true" />;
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
  useLayoutEffect(() => {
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

function LivePitch({ director, players, colors, teamNames, finalCard, className, theme = DEFAULT_PITCH_THEME, suspended = false }: LivePitchProps) {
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
  const nameSizes = useRef(new Map<number, { width: number; height: number }>());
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
  const litRef = useRef(-1);


  // Beats: cut (fade), strike contact, net ripple, save and post flashes.
  const [effects, setEffects] = useState({ cutId: 0, strike: false, tackle: null as PitchBeat | null, lunge: null as PitchBeat | null, pose: null as PitchBeat | null, card: null as PitchBeat | null, whistle: null as PitchBeat | null, contact: null as PitchBeat | null, tug: null as PitchBeat | null, injury: null as PitchBeat | null });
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
  // The injured player's stamp (his name, while the others gather round him).
  // From the moment of the injury, the hurt player wears the cross (and the amber ring) until the scene is over.
  const [hurtShown, setHurtShown] = useState(false);
  useEffect(() => {
    if (!snap.injury) setHurtShown(false);
    else if (effects.contact) setHurtShown(true);
  }, [snap.injury, effects.contact]);
  const [injuryStamp, setInjuryStamp] = useState<{ id: number; slot: number; label: string } | null>(null);
  useEffect(() => {
    const b = effects.injury;
    if (!b) return;
    setInjuryStamp({ id: b.id, slot: b.slot ?? -1, label: b.label ?? 'LESIONADO' });
    const timer = setTimeout(() => setInjuryStamp(null), b.ms ?? 1500);
    return () => clearTimeout(timer);
  }, [effects.injury]);
  useEffect(() => {
    if (snap.referee || snap.injury) return;
    setContactPop(null);
    setRefCard(null);
    setInjuryStamp(null);
  }, [snap.referee, snap.injury]);
  // Counts the plays started, so the frame loop can set everybody's heading when a new one begins.
  const sceneRef = useRef(0);
  const lastBeat = useRef(0);
  // The save pulse and the net are started straight from the frame loop, on the very frame
  // the beat is reached (no React round trip, which would show them a few frames late).
  const flashRef = useRef<HTMLDivElement>(null);
  const kickRef = useRef<HTMLDivElement>(null);
  const skidRef = useRef<HTMLDivElement>(null);
  const ghostRefs = useRef<(HTMLDivElement | null)[]>([]);
  const instantBeat = useRef(0);
  const netAnimLeft = useRef<SVGAnimateElement>(null);
  const netAnimRight = useRef<SVGAnimateElement>(null);
  useLayoutEffect(() => {
    sceneRef.current++;
    setEffects({ cutId: 0, strike: false, tackle: null, lunge: null, pose: null, card: null, whistle: null, contact: null, tug: null, injury: null });
    setDownSlot(-1);
    setLungeSlot(-1);
    setPose(null);
    setRefCard(null);
    setInjuryStamp(null);
    setHurtShown(false);
    setCardFlash(null);
    setTug(null);
    setContactPop(null);
    contactAnchor.current = null;
    faceOffsets.current.clear();
    Object.assign(camera.current, { x: 52.5, y: 34, zoom: 1, vx: 0, vy: 0, vz: 0, still: 0, promoted: false });
    if (cameraRef.current) {
      cameraRef.current.style.transform = 'translate(0%, 0%) scale(1)';
      cameraRef.current.style.willChange = 'auto';
    }
    for (const dot of dotRefs.current) {
      dot?.classList.remove('live-pitch__dot--ball');
      if (dot) dot.style.opacity = '0';
    }
    faceRefs.current.forEach(face => face.classList.remove('live-pitch__face--ball', 'live-pitch__face--aside'));
    kickRef.current?.classList.remove('live-pitch__burst--on');
    flashRef.current?.classList.remove('live-pitch__burst--on');
    if (skidRef.current) {
      skidRef.current.classList.remove('live-pitch__skid--lunge');
      skidRef.current.style.opacity = '0';
    }
    ghostRefs.current.forEach(ghost => { if (ghost) ghost.style.opacity = '0'; });
    if (ballRef.current) ballRef.current.style.opacity = '0';
    if (shadowRef.current) shadowRef.current.style.opacity = '0';
    if (refElRef.current) refElRef.current.style.opacity = '0';
    if (tugElRef.current) tugElRef.current.style.opacity = '0';
  }, [snap.cast]);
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
        else if (b.kind === 'injury') next.injury = b;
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

  // Name tags affect portrait spacing, but their dimensions only change when the cast or
  // responsive typography changes. Measure on those changes, not inside the frame loop.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const slot = Number((entry.target as HTMLSpanElement).dataset.pitchSlot);
        if (Number.isInteger(slot)) {
          nameSizes.current.set(slot, { width: entry.contentRect.width + 8, height: entry.contentRect.height + 4 });
        }
      }
    });
    nameRefs.current.forEach((tag, slot) => {
      nameSizes.current.set(slot, { width: tag.offsetWidth, height: tag.offsetHeight + 2 });
      observer.observe(tag);
    });
    nameSizes.current.forEach((_, slot) => { if (!nameRefs.current.has(slot)) nameSizes.current.delete(slot); });
    return () => observer.disconnect();
  }, [snap.cast]);

  useEffect(() => {
    if (suspended) {
      camera.current.promoted = false;
      // A goal resets the director to the radio view before the splash appears. Center that
      // already-hidden background now so it is ready when the overlay leaves.
      if (radioRef.current) {
        Object.assign(camera.current, { x: 52.5, y: 34, zoom: 1, vx: 0, vy: 0, vz: 0, still: 0, promoted: false });
        if (cameraRef.current) cameraRef.current.style.transform = 'translate(0%, 0%) scale(1)';
      }
      if (cameraRef.current) cameraRef.current.style.willChange = 'auto';
      return;
    }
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
    // Where the drawn ball has been on screen since it was last played, newest first.
    const trailHistory: { t: number; x: number; y: number }[] = [];
    let trailTouch = -1;
    const refBuf = new Float32Array(3);
    const camBuf = new Float32Array(3);
    const drawn = new Float32Array((BALL_SLOT + 1) * 3);
    const tap = new Float32Array((BALL_SLOT + 1) * 3);
    // Where the ball is drawn relative to its true spot (see ballPath.ts).
    const ballAdj = { x: 0, y: 0 };
    // A new play: no speed is carried over from where everybody was before.
    let seenScene = sceneRef.current;
    // Contact pulses stay at the recorded point, even if the next frame arrives late.
    const bursts: { el: HTMLDivElement | null; px: number; py: number; lift: number; armed: boolean }[] = [
      { el: null, px: 0, py: 0, lift: 0, armed: false },
      { el: null, px: 0, py: 0, lift: 0, armed: false },
    ];
    let pendingKick: PitchBeat | null = null;
    let pendingFlash: PitchBeat | null = null;
    let strikeShooter = -1;
    // A sliding tackle's mark on the grass (or a lunge's short streak): from where he set
    // off, following him while he moves, then fading where he stopped.
    const skid = { on: false, slot: -1, fx: 0, fy: 0, ex: 0, ey: 0, at: 0, moveMs: 0, fadeMs: 0, lunge: false };
    // The white outline: whoever has the ball at his feet, or (for a moment) whoever just
    // touched it — a header, a volley, a strike.
    let lit = litRef.current;
    // During the shot's flight the portraits not in it step back a little (the striker and the
    // keeper stay as they are), so the ball has room and a near miss never reads as a touch.
    const aside = new Set<number>();
    // The ball's smoothed velocity (pitch metres per second): its trail.
    const ballVel = { x: 0, y: 0 };
    const downW = new Float32Array(BALL_SLOT);
    const lungeW = new Float32Array(BALL_SLOT);
    const flipW = new Float32Array(BALL_SLOT);
    const diveW = new Float32Array(BALL_SLOT);
    const fallW = new Float32Array(BALL_SLOT);
    const faceScaleX = new Float32Array(BALL_SLOT);
    const faceScaleY = new Float32Array(BALL_SLOT);
    const faceAngle = new Float32Array(BALL_SLOT);
    const faceShiftY = new Float32Array(BALL_SLOT);
    // How far each portrait is drawn off its spot so it walks round a ball waiting on its spot.
    const nudgeX = new Float32Array(BALL_SLOT);
    const nudgeY = new Float32Array(BALL_SLOT);
    // From the strike until the ball arrives nobody has it at his feet (it is in flight).
    let shotInFlight = false;
    let ballSpeed = 0;
    const reduced = prefersReducedMotion();
    // Beats from before this mount are history, not something to play now.
    instantBeat.current = director.getSnapshot().beats.reduce((max, beat) => Math.max(max, beat.id), 0);
    const tick = (time: number) => {
      if (watchdog) { clearTimeout(watchdog); watchdog = null; }
      const dt = Math.min(0.1, Math.max(0.001, (time - lastTime) / 1000));
      lastTime = time;
      // The true positions (they fire the beats), then the players as drawn: a weighted
      // average over ±150 ms, centred so there is no lag (PLAYER_SMOOTHING, which the ball's plan
      // uses too). Turns become arcs and starts and stops ease in and out. The ball is placed
      // by its plan below.
      const truePos = director.sample();
      const playTime = director.playTime();
      const pos = drawn;
      pos.set(truePos);
      if (!reduced && !radioRef.current) {
        for (let i = 0; i < BALL_SLOT * 3; i++) pos[i] = 0;
        for (const [offset, weight] of PLAYER_SMOOTHING) {
          director.sampleAt(offset, tap);
          for (let i = 0; i < BALL_SLOT * 3; i++) pos[i] += tap[i] * weight;
        }
      }
      // A new play begins: no speed is carried over from where everybody was before (the jump to
      // their places is not a run).
      if (seenScene !== sceneRef.current) {
        seenScene = sceneRef.current;
        primed = false;
        shotInFlight = false;
        strikeShooter = -1;
        trailHistory.length = 0;
        trailTouch = -1;
        ballAdj.x = 0;
        ballAdj.y = 0;
        lastBall = { x: pos[BALL_SLOT * 3], y: pos[BALL_SLOT * 3 + 1] };
        ballVel.x = 0;
        ballVel.y = 0;
        ballSpeed = 0;
        pendingKick = null;
        pendingFlash = null;
        skid.on = false;
        aside.clear();
        downW.fill(0);
        lungeW.fill(0);
        flipW.fill(0);
        diveW.fill(0);
        fallW.fill(0);
        lit = -1;
        litRef.current = -1;
      }
      // Beats reached on this frame: pulse and net now, in the same frame as the ball.
      let camKick = false;
      for (const b of director.getSnapshot().beats) {
        if (b.id <= instantBeat.current) continue;
        instantBeat.current = b.id;
        if (b.kind === 'contact') camKick = true;
        // Contact pulses use their recorded position; stale pulses are dropped below.
        if (b.kind === 'strike') {
          if (isPitchBeatFresh(b, playTime)) pendingKick = b;
          shotInFlight = true;
          strikeShooter = b.slot ?? -1;
        }
        else if (b.kind === 'normal' || b.kind === 'cut') { shotInFlight = false; strikeShooter = -1; }
        else if (b.kind === 'save') {
          // The first flight is over; a rebound is loose until another player controls it.
          shotInFlight = false;
          strikeShooter = -1;
          if (isPitchBeatFresh(b, playTime)) pendingFlash = b;
        }
        else if ((b.kind === 'post' || b.kind === 'block') && isPitchBeatFresh(b, playTime)) pendingFlash = b;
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

      // Real-world scale: a dot ~1.9 m and a face under half the goal mouth, never unreadable.
      const pxPerM = sx * z;
      // Whole-pixel sizes avoid relayout of every marker on each tiny camera zoom change.
      const dotPx = Math.round(Math.min(22, Math.max(10, 2 * pxPerM)));
      // A face is about a third of the goal mouth on screen: the goal always dwarfs the keeper.
      const facePx = Math.round(Math.min(66, Math.max(26, GOAL_WIDTH_M * pxPerM * 0.42)));
      const ballPx = Math.round(Math.min(20, Math.max(10, 1.7 * pxPerM)));
      if (layerRef.current) {
        if (layerRef.current.style.getPropertyValue('--dot') !== `${dotPx}px`) layerRef.current.style.setProperty('--dot', `${dotPx}px`);
        if (layerRef.current.style.getPropertyValue('--face') !== `${facePx}px`) layerRef.current.style.setProperty('--face', `${facePx}px`);
        if (layerRef.current.style.getPropertyValue('--ball') !== `${ballPx}px`) layerRef.current.style.setProperty('--ball', `${ballPx}px`);
      }
      const strength = String(0.72 + director.pressure * 0.28);
      if (zoneRef.current && zoneRef.current.style.getPropertyValue('--strength') !== strength) zoneRef.current.style.setProperty('--strength', strength);

      // Callouts: relax the portraits apart (in screen pixels), smoothly, never jumping.
      const faceL = facePx;
      const cast = castSlotsRef.current;
      const gap = 3;
      const anchors = cast.map(s => {
        // The portrait and its tag (below it for the left side, above for the right).
        const tag = nameSizes.current.get(s);
        const tagW = tag?.width ?? 0;
        const tagH = tag?.height ?? 2;
        const below = sideOfSlot(s) === 'left' ? 1 : -1;
        return { s, x: X(pos[s * 3]), y: Y(pos[s * 3 + 1]), hw: Math.max(faceL, tagW) / 2 + gap, hh: (faceL + tagH) / 2 + gap, cy: (below * tagH) / 2 };
      });
      const goal = anchors.map(a => {
        const o = faceOffsets.current.get(a.s) ?? { x: 0, y: 0 };
        return { x: o.x * 0.96, y: o.y * 0.96 }; // drift home slowly when there is room
      });
      for (let iteration = 0; iteration < 12; iteration++) {
        let overlapping = false;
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
            overlapping = true;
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
        if (!overlapping) break;
      }
      const follow = 1 - Math.pow(1 - 0.45, dt * 60);
      anchors.forEach((a, i) => {
        const prevOff = faceOffsets.current.get(a.s) ?? { x: 0, y: 0 };
        const next = { x: prevOff.x + (goal[i].x - prevOff.x) * follow, y: prevOff.y + (goal[i].y - prevOff.y) * follow };
        faceOffsets.current.set(a.s, next);
      });
      for (const s of Array.from(faceOffsets.current.keys())) if (!cast.includes(s)) faceOffsets.current.delete(s);

      // The drawn ball's plan for this play, and what it needs from the drawing (screen px).
      const plan = radioRef.current ? null : director.getBallPlan();
      const ballRadiusPx = ballPx * (1 + pos[BALL_SLOT * 3 + 2] * 0.12) / 2;
      const clearance = Math.max(2, pxPerM * 0.12);
      const ballFrame: BallFrame = {
        kx: sx * z,
        ky: sy * z,
        center: slot => {
          const o = faceOffsets.current.get(slot);
          return {
            x: X(pos[slot * 3]) + (o?.x ?? 0) + nudgeX[slot],
            y: Y(pos[slot * 3 + 1]) + (o?.y ?? 0) - pos[slot * 3 + 2] * sy * z * 0.5 + faceShiftY[slot] + nudgeY[slot],
          };
        },
        reach: (slot, dx, dy) => {
          const size = faceRefs.current.has(slot) ? facePx : dotPx;
          return faceSurfaceRadius(dx, dy, size * faceScaleX[slot] / 2, size * faceScaleY[slot] / 2, faceAngle[slot]) + ballRadiusPx + clearance;
        },
        offset: slot => {
          const o = faceOffsets.current.get(slot);
          return { x: (o?.x ?? 0) + nudgeX[slot], y: (o?.y ?? 0) + faceShiftY[slot] + nudgeY[slot] };
        },
        project: point => ({ x: X(point.x), y: Y(point.y) }),
        lift: height => height * sy * z * 0.5,
      };

      // In radio view every player marker is hidden; only the ball and zone move.
      for (let s = 0; s < (radioRef.current ? 0 : 22); s++) {
        const x = pos[s * 3];
        const y = pos[s * 3 + 1];
        const height = pos[s * 3 + 2];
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
        // A taker walking about a ball on its spot is drawn round it, never over it.
        const own = faceOffsets.current.get(s);
        const nudge = plan && playTime >= 0
          ? portraitNudge(plan, s, playTime, ballFrame, { x: X(x) + (own?.x ?? 0), y: Y(y) + (own?.y ?? 0) - height * sy * z * 0.5 + shiftY })
          : null;
        nudgeX[s] = nudge?.x ?? 0;
        nudgeY[s] = nudge?.y ?? 0;
        const dot = dotRefs.current[s];
        if (dot) {
          dot.style.removeProperty('opacity');
          dot.style.transform = `translate3d(${X(x) + nudgeX[s]}px,${Y(y) + nudgeY[s]}px,0)${pose}`;
        }
        const face = faceRefs.current.get(s);
        if (face) {
          // Only the portrait leans into a dive; the name tag stays level.
          const o = faceOffsets.current.get(s) ?? { x: 0, y: 0 };
          // Lift the portrait away from its ground shadow when the player jumps.
          const lift = height * sy * z * 0.5;
          face.style.transform = `translate3d(${X(x) + o.x + nudgeX[s]}px,${Y(y) + o.y - lift + nudgeY[s]}px,0)`;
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
      primed = true;

      const ballFollow = 1 - Math.pow(1 - 0.3, dt * 60);
      const bvx = primed ? (pos[BALL_SLOT * 3] - lastBall.x) / dt : 0;
      const bvy = primed ? (pos[BALL_SLOT * 3 + 1] - lastBall.y) / dt : 0;
      ballVel.x += (Math.max(-60, Math.min(60, bvx)) - ballVel.x) * ballFollow;
      ballVel.y += (Math.max(-60, Math.min(60, bvy)) - ballVel.y) * ballFollow;
      ballSpeed = Math.hypot(ballVel.x, ballVel.y);
      // Who touched the ball last and who touches it next, from the play's own record.
      let lastTouch: { t: number; slot: number } | null = null;
      if (playTime >= 0 && !radioRef.current) {
        for (const touch of touchesRef.current) {
          if (touch.t > playTime) break;
          lastTouch = touch;
        }
      }
      // The drawn ball: at someone's feet on the edge of his portrait, or on its way from one
      // portrait's edge to the next (ballPath.ts). One place for each moment of the play, so it
      // never jumps or lags behind.
      const trueBallY = Y(pos[BALL_SLOT * 3 + 1]) - pos[BALL_SLOT * 3 + 2] * sy * z * 0.5;
      const drawnBall = plan && playTime >= 0 ? drawBall(plan, playTime, ballFrame, X(pos[BALL_SLOT * 3]), trueBallY) : null;
      const holder = drawnBall?.holder ?? -1;
      const carrier = plan && playTime >= 0 && !radioRef.current ? ringAt(plan, touchesRef.current, playTime) : -1;
      ballAdj.x = drawnBall?.dx ?? 0;
      ballAdj.y = drawnBall?.dy ?? 0;
      // Shared touch times own the ring: no proximity, future touches or local shot state.
      const glow = carrier;
      const shooter = shotInFlight ? strikeShooter >= 0 ? strikeShooter : lastTouch?.slot ?? -1 : -1;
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
        litRef.current = glow;
      }
      // Portrait nodes can be mounted again for a new cast while the same slot stays lit.
      // Reapply to the current node so the ring cannot disappear during a carried ball.
      if (glow >= 0) {
        dotRefs.current[glow]?.classList.add('live-pitch__dot--ball');
        faceRefs.current.get(glow)?.classList.add('live-pitch__face--ball');
      }
      const bx = X(pos[BALL_SLOT * 3]) + ballAdj.x;
      const by = Y(pos[BALL_SLOT * 3 + 1]) + ballAdj.y;
      const bz = pos[BALL_SLOT * 3 + 2];
      // Bursts: armed on their beat at the ball as drawn, then kept on that spot of the pitch.
      const burstSize = `${pxPerM * 5.4}px`;
      if (layerRef.current && layerRef.current.style.getPropertyValue('--burst') !== burstSize) layerRef.current.style.setProperty('--burst', burstSize);
      bursts[0].el = kickRef.current;
      bursts[1].el = flashRef.current;
      [pendingKick, pendingFlash].forEach((pending, i) => {
        const burst = bursts[i];
        if (pending && burst.el) {
          director.sampleAt(playTime - pending.t, tap);
          Object.assign(burst, { px: pending.x, py: pending.y, lift: tap[BALL_SLOT * 3 + 2], armed: true });
          burst.el.classList.remove('live-pitch__burst--on');
          void burst.el.offsetWidth; // restart the animation
          burst.el.classList.add('live-pitch__burst--on');
        }
        if (burst.armed && burst.el) {
          burst.el.style.transform = `translate3d(${X(burst.px)}px,${Y(burst.py) - burst.lift * sy * z * 0.5}px,0)`;
        }
      });
      pendingKick = null;
      pendingFlash = null;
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
      // A ball played (struck or passed) leaves a short trail; a carried one never does.
      const trail = radioRef.current || holder >= 0 ? 0 : Math.max(0, Math.min(1, (ballSpeed - 6) / 8));
      // The ghosts sit on the ball's own path on screen, a fixed time behind it (whatever the frame
      // rate), and only since it was last played: a new touch, or a ball at someone's feet, starts
      // the trail afresh, so it never points back the way the ball came before the touch.
      const touchIndex = lastTouch ? touchesRef.current.indexOf(lastTouch) : -1;
      if (holder >= 0 || touchIndex !== trailTouch) trailHistory.length = 0;
      trailTouch = touchIndex;
      trailHistory.unshift({ t: time, x: bx, y: by - bz * sy * z * 0.5 });
      while (trailHistory.length > 2 && time - trailHistory[trailHistory.length - 2].t > TRAIL_KEEP_MS) trailHistory.pop();
      const trailAt = (back: number) => {
        const want = time - back;
        for (let i = 1; i < trailHistory.length; i++) {
          const a = trailHistory[i - 1], b = trailHistory[i];
          if (b.t <= want) {
            const u = a.t > b.t ? (want - b.t) / (a.t - b.t) : 0;
            return { x: b.x + (a.x - b.x) * u, y: b.y + (a.y - b.y) * u };
          }
        }
        return null; // not that far back since it was played
      };
      ghostRefs.current.forEach((ghost, i) => {
        if (!ghost) return;
        const p = trailAt((i + 1) * TRAIL_STEP_MS);
        ghost.style.opacity = p ? String(trail * (0.42 - i * 0.12)) : '0';
        if (p) ghost.style.transform = `translate3d(${p.x}px,${p.y}px,0) scale(${0.85 - i * 0.15})`;
      });
      if (ballRef.current) {
        ballRef.current.style.removeProperty('opacity');
        ballRef.current.style.transform = `translate3d(${bx}px,${by - bz * sy * z * 0.5}px,0) scale(${1 + bz * 0.12})`;
      }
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
      if (suspended && cameraRef.current) cameraRef.current.style.willChange = 'auto';
    };
  }, [director, suspended, radio]);

  const playerAtSlot = (slot: number) => {
    const side = sideOfSlot(slot);
    const squad = director.sides[side];
    const playerId = squad.playerIds[slot - slotBase(side)];
    return playerId ? players.get(statKey(squad.teamId, playerId)) : undefined;
  };
  const castSlots = new Set(snap.cast.map(c => c.slot));
  strikeRef.current = effects.strike ? snap.strikeFocus : null;

  return (
    <div ref={frameRef} className={`live-pitch${radio ? ' live-pitch--radio' : ''}${suspended ? ' live-pitch--suspended' : ''} ${className ?? ''}`} style={{ background: theme.surround }} role="img" aria-label="Campo ao vivo da partida">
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
              className={`live-pitch__face${snap.referee && role === 'defender' ? ' live-pitch__face--culprit' : ''}${snap.referee && role === 'finisher' ? ' live-pitch__face--victim' : ''}${snap.injury && hurtShown && role === 'finisher' ? ' live-pitch__face--hurt' : ''}${sideOfSlot(slot) === 'right' ? ' live-pitch__face--label-top' : ''}${downSlot === slot ? ' live-pitch__face--down' : ''}${lungeSlot === slot ? ' live-pitch__face--lunge' : ''}`}
              style={{ ['--ring' as string]: colors[sideOfSlot(slot)] }}
            >
              <div className="live-pitch__face-img">
                {player && <PlayerPortrait playerId={player.id} photoUrl={player.photoUrl} lowRes={false} alt="" />}
              </div>
              {player && (
                <span data-pitch-slot={slot} ref={el => { if (el) nameRefs.current.set(slot, el); else { nameRefs.current.delete(slot); nameSizes.current.delete(slot); } }} className="live-pitch__name">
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
      {injuryStamp && (() => {
        const hurt = playerAtSlot(injuryStamp.slot);
        return (
          <div key={`stamp-${injuryStamp.id}`} className="live-pitch__stamp live-pitch__stamp--injury" role="status">
            <span className="live-pitch__stamp-cross" />
            {hurt && <span className="live-pitch__stamp-face"><PlayerPortrait playerId={hurt.id} photoUrl={hurt.photoUrl} lowRes={false} alt="" /></span>}
            <span className="live-pitch__stamp-text">
              <b>{injuryStamp.label}</b>
              {hurt && <i>{hurt.shortName}</i>}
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

export default memo(LivePitch);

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
  if (theme.pattern === 'lozenge') {
    // A stone hall floor: lozenges in two tones with a hair-thin gold seam, big enough not to fight the play.
    return (
      <g>
        <defs>
          <pattern id={`mow-${id}`} width="7" height="6.8" patternUnits="userSpaceOnUse">
            <rect width="7" height="6.8" fill={b} />
            <path d="M3.5 .3L6.7 3.4L3.5 6.5L.3 3.4Z" fill={a} stroke="rgba(217,180,106,.16)" strokeWidth=".06" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="105" height="68" fill={`url(#mow-${id})`} />
      </g>
    );
  }
  if (theme.pattern === 'slabs') {
    // A marble plaza: big flagstones in two tones laid in bonded rows, with a hair-thin cream seam. Rows of 6.8 m, slabs of 10.5 m.
    // Each slab gets a deterministic tint (three tones) and one or two faint veins, so the floor reads as stone and never repeats.
    const rand = seeded(97);
    const tints = [a, b, `color-mix(in srgb, ${a} 88%, #587265)`];
    const slabs = Array.from({ length: 10 }, (_, row) => Array.from({ length: 11 }, (_, col) => ({ row, col, tint: tints[Math.floor(rand() * 3)], vein: rand(), tilt: rand() }))).flat();
    return (
      <g>
        {slabs.map(({ row, col, tint, vein, tilt }) => {
          const x = col * 10.5 - (row % 2 ? 5.25 : 0);
          const y = row * 6.8;
          return (
            <g key={`${row}-${col}`}>
              <rect x={x} y={y} width="10.5" height="6.8" fill={tint} stroke="rgba(232,214,160,.2)" strokeWidth=".08" />
              <path d={`M${x + 1 + vein * 3} ${y + .2}Q${x + 3 + tilt * 3} ${y + 2.6} ${x + 2 + tilt * 5} ${y + 5}T${x + 4 + vein * 4} ${y + 6.6}`} fill="none" stroke="rgba(236,226,196,.055)" strokeWidth=".09" />
              {vein > .5 && <path d={`M${x + 6 + tilt * 3} ${y + .3}Q${x + 7.5} ${y + 3} ${x + 6.3 + vein * 2} ${y + 6.5}`} fill="none" stroke="rgba(236,226,196,.07)" strokeWidth=".07" />}
            </g>
          );
        })}
      </g>
    );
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
const BAT = 'M0,-.15 L-.12,-.4 L-.2,-.15 Q-.55,-.55 -1,-.3 Q-.8,-.05 -.85,.25 Q-.65,.05 -.45,.2 Q-.3,0 -.15,.3 L0,.4 L.15,.3 Q.3,0 .45,.2 Q.65,.05 .85,.25 Q.8,-.05 1,-.3 Q.55,-.55 .2,-.15 L.12,-.4Z';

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
  if (theme.emblem === 'meander') {
    // A ring of Greek-key hooks around the centre circle, with a fine dotted ring inside it.
    return (
      <g fill="none" stroke={color} strokeWidth=".1" strokeLinecap="square" strokeLinejoin="miter">
        <circle cx="52.5" cy="34" r="6.5" strokeWidth=".05" strokeDasharray=".12 .28" />
        <circle cx="52.5" cy="34" r="8.1" strokeWidth=".05" />
        {Array.from({ length: 28 }, (_, i) => (
          <path key={i} d="M-.42 .3V-.32H.28V.06H-.06V-.12" transform={`translate(52.5 34) rotate(${(i / 28) * 360}) translate(0 -7.3) scale(.9)`} />
        ))}
      </g>
    );
  }
  if (theme.emblem === 'valknut') {
    // The valknut, three interlocked triangles, inside a thin ring around the centre circle.
    const tri = (k: number) => {
      const turn = (k * 2 * Math.PI) / 3;
      const cx = 52.5 + Math.cos(turn - Math.PI / 2) * 1.55;
      const cy = 34 + Math.sin(turn - Math.PI / 2) * 1.55;
      return Array.from({ length: 3 }, (_, i) => {
        const angle = turn - Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI / 6;
        return `${(cx + Math.cos(angle) * 4.6).toFixed(2)} ${(cy + Math.sin(angle) * 4.6).toFixed(2)}`;
      });
    };
    return (
      <g fill="none" stroke={color} strokeWidth=".16" strokeLinejoin="miter">
        <circle cx="52.5" cy="34" r="8.1" strokeWidth=".1" />
        <circle cx="52.5" cy="34" r="9.1" strokeWidth=".07" strokeDasharray=".5 .4" />
        {Array.from({ length: 12 }, (_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          return <path key={i} strokeWidth=".1" d={`M${(52.5 + Math.cos(angle) * 6.9).toFixed(2)} ${(34 + Math.sin(angle) * 6.9).toFixed(2)}L${(52.5 + Math.cos(angle) * 7.6).toFixed(2)} ${(34 + Math.sin(angle) * 7.6).toFixed(2)}`} />;
        })}
        {[0, 1, 2].map(k => { const [a, b, c] = tri(k); return <path key={k} d={`M${a}L${b}L${c}Z`} />; })}
      </g>
    );
  }
  if (theme.emblem === 'web') {
    // A spider web spun across the centre circle, a small spider on it and a web in every corner.
    const spokes = 12;
    const at = (r: number, k: number) => {
      const angle = (k / spokes) * Math.PI * 2 + .13;
      return [52.5 + Math.cos(angle) * r, 34 + Math.sin(angle) * r] as const;
    };
    let rings = '';
    for (let r = 1.3; r < 8.8; r += 1.05) {
      for (let k = 0; k < spokes; k++) {
        const [x0, y0] = at(r, k);
        const [x1, y1] = at(r, k + 1);
        const [cx, cy] = at(r * .86, k + .5); // each thread sags toward the centre
        rings += `M${x0.toFixed(2)} ${y0.toFixed(2)}Q${cx.toFixed(2)} ${cy.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
      }
    }
    const spokePaths = Array.from({ length: spokes }, (_, k) => { const [x, y] = at(8.9, k); return `M52.5 34L${x.toFixed(2)} ${y.toFixed(2)}`; }).join('');
    // A quarter web anchored on the corner flag, drawn for the top-left corner and mirrored.
    let corner = '';
    for (let k = 0; k <= 5; k++) { const a = (k / 5) * Math.PI / 2; corner += `M0 0L${(Math.cos(a) * 7).toFixed(2)} ${(Math.sin(a) * 7).toFixed(2)}`; }
    for (let r = 1.3; r < 6.8; r += 1.25) {
      for (let k = 0; k < 5; k++) {
        const a0 = (k / 5) * Math.PI / 2;
        const a1 = ((k + 1) / 5) * Math.PI / 2;
        const am = (a0 + a1) / 2;
        corner += `M${(Math.cos(a0) * r).toFixed(2)} ${(Math.sin(a0) * r).toFixed(2)}Q${(Math.cos(am) * r * .84).toFixed(2)} ${(Math.sin(am) * r * .84).toFixed(2)} ${(Math.cos(a1) * r).toFixed(2)} ${(Math.sin(a1) * r).toFixed(2)}`;
      }
    }
    const [sx, sy] = at(6.25, 8.5);
    return (
      <g stroke={color} fill="none" strokeLinecap="round">
        <path d={spokePaths} strokeWidth=".12" />
        <path d={rings} strokeWidth=".09" />
        {['', 'translate(105 0) scale(-1 1)', 'translate(0 68) scale(1 -1)', 'translate(105 68) scale(-1 -1)'].map(t => (
          <path key={t} d={corner} strokeWidth=".1" transform={t || undefined} />
        ))}
        <g transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`} strokeWidth=".07">
          <path d="M0 -1.6V-.4" strokeWidth=".03" />
          {[-1, 1].map(side => <path key={side} d={`M0 0l${side * .55} -.35l${side * .2} -.3M0 .05l${side * .6} -.05l${side * .22} -.2M0 .1l${side * .55} .25l${side * .15} .3M0 .15l${side * .4} .45l${side * .05} .3`} />)}
          <ellipse cx="0" cy="-.15" rx=".2" ry=".22" fill={color} stroke="none" />
          <ellipse cx="0" cy=".3" rx=".3" ry=".36" fill={color} stroke="none" />
        </g>
      </g>
    );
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
  if (theme.ground === 'inlay') {
    // Gold inlay in the floor: a knot of three arcs in every corner and a runner border along both ends.
    const corners: Array<[number, number, number, number]> = [[0, 0, 1, 1], [105, 0, -1, 1], [0, 68, 1, -1], [105, 68, -1, -1]];
    return (
      <g fill="none" stroke="rgba(217,180,106,.3)" strokeLinecap="round">
        {corners.map(([cx, cy, sx, sy], i) => (
          <g key={i} strokeWidth=".12">
            {[2.2, 3.2, 4.2].map(r => <path key={r} d={`M${cx + sx * r} ${cy}A${r} ${r} 0 0 ${sx * sy > 0 ? 1 : 0} ${cx} ${cy + sy * r}`} />)}
            <path d={`M${cx + sx * 1.55} ${cy + sy * 1.55}L${cx + sx * 4.6} ${cy + sy * 4.6}`} strokeWidth=".1" />
          </g>
        ))}
        {[3.1, 101.9].map(x => <path key={x} strokeWidth=".1" strokeDasharray="1.1 .6" d={`M${x} 13.5V54.5`} />)}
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
  if (theme.ground === 'mist') {
    // Graveyard mist lying low on the grass, thicker along the touchlines and in the corners.
    const rand = seeded(23);
    const banks = Array.from({ length: 14 }, (_, i) => ({
      x: (i % 7) * 16 + rand() * 8, y: i < 7 ? 1.5 + rand() * 4 : 62.5 + rand() * 4, rx: 6 + rand() * 6, ry: 1.6 + rand() * 1.4,
    }));
    return (
      <g>
        {/* Soft fog: a radial fade per cloud (a blur filter re-rendered the whole field every frame). */}
        <defs><radialGradient id={`mist-${id}`}><stop offset="0" stopColor="#b9c8d6" stopOpacity="1" /><stop offset="1" stopColor="#b9c8d6" stopOpacity="0" /></radialGradient></defs>
        <g fill={`url(#mist-${id})`} opacity=".09">
          {banks.map((b, i) => <ellipse key={i} cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} />)}
          {[[2, 2], [103, 2], [2, 66], [103, 66]].map(([x, y]) => <ellipse key={`c${x}-${y}`} cx={x} cy={y} rx="7" ry="5" />)}
        </g>
      </g>
    );
  }
  return null;
}

/** Bold decoration in the margin only (snow, sea and umbrellas, streamers). */
function PitchMargin({ theme, id, layer = 'static' }: { theme: PitchTheme; id: string; layer?: 'static' | 'animated' }) {
  if (layer === 'animated' && theme.margin !== 'graveyard' && theme.margin !== 'runestones') return null;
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
  if (theme.margin === 'runestones') {
    // Standing stones with gold runes behind each goal line, and a brazier in every corner.
    // The goal mouths stay clear, and the flames are the only part that moves.
    const rand = seeded(53);
    const stoneYs = [2.4, 7.4, 12.4, 17.2, 51.6, 56.6, 61.6, 66.4];
    const stones = [-1.6, 106.6].flatMap((x, side) => stoneYs.map((y, i) => ({
      x: x + (rand() - .5) * .3, y: y + (rand() - .5) * .6, tilt: (rand() - .5) * 8, height: .95 + rand() * .3, mark: (i + side) % 3,
    })));
    const braziers: Array<[number, number]> = [[-1.65, -1.45], [106.65, -1.45], [-1.65, 69.45], [106.65, 69.45]];
    const rune = (mark: number, x: number, y: number) => {
      if (mark === 0) return `M${x} ${y - .5}V${y + .45}M${x} ${y - .2}L${x + .28} ${y - .45}M${x} ${y + .05}L${x + .28} ${y - .2}`;
      if (mark === 1) return `M${x - .25} ${y - .45}L${x + .25} ${y + .45}M${x + .25} ${y - .45}L${x - .25} ${y + .45}M${x - .25} ${y}H${x + .25}`;
      return `M${x - .22} ${y + .45}V${y - .45}L${x + .26} ${y - .1}L${x - .22} ${y + .22}`;
    };
    return (
      <g>
        {layer === 'static' && <defs>
          <OffPitchClip id={`off-${id}`} />
          <radialGradient id={`ember-${id}`}><stop offset="0" stopColor="#ffb347" stopOpacity=".5" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
          <radialGradient id={`flame-${id}`}><stop offset="0" stopColor="#fff3c4" /><stop offset=".5" stopColor="#ffb347" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
        </defs>}
        <g clipPath={`url(#off-${id})`}>
          {layer === 'static' && stones.map((s, i) => (
            <g key={i} transform={`rotate(${s.tilt.toFixed(1)} ${s.x} ${s.y + .8})`}>
              <ellipse cx={s.x} cy={s.y + .95} rx=".62" ry=".28" fill="#06090d" opacity=".55" />
              <path d={`M${s.x - .46} ${s.y + .9}L${s.x - .36} ${s.y - s.height + .5}Q${s.x - .3} ${s.y - s.height} ${s.x} ${s.y - s.height - .08}Q${s.x + .3} ${s.y - s.height} ${s.x + .36} ${s.y - s.height + .5}L${s.x + .46} ${s.y + .9}Z`} fill="#3b4656" stroke="#171d26" strokeWidth=".07" />
              <path d={rune(s.mark, s.x, s.y - .15)} fill="none" stroke="#d9b46a" strokeWidth=".09" strokeLinecap="round" strokeLinejoin="round" opacity=".85" />
            </g>
          ))}
          {layer === 'static' && braziers.map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <path d={`M${x - .18} ${y + 1.1}L${x - .1} ${y + .2}H${x + .1}L${x + .18} ${y + 1.1}Z`} fill="#2b2f38" stroke="#141820" strokeWidth=".05" />
              <path d={`M${x - .62} ${y - .1}H${x + .62}L${x + .42} ${y + .32}H${x - .42}Z`} fill="#8a6a35" stroke="#3a2a10" strokeWidth=".06" />
            </g>
          ))}
          {layer === 'animated' && braziers.map(([x, y], i) => (
            <g key={`${x}-${y}`}>
              <circle className="live-pitch__flicker" style={{ animationDelay: `${-i * .6}s` }} cx={x} cy={y - .5} r="2.2" fill={`url(#ember-${id})`} />
              <ellipse className="live-pitch__flicker" style={{ animationDelay: `${-i * .6}s` }} cx={x} cy={y - .55} rx=".3" ry=".62" fill={`url(#flame-${id})`} />
            </g>
          ))}
        </g>
      </g>
    );
  }
  if (theme.margin === 'colonnade') {
    // Fluted marble columns standing behind each goal line, a slim olive tree in every corner. The goal mouths stay clear.
    const colYs = [2.6, 7.6, 12.6, 17.4, 51.4, 56.4, 61.4, 66.2];
    const cols = [-1.7, 106.7].flatMap(x => colYs.map(y => ({ x, y })));
    const trees: Array<[number, number]> = [[-1.9, -1.2], [106.9, -1.2], [-1.9, 69.2], [106.9, 69.2]];
    return (
      <g>
        <defs><OffPitchClip id={`off-${id}`} /></defs>
        <g clipPath={`url(#off-${id})`}>
          {cols.map(({ x, y }, i) => (
            <g key={i}>
              <ellipse cx={x + .12} cy={y + 1} rx=".6" ry=".24" fill="#060402" opacity=".5" />
              <rect x={x - .5} y={y + .62} width="1" height=".26" rx=".05" fill="#cdbf9d" stroke="#6f6246" strokeWidth=".04" />
              <rect x={x - .34} y={y - .72} width=".68" height="1.36" fill="#efe5cb" stroke="#8a7c5a" strokeWidth=".04" />
              <path d={`M${x - .15} ${y - .7}V${y + .62}M${x} ${y - .7}V${y + .62}M${x + .15} ${y - .7}V${y + .62}`} stroke="#b3a57f" strokeWidth=".04" />
              <rect x={x - .48} y={y - .98} width=".96" height=".28" rx=".05" fill="#d9c98b" stroke="#7a6a3a" strokeWidth=".04" />
            </g>
          ))}
          {trees.map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <ellipse cx={x + .15} cy={y + 1.5} rx="1" ry=".34" fill="#060402" opacity=".45" />
              <path d={`M${x - .1} ${y + 1.4}L${x - .05} ${y + .1}H${x + .1}L${x + .15} ${y + 1.4}Z`} fill="#4a3822" stroke="#1f160a" strokeWidth=".04" />
              <ellipse cx={x} cy={y - .15} rx="1.05" ry=".85" fill="#5d7258" stroke="#2c3a2b" strokeWidth=".05" />
              <ellipse cx={x - .35} cy={y - .4} rx=".55" ry=".4" fill="#7b9275" />
              <ellipse cx={x + .4} cy={y - .05} rx=".5" ry=".35" fill="#4d614a" />
            </g>
          ))}
        </g>
      </g>
    );
  }
  if (theme.margin === 'graveyard') {
    // A cemetery behind each goal line: an iron fence on the outer edge, graves of different shapes
    // (with their mound of earth, moss and a crack or two), candles, and a carved jack-o'-lantern
    // glowing in each corner. The goal mouths stay clear.
    const rand = seeded(31);
    const runs: Array<[number, number]> = [[-2.5, 21], [47, 70.5]];
    const graveYs = [2.2, 7, 11.8, 16.6, 51.2, 56, 60.8, 65.6];
    const graves = [-1.55, 106.55].flatMap((x, side) => graveYs.map((y, i) => ({
      x: x + (rand() - .5) * .35, y: y + (rand() - .5) * .8, tilt: (rand() - .5) * 14, shape: (i + side * 2) % 4, candle: rand() < .45,
    })));
    const stone = (shape: number, x: number, y: number) => {
      if (shape === 0) return `M${x - .5} ${y + .6}V${y - .15}a.5 .5 0 0 1 1 0V${y + .6}Z`; // rounded headstone
      if (shape === 1) return `M${x - .14} ${y + .65}V${y - .1}H${x - .5}V${y - .38}H${x - .14}V${y - .75}H${x + .14}V${y - .38}H${x + .5}V${y - .1}H${x + .14}V${y + .65}Z`; // cross
      if (shape === 2) return `M${x - .38} ${y + .65}L${x - .28} ${y - .4}L${x} ${y - .85}L${x + .28} ${y - .4}L${x + .38} ${y + .65}Z`; // obelisk
      return `M${x - .55} ${y + .6}V${y - .05}L${x - .3} ${y - .4}H${x + .3}L${x + .55} ${y - .05}V${y + .6}Z`; // chamfered slab
    };
    const lanterns: Array<[number, number]> = [[-1.65, -1.45], [106.65, -1.45], [-1.65, 69.45], [106.65, 69.45]];
    return (
      <g>
        {layer === 'static' && <defs>
          <OffPitchClip id={`off-${id}`} />
          <radialGradient id={`glow-${id}`}><stop offset="0" stopColor="#ffb347" stopOpacity=".55" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
          <radialGradient id={`gourd-${id}`} cx=".4" cy=".35"><stop offset="0" stopColor="#ff9a3c" /><stop offset=".75" stopColor="#e0661a" /><stop offset="1" stopColor="#9e3f0c" /></radialGradient>
          <radialGradient id={`flame-${id}`}><stop offset="0" stopColor="#fff3c4" /><stop offset=".5" stopColor="#ffb347" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
        </defs>}
        <g clipPath={`url(#off-${id})`}>
          {layer === 'static' && [-2.75, 107.75].map(fx => runs.map(([y0, y1]) => {
            // Wrought-iron fence: a rail with spear-tipped bars pointing out of the ground.
            let bars = '';
            for (let y = y0 + .3; y < y1; y += .75) bars += `M${fx} ${y.toFixed(2)}h${fx < 0 ? -.4 : .4}`;
            return (
              <g key={`${fx}-${y0}`} stroke="#3a3048" strokeLinecap="round">
                <path d={`M${fx} ${y0}V${y1}`} strokeWidth=".14" />
                <path d={bars} strokeWidth=".09" />
              </g>
            );
          }))}
          {layer === 'static' && graves.map((g, i) => (
            <g key={i}>
              <ellipse cx={g.x} cy={g.y + 1.1} rx=".62" ry=".5" fill="#3a2a22" opacity=".7" />
              <g transform={`rotate(${g.tilt.toFixed(1)} ${g.x} ${g.y + .6})`}>
                <path d={stone(g.shape, g.x, g.y)} fill="#5a546a" stroke="#2a2433" strokeWidth=".06" />
                <path d={`M${g.x - .2} ${g.y + .5}q.15 -.12 .32 -.04`} stroke="#4f7a4a" strokeWidth=".18" strokeLinecap="round" opacity=".8" />
                {g.shape !== 1 && <path d={`M${g.x + .12} ${g.y - .3}l-.1 .22l.08 .14l-.06 .2`} fill="none" stroke="#2a2433" strokeWidth=".05" />}
              </g>
              {g.candle && (
                <g>
                  <rect x={g.x + .55} y={g.y + .9} width=".16" height=".38" fill="#efe6d2" />
                </g>
              )}
            </g>
          ))}
          {layer === 'animated' && graves.filter(g => g.candle).map((g, i) => (
            <ellipse key={i} className="live-pitch__flicker" cx={g.x + .63} cy={g.y + .78} rx=".2" ry=".28" fill={`url(#flame-${id})`} />
          ))}
          {layer === 'static' && lanterns.map(([x, y], i) => (
            <g key={`${x}-${y}`}>
              <ellipse cx={x - .45} cy={y + .05} rx=".6" ry=".72" fill={`url(#gourd-${id})`} />
              <ellipse cx={x + .45} cy={y + .05} rx=".6" ry=".72" fill={`url(#gourd-${id})`} />
              <ellipse cx={x} cy={y} rx=".62" ry=".8" fill={`url(#gourd-${id})`} stroke="#9e3f0c" strokeWidth=".04" />
              <path d={`M${x - .05} ${y - .78}q-.05 -.3 .22 -.42`} stroke="#4a6a2a" strokeWidth=".16" strokeLinecap="round" fill="none" />
            </g>
          ))}
          {layer === 'animated' && lanterns.map(([x, y], i) => (
            <g key={`${x}-${y}`}>
              <circle className="live-pitch__flicker" style={{ animationDelay: `${-i * .7}s` }} cx={x} cy={y} r="2.3" fill={`url(#glow-${id})`} />
              <ellipse cx={x - .45} cy={y + .05} rx=".6" ry=".72" fill={`url(#gourd-${id})`} />
              <ellipse cx={x + .45} cy={y + .05} rx=".6" ry=".72" fill={`url(#gourd-${id})`} />
              <ellipse cx={x} cy={y} rx=".62" ry=".8" fill={`url(#gourd-${id})`} stroke="#9e3f0c" strokeWidth=".04" />
              <path d={`M${x - .05} ${y - .78}q-.05 -.3 .22 -.42`} stroke="#4a6a2a" strokeWidth=".16" strokeLinecap="round" fill="none" />
              <g className="live-pitch__flicker" style={{ animationDelay: `${-i * .7}s` }} fill="#ffe28a">
                <path d={`M${x - .55} ${y - .12}l.22 -.3l.2 .3Z M${x + .13} ${y - .12}l.22 -.3l.2 .3Z M${x - .08} ${y + .08}h.16l-.08 .14Z`} />
                <path d={`M${x - .6} ${y + .28}l.2 .14l.15 -.1l.25 .16l.25 -.16l.15 .1l.2 -.14q-.2 .42 -.6 .42q-.4 0 -.6 -.42Z`} />
              </g>
            </g>
          ))}
        </g>
      </g>
    );
  }
  return null;
}

/** Boards along both touchlines, in the margin. Pure decoration (no text: at this size it can't be read). */
function PitchBoards({ theme, layer = 'static' }: { theme: PitchTheme; layer?: 'static' | 'animated' }) {
  const boards = theme.boards;
  if (!boards) return null;
  if (layer === 'animated' && boards.motif !== 'haunted') return null;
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
            {layer === 'static' && <rect x={x + .08} y={y} width={width - .16} height={height} rx={boards.painted ? .04 : .12} fill={fill} stroke={boards.edge} strokeWidth=".06" />}
            <BoardMotif motif={boards.motif} ink={boards.ink} x={x + .08} y={y} w={width - .16} h={height} seed={i * 7 + rowIndex * 31} animated={layer === 'animated'} />
          </g>
        );
      }))}
    </g>
  );
}

/** One board's decoration, drawn inside its rectangle. */
function BoardMotif({ motif, ink, x, y, w, h, seed, animated = false }: { motif: BoardStyle['motif']; ink: string; x: number; y: number; w: number; h: number; seed: number; animated?: boolean }) {
  const cy = y + h / 2;
  if (animated && motif !== 'haunted') return null;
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
  if (motif === 'meander') {
    // A Greek-key frieze: a gold rule top and bottom and a row of key hooks between them.
    const n = 6;
    return (
      <g fill="none" stroke={ink} strokeWidth=".06" strokeLinecap="square">
        <line x1={x + .2} y1={y + .25} x2={x + w - .2} y2={y + .25} />
        <line x1={x + .2} y1={y + h - .25} x2={x + w - .2} y2={y + h - .25} />
        {Array.from({ length: n }, (_, i) => {
          const dx = x + (w / n) * (i + .5);
          return <path key={i} d={`M${dx - .34} ${cy + .24}V${cy - .24}H${dx + .24}V${cy + .06}H${dx - .06}V${cy - .06}`} />;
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
  if (motif === 'shields') {
    // A row of round shields: a ring, a boss and four spokes, like the ones hung along the hall.
    const n = 4;
    const r = Math.min(h * .42, w / n / 2.2);
    return (
      <g fill="none" stroke={ink}>
        {Array.from({ length: n }, (_, i) => {
          const sx = x + (w / n) * (i + .5);
          return (
            <g key={i}>
              <circle cx={sx} cy={cy} r={r} strokeWidth=".11" />
              <circle cx={sx} cy={cy} r={r * .62} strokeWidth=".05" opacity=".6" />
              <circle cx={sx} cy={cy} r={r * .22} fill={ink} stroke="none" />
              <path d={`M${sx - r * .62} ${cy}H${sx + r * .62}M${sx} ${cy - r * .62}V${cy + r * .62}`} strokeWidth=".06" opacity=".7" />
            </g>
          );
        })}
      </g>
    );
  }
  if (motif === 'haunted') {
    // Three night scenes in turn: a full moon crossed by bats, a dead forest with eyes in the dark,
    // and a row of carved pumpkins.
    const scene = Math.floor(seed / 7) % 3;
    if (animated && scene !== 1) return null;
    if (scene === 0) {
      const mx = x + w * .22;
      return (
        <g>
          <circle cx={mx} cy={cy} r=".95" fill="#f3e7c4" opacity=".12" />
          <circle cx={mx} cy={cy} r=".55" fill="#f3e7c4" />
          <circle cx={mx + .16} cy={cy - .12} r=".12" fill="#d8c99d" />
          <circle cx={mx - .18} cy={cy + .14} r=".08" fill="#d8c99d" />
          <path d={BAT} fill="#120a1c" transform={`translate(${mx + .2} ${cy - .05}) scale(.32)`} />
          {[.45, .62, .8].map((f, i) => <path key={i} d={BAT} fill={ink} transform={`translate(${x + w * f} ${cy + (i % 2 ? .2 : -.2)}) scale(${.42 - i * .06})`} />)}
        </g>
      );
    }
    if (scene === 1) {
      const rand = seeded(seed + 5);
      let hills = `M${x} ${y + h}`;
      for (let k = 0; k <= 6; k++) hills += ` L${x + (w / 6) * k} ${(y + h - .25 - rand() * .2).toFixed(2)}`;
      hills += ` L${x + w} ${y + h}Z`;
      const tree = (tx: number, s: number) => `M${tx} ${y + h - .3}V${y + h - 1.15 * s}M${tx} ${y + h - .7 * s}l${-.35 * s} ${-.35 * s}l-.1 -.2M${tx} ${y + h - .85 * s}l${.3 * s} ${-.3 * s}l.12 -.15M${tx} ${y + h - 1.05 * s}l${-.2 * s} -.18`;
      const eyes = [[.42, -.1], [.58, .15], [.9, -.2]].map(([f, dy], i) => (
          <g key={i} className="live-pitch__blink" style={{ animationDelay: `${-(seed + i * 3) % 7}s` }} fill={ink}>
            <ellipse cx={x + w * f - .12} cy={cy + dy} rx=".07" ry=".05" />
            <ellipse cx={x + w * f + .12} cy={cy + dy} rx=".07" ry=".05" />
          </g>
        ));
      if (animated) return <g>{eyes}</g>;
      return (
        <g>
          <path d={hills} fill="#0c0714" />
          <path d={`${tree(x + w * .2, 1)}${tree(x + w * .78, .9)}`} stroke="#0c0714" strokeWidth=".1" strokeLinecap="round" fill="none" />
        </g>
      );
    }
    return (
      <g>
        {Array.from({ length: 4 }, (_, i) => {
          const px = x + (w / 4) * (i + .5);
          const s = i % 2 ? .8 : 1;
          return (
            <g key={i} transform={`translate(${px} ${cy + .1}) scale(${s})`}>
              <ellipse cx="0" cy="0" rx=".55" ry=".45" fill="#e0661a" />
              <path d="M0 -.45V.45M-.28 -.38Q-.4 0 -.28 .38M.28 -.38Q.4 0 .28 .38" stroke="#9e3f0c" strokeWidth=".04" fill="none" />
              <path d="M-.02 -.45l.06 -.18" stroke="#4a6a2a" strokeWidth=".1" strokeLinecap="round" />
              <path d="M-.3 -.08l.1 -.14l.1 .14Z M.1 -.08l.1 -.14l.1 .14Z M-.25 .12h.5l-.25 .16Z" fill="#ffe28a" />
            </g>
          );
        })}
      </g>
    );
  }
  return null;
}

/** Light and particles over the grass (under the players). */
const PitchLight = memo(function PitchLight({ theme, animated = true }: { theme: PitchTheme; animated?: boolean }) {
  const showParticles = !!theme.particles && (animated || theme.particles !== 'flashes');
  if (!theme.light && !showParticles) return null;
  return (
    <div aria-hidden="true" className={`live-pitch__light${theme.light ? ` live-pitch__light--${theme.light}` : ''}`}>
      {animated && theme.particles === 'flashes' ? <CameraFlashes />
        : showParticles ? <span className={`live-pitch__particles live-pitch__particles--${theme.particles}${animated ? '' : ' live-pitch__particles--static'}`} /> : null}
    </div>
  );
});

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
/** Themes whose decoration blinks or flickers: that part is drawn on its own layer, so the field never repaints. */
function hasAnimatedDecor(theme: PitchTheme): boolean {
  return theme.margin === 'graveyard' || theme.margin === 'runestones' || theme.boards?.motif === 'haunted';
}

// Memoized: the field only changes with the theme. Players, ball and camera live outside it.
const PitchFieldSvg = memo(function PitchFieldSvg({ theme, netAnimLeft, netAnimRight, animatedDecor = true }: {
  theme: PitchTheme;
  netAnimLeft?: RefObject<SVGAnimateElement | null>;
  netAnimRight?: RefObject<SVGAnimateElement | null>;
  animatedDecor?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <>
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
        <PitchMargin theme={theme} id={id} />
      </svg>
      {animatedDecor && hasAnimatedDecor(theme) && (
        <svg className="live-pitch__field live-pitch__field--anim" viewBox="-3 -2.5 111 73" preserveAspectRatio="none" overflow="visible" aria-hidden="true">
          <PitchBoards theme={theme} layer="animated" />
          <PitchMargin theme={theme} id={id} layer="animated" />
        </svg>
      )}
    </>
  );
});

/**
 * A still picture of a pitch theme: the field, its decoration and light, with no players.
 * Shown in the shop and on event rewards so the player sees the stadium before getting it.
 */
export const PitchPreview = memo(function PitchPreview({ theme, className, animated = false }: { theme: PitchTheme; className?: string; animated?: boolean }) {
  return (
    <div className={`live-pitch live-pitch--preview${animated ? '' : ' live-pitch--static'} ${className ?? ''}`} style={{ background: theme.surround }} role="img" aria-label={`Gramado ${theme.name}`}>
      <div className="live-pitch__camera">
        <PitchFieldSvg theme={theme} animatedDecor={animated} />
        <PitchLight theme={theme} animated={animated} />
      </div>
    </div>
  );
});
