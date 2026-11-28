// UCL Immortals — home dashboard.
// Layout follows the hub pattern of card games (one featured action, the player's
// progress in cards, navigation fixed elsewhere): the most likely next step is the
// biggest target, everything else is one tap away and grouped by meaning.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CalendarDays, ChevronRight, CircleHelp, History, Lock, LogIn, Medal, Play, Plus, SlidersHorizontal, Users } from 'lucide-react';
import { ALL_UNIQUE_CARDS, DIFFICULTY_LEVELS, type Player } from '@shared/game/gameData';
import { currentSeason, seasonBounds } from '@shared/game/seasons';
import { MAIN_EVENTS, mainEventStatus } from '@shared/game/mainEvents';
import { useGame, type SavedSoloCampaign } from '../../contexts/GameContext';
import { useAccount, type ScoreLeaderboardPosition } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { albumProgress } from '../album/albumData';
import DailyRewardsHomeButton from '../account/DailyRewards';
import { HOME_LOCKED_FEATURES, useAccountGate, type AccountGateFeature } from '../account/AccountGate';
import HomeMobile from './HomeMobile';
import HomeDesktop, { Hotkey } from './HomeDesktop';
import Crest from '../game/Crest';
import AmuletChips from '../amulets/AmuletChips';
import DifficultyEmblem from '../game/DifficultyEmblem';
import PlayerCard from '../game/PlayerCard';
import FanFront, { FAN_CUES, FAN_DURATION, type FanSize, type FanSlot } from '../motion/FanFront';
import { useTimeline } from '../motion/useTimeline';
import { Button, ObjIcon } from '../../design-system';
import { cn } from '../../lib/utils';

/** Three Única cards fanned behind the solo call, a new trio each day (the same for everyone on a given date). */
function cardsOfTheDay(date = new Date()): Player[] {
  const day = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let seed = 0;
  for (const char of day) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const pool = [...ALL_UNIQUE_CARDS];
  const picked: Player[] = [];
  while (picked.length < 3 && pool.length > 0) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    picked.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return picked;
}

/** Interruptor do toque no leque do Início (celular): `false` volta ao leque parado de antes, sem mexer em mais nada. */
const FAN_SHUFFLE = true;

/** Três Únicas diferentes das que estão no leque. Só apresentação: não toca em conta nem em saldo. */
function nextTrio(current: Player[]): Player[] {
  const shown = new Set(current.map(card => card.id));
  const pool = ALL_UNIQUE_CARDS.filter(card => !shown.has(card.id));
  for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}

/** A cena da troca, desenhada dentro do leque (herda a escala e a posição dele) enquanto as cartas reais ficam escondidas. */
function FanShuffle({ from, to, slots, size, onDone }: { from: Player[]; to: Player[]; slots: FanSlot[]; size: FanSize; onDone: () => void }) {
  const { t } = useTimeline({ duration: FAN_DURATION, cues: FAN_CUES, frozen: null, runKey: 0 });
  useEffect(() => { if (t >= FAN_DURATION) onDone(); }, [t, onDone]);
  return <FanFront t={t} from={from} to={to} slots={slots} size={size} cardScale={1.02} scene={false} />;
}

const STADIUM_URL = '/stadiums/home-night.webp';

/** The night stadium behind a card, darkened toward where the text sits. */
function StadiumBackdrop({ position, shade }: { position: string; shade: string }) {
  return (
    <>
      <img src={STADIUM_URL} alt="" aria-hidden="true" decoding="async" className="pointer-events-none absolute inset-0 -z-20 size-full object-cover" style={{ objectPosition: position }} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" style={{ background: shade }} />
    </>
  );
}

/** `overlap`: how far (px) each card tucks under the previous one. A tighter fan lets the cards grow in the same space (the phone home uses it). */
function LegendFan({ compact = false, className, maxScale = 0.7, fade = true, overlap = 24, interactive = false, grow = 1 }: { compact?: boolean; className?: string; maxScale?: number; fade?: boolean; overlap?: number; interactive?: boolean; grow?: number }) {
  const [cards, setCards] = useState(() => cardsOfTheDay());
  const [shuffle, setShuffle] = useState<{ to: Player[]; slots: FanSlot[]; size: FanSize } | null>(null);
  // O próximo trio é escolhido e montado escondido pouco depois de a tela assentar, para a arte já estar carregada quando a pessoa tocar.
  const [ahead, setAhead] = useState<Player[] | null>(null);
  useEffect(() => {
    if (!interactive || !compact) return undefined;
    // In idle time, so mounting the three hidden cards never costs a frame while the home is settling.
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void });
    const mount = () => setAhead(nextTrio(cards));
    const timer = window.setTimeout(() => { handle = idle.requestIdleCallback ? idle.requestIdleCallback(mount, { timeout: 2000 }) : window.setTimeout(mount, 0); }, 1500);
    let handle = 0;
    return () => { window.clearTimeout(timer); if (handle) { if (idle.cancelIdleCallback) idle.cancelIdleCallback(handle); else window.clearTimeout(handle); } };
  }, [interactive, compact, cards]);
  // On phones the fan is scaled to just fit the card's width: as large as possible, never cut at the sides.
  const frameRef = useRef<HTMLDivElement | null>(null);
  const fanRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(0.6);
  // The cards show once they have been fitted, so they never appear at a guessed size and then jump.
  const [fitted, setFitted] = useState(!compact);
  // What is applied right now: a new fit that lands within a device pixel of it is dropped, so sub-pixel noise never moves the cards.
  const applied = useRef<{ scale: number; dx: number; dy: number } | null>(null);
  const shuffling = useRef(false);
  shuffling.current = shuffle !== null;
  const fit = useRef<() => void>(() => undefined);
  fit.current = () => {
    const frame = frameRef.current;
    const fan = fanRef.current;
    // Hidden home (another screen on top) or a shuffle in flight: touch nothing, the fan keeps the last fit.
    if (!compact || !frame || !fan || shuffling.current) return;
    const box = frame.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return;
    const boundsOfCards = () => {
      // The tilted outer cards stick out of the row's own box, so measure the cards themselves.
      const rects = Array.from(fan.children).slice(0, 3).map(child => child.getBoundingClientRect());
      return { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)), top: Math.min(...rects.map(r => r.top)), bottom: Math.max(...rects.map(r => r.bottom)) };
    };
    // Measure at natural size, scale to the largest the frame allows in both directions, then move the cards'
    // real bounds (tilt included) onto the frame's centre, so nothing is cut at the bottom or the sides.
    // All of it happens in one task (no paint in between), and the old values come back if nothing really changed.
    const before = { scale: fan.style.scale, translate: fan.style.translate };
    fan.style.scale = '1';
    fan.style.translate = '0px 0px';
    const natural = boundsOfCards();
    const naturalWidth = natural.right - natural.left;
    const naturalHeight = natural.bottom - natural.top;
    if (naturalWidth <= 0 || naturalHeight <= 0) { fan.style.scale = before.scale; fan.style.translate = before.translate; return; }
    // `grow` deixa o leque passar um pouco do quadro (o do Início já tem overflow visível), sem mudar a altura do palco.
    const scale = Math.round(Math.max(0.25, Math.min(maxScale, ((box.width - 4) / naturalWidth) * 1.04, (box.height - 4) / naturalHeight)) * grow * 1000) / 1000;
    fan.style.scale = String(scale);
    const fittedBounds = boundsOfCards();
    const pixel = 1 / (window.devicePixelRatio || 1);
    const snap = (value: number) => Math.round(value / pixel) * pixel;
    const dx = snap(box.left + box.width / 2 - (fittedBounds.left + fittedBounds.right) / 2);
    const dy = snap(box.top + box.height / 2 - (fittedBounds.top + fittedBounds.bottom) / 2);
    const last = applied.current;
    if (last && Math.abs(last.scale - scale) < 0.002 && Math.abs(last.dx - dx) < pixel && Math.abs(last.dy - dy) < pixel) {
      fan.style.scale = before.scale;
      fan.style.translate = before.translate;
    } else {
      fan.style.translate = `${dx}px ${dy}px`;
      applied.current = { scale, dx, dy };
      setFitScale(scale);
    }
    setFitted(true);
  };
  // Before the first paint, and again on every render of the fan: when the home above it resizes (flushSync in HomeMobile) the
  // fan is refitted in the same commit, not one frame later.
  useLayoutEffect(() => { fit.current(); });
  useEffect(() => {
    if (!compact) return undefined;
    const frame = frameRef.current;
    if (!frame) return undefined;
    const run = () => fit.current();
    const observer = new ResizeObserver(run);
    observer.observe(frame);
    window.addEventListener('resize', run);
    window.addEventListener('orientationchange', run);
    void document.fonts?.ready.then(run);
    return () => { observer.disconnect(); window.removeEventListener('resize', run); window.removeEventListener('orientationchange', run); };
  }, [compact, maxScale, grow]);
  // O toque mede o leque como ele está (posição e tamanho reais das três cartas), para a cena sair exatamente de onde elas estão.
  const startShuffle = () => {
    const fan = fanRef.current;
    const kids = fan ? Array.from(fan.children).slice(0, 3).filter((el): el is HTMLElement => el instanceof HTMLElement) : [];
    if (shuffle || !fan || kids.length < 3) return;
    const slots = kids.map((el, i) => ({ x: el.offsetLeft + el.offsetWidth / 2 - fan.offsetWidth / 2, y: i === 1 ? -20 : 16, rot: (i - 1) * 9, opacity: i === 1 ? 1 : 0.8 }));
    setShuffle({ to: ahead ?? nextTrio(cards), slots, size: { w: kids[1].offsetWidth, h: kids[1].offsetHeight } });
  };
  // A soft oval mask fades every edge into the card, so the fan reads as part of the background, not a picture on it.
  const mask = compact
    ? (fade ? 'linear-gradient(180deg, #000 62%, transparent 100%)' : 'none')
    : 'radial-gradient(ellipse 58% 72% at 58% 50%, #000 42%, transparent 100%)';
  return (
    <div
      ref={frameRef}
      {...(interactive
        ? { role: 'button', tabIndex: 0, 'aria-label': 'Trocar as cartas do leque', onClick: startShuffle, onKeyDown: (event: React.KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startShuffle(); } } }
        : { 'aria-hidden': true })}
      className={compact
        ? cn('pointer-events-none relative -mx-5 mb-2 h-48 overflow-hidden opacity-70 sm:-mx-7 sm:h-64 lg:hidden', className, interactive && 'pointer-events-auto cursor-pointer [-webkit-tap-highlight-color:transparent]')
        : 'pointer-events-none absolute inset-y-0 -right-8 -z-10 hidden w-[38rem] items-center justify-center opacity-60 lg:flex'}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      <div ref={fanRef} className={cn('flex items-center', compact ? 'absolute left-1/2 top-1/2' : 'rotate-[-9deg]')} style={compact ? { transform: 'translate(-50%, -50%)', scale: String(fitScale), opacity: fitted ? 1 : 0 } : undefined}>
        {cards.map((card, index) => (
          <div key={card.id} className={cn(index === 1 ? 'z-10 -translate-y-5' : 'translate-y-4 opacity-80')} style={{ rotate: `${(index - 1) * 9}deg`, marginLeft: index === 0 ? 0 : -overlap, visibility: shuffle ? 'hidden' : undefined }}>
            <PlayerCard player={card} lite flat scale={1.02} />
          </div>
        ))}
        {shuffle && <FanShuffle from={cards} to={shuffle.to} slots={shuffle.slots} size={shuffle.size} onDone={() => { setCards(shuffle.to); setAhead(null); setShuffle(null); }} />}
      </div>
      {ahead && <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 opacity-0">{ahead.map(card => <PlayerCard key={card.id} player={card} lite flat scale={1.02} />)}</div>}
    </div>
  );
}

/** Large, tilted club crest that fades into the campaign card like the card art on the solo hero. */
function CampaignCrestArt({ crestId, name }: { crestId: string | null; name?: string }) {
  const mask = 'radial-gradient(ellipse 58% 62% at 58% 50%, #000 42%, transparent 100%)';
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-[-2rem] top-[-1.5rem] z-[1] flex h-44 w-[58%] items-start justify-center opacity-25 sm:inset-y-0 sm:right-[-1rem] sm:h-auto sm:w-[50%] sm:items-center sm:opacity-30 lg:right-[-1.5rem] lg:w-[48%] lg:opacity-40"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      <div className="origin-top rotate-[10deg] scale-[0.75] sm:origin-center sm:scale-[0.78] lg:scale-[1.12]">
        <Crest crestId={crestId} name={name} size={280} />
      </div>
    </div>
  );
}

/** O PC (1280px para cima) tem o próprio Início; abaixo disso valem o do celular e o painel do tablet. */
const WIDE_QUERY = '(min-width: 1280px)';
function useWide(): boolean {
  return useSyncExternalStore(
    notify => { const media = window.matchMedia(WIDE_QUERY); media.addEventListener('change', notify); return () => media.removeEventListener('change', notify); },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

/** What the home last showed, per account: coming back to the home draws it at once and refreshes it quietly. */
const homeCache = new Map<string, { standing: ScoreLeaderboardPosition | null; activeEvents: number | null }>();

export interface HomeDashboardProps {
  /** False while the persistent home is kept mounted behind another screen. */
  active: boolean;
  hasAccount: boolean;
  busy: boolean;
  savedCampaign: SavedSoloCampaign | null;
  stageLabel: string | null;
  onContinue: () => void;
  onNewCampaign: () => void;
  onPlaySolo: () => void;
  onCustom: () => void;
  onOnline: () => void;
  onAlbum: () => void;
  onInventory: () => void;
  onAchievements: () => void;
  onEvents: () => void;
  onMiniEvents: () => void;
  onSeason: () => void;
  onHistory: () => void;
  onGuide: () => void;
  onLogin: () => void;
}

function daysLeft(endMs: number): number {
  return Math.max(0, Math.ceil((endMs - Date.now()) / 86_400_000));
}

/** A status card: the label as a quiet line with its icon, the value large, one line of context.
 *  "Something to do" is a gold value and a gold top edge, not a tinted box. The whole card is the button.
 *  Locked (no account): the same card with a padlock; pressing it asks for an account instead. */
function StatusCard({ icon, label, value, detail, highlight = false, onClick, loading = false, backgroundImage, locked = false, hotkey }: {
  hotkey?: string;
  icon: ReactNode; label: string; value: ReactNode; detail: ReactNode; highlight?: boolean; onClick: () => void; loading?: boolean; backgroundImage?: string; locked?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('group relative isolate flex min-h-[7.5rem] w-full flex-col justify-start gap-3 overflow-hidden rounded-(--ui-radius-lg) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4 text-left transition-colors hover:border-[var(--ui-line-strong)] hover:bg-[var(--ui-surface-2)] sm:p-5 lg:min-h-[8.5rem] xl:min-h-[10.5rem] xl:p-6', backgroundImage && 'border-[var(--ui-brand-line)] hover:border-[var(--ui-brand)]')}
      style={backgroundImage ? {
        backgroundImage: `linear-gradient(90deg, color-mix(in srgb, var(--ui-bg) 93%, transparent) 0%, color-mix(in srgb, var(--ui-bg) 77%, transparent) 48%, color-mix(in srgb, var(--ui-bg) 22%, transparent) 100%), url("${backgroundImage}")`,
        backgroundPosition: 'center, 100% 58%',
        backgroundSize: '100% 100%, auto 250%',
        backgroundRepeat: 'no-repeat, no-repeat',
      } : undefined}
    >
      {highlight ? <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-[var(--ui-brand-strong)]" /> : null}
      <span className="flex items-center justify-between gap-2 text-[var(--ui-text-muted)]">
        <span className="flex min-w-0 items-center gap-1.5 text-label font-semibold">
          {icon ? <span className={highlight ? 'text-[var(--ui-brand-strong)]' : ''} aria-hidden="true">{icon}</span> : null}
          <span className="truncate">{label}</span>
        </span>
        {locked ? <Lock size={13} aria-hidden="true" className="shrink-0 text-[var(--ui-text-faint)]" /> : <ChevronRight size={16} aria-hidden="true" className={cn('hidden shrink-0 text-[var(--ui-text-faint)] opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 sm:block', hotkey && 'xl:hidden')} />}
        {hotkey ? <Hotkey keys={hotkey} /> : null}
        {locked ? <span className="sr-only">(precisa de conta)</span> : null}
      </span>
      {loading ? (
        <span className="ui-skeleton block h-10 w-3/4" />
      ) : (
        <span className="min-w-0">
          <span className={cn('block truncate font-display text-[1.3rem] uppercase leading-none tracking-caps sm:text-[2rem] 2xl:text-[2.35rem]', highlight ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]')}>{value}</span>
          <span className="mt-1.5 block text-label leading-ui-snug text-[var(--ui-text-muted)] sm:line-clamp-2">{detail}</span>
        </span>
      )}
    </button>
  );
}

/** A secondary mode: the name on top, and under a rule the line that says what it is (plus its meter, if any). */
function ModeCard({ title, detail, meter, center, backdrop, onClick, className, hotkey }: { hotkey?: string; title: string; detail: ReactNode; meter?: ReactNode; /** Fills the middle of the card (the album's completion ring). */ center?: ReactNode; backdrop: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('group relative isolate flex min-h-[11rem] flex-col justify-between gap-5 overflow-hidden rounded-(--ui-radius-xl) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-5 text-left transition-colors hover:border-[var(--ui-line-strong)] sm:p-6 lg:col-span-4 lg:p-8 xl:min-h-[15rem]', className)}
    >
      {hotkey ? <Hotkey keys={hotkey} className="absolute right-5 top-5" /> : null}
      <StadiumBackdrop position={backdrop} shade="linear-gradient(180deg, rgba(10,10,18,0.55) 0%, rgba(10,10,18,0.8) 55%, rgba(10,10,18,0.95) 100%)" />
      <span className="min-w-0 font-display text-[1.75rem] uppercase leading-none tracking-caps text-[var(--ui-text)] sm:text-[2rem] lg:text-[2.75rem]">{title}</span>
      {center ? <span className="flex min-h-0 flex-1 items-center justify-center">{center}</span> : null}
      <span className="flex items-end justify-between gap-3 border-t border-[var(--ui-line-subtle)] pt-4">
        <span className="block min-w-0 flex-1">
          <span className="block text-body-sm text-[var(--ui-text-muted)]">{detail}</span>
          {meter}
        </span>
        <ChevronRight size={18} aria-hidden="true" className="mb-0.5 shrink-0 text-[var(--ui-text-faint)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ui-brand-strong)]" />
      </span>
    </button>
  );
}

/** The album's completion as a ring with the percentage inside. */
function CompletionRing({ percent }: { percent: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  return (
    <span role="img" aria-label={`Álbum ${percent}% completo`} className="relative grid size-36 place-items-center">
      <svg aria-hidden="true" viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="8" style={{ stroke: 'var(--ui-surface-3)' }} />
        <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} style={{ stroke: 'var(--ui-brand-strong)' }} />
      </svg>
      <span className="font-display text-[2.75rem] leading-none tracking-caps text-[var(--ui-text)]">{percent}%</span>
    </span>
  );
}

/** A pill of campaign context (stage, difficulty). */
function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-flex h-8 items-center rounded-(--ui-radius-pill) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-3.5 text-body-sm font-semibold text-[var(--ui-text-soft)]">{children}</span>;
}

const ACCOUNT_FEATURES = HOME_LOCKED_FEATURES;

export default function HomeDashboard(props: HomeDashboardProps) {
  const { active, hasAccount, busy, savedCampaign, stageLabel } = props;
  const { account, getScoreLeaderboardPosition, getEvents, eventCards, getHistory, peekHistory } = useAccount();
  const { requireAccount } = useAccountGate();
  // With an account the action runs; without one the locked card asks for an account first.
  const gated = (feature: AccountGateFeature, action: () => void) => (hasAccount ? action : () => requireAccount(feature));
  const accountId = account?.id ?? '';
  const cached = hasAccount ? homeCache.get(accountId) : undefined;
  const { album } = useAlbum();
  const [standing, setStanding] = useState<ScoreLeaderboardPosition | null>(cached?.standing ?? null);
  const [standingLoading, setStandingLoading] = useState(hasAccount && !cached?.standing);
  const [activeEvents, setActiveEvents] = useState<number | null>(cached?.activeEvents ?? null);
  const mainEvent = MAIN_EVENTS.find(event => mainEventStatus(event) !== 'ended') ?? null;
  const [historyTotal, setHistoryTotal] = useState<number | null>(() => (hasAccount ? peekHistory(1)?.total ?? null : null));

  useEffect(() => {
    if (!active || !hasAccount) return undefined;
    let alive = true;
    void getScoreLeaderboardPosition().then(value => { if (alive) setStanding(value); if (value) homeCache.set(accountId, { standing: value, activeEvents: homeCache.get(accountId)?.activeEvents ?? null }); }).catch(() => undefined).finally(() => { if (alive) setStandingLoading(false); });
    void getEvents().then(payload => {
      const open = payload.events.filter(event => event.status === 'active' && !event.completed).length;
      homeCache.set(accountId, { standing: homeCache.get(accountId)?.standing ?? null, activeEvents: open });
      if (alive) setActiveEvents(open);
    }).catch(() => undefined);
    void getHistory(1).then(page => { if (alive) setHistoryTotal(page.total); }).catch(() => undefined);
    return () => { alive = false; };
  }, [active, accountId, hasAccount, getScoreLeaderboardPosition, getEvents, getHistory]);

  const season = standing?.season ?? currentSeason();
  const seasonDays = daysLeft(seasonBounds(season).end);
  const seasonCountdown = seasonDays <= 0
    ? 'Temporada encerrada'
    : `Restam ${seasonDays} ${seasonDays === 1 ? 'dia' : 'dias'}`;
  const progress = albumProgress(album, eventCards);
  const albumPercent = progress.total ? Math.floor((progress.owned / progress.total) * 100) : 0;
  const difficultyName = savedCampaign?.difficulty ? DIFFICULTY_LEVELS.find(level => level.id === savedCampaign.difficulty)?.name : null;

  const seasonValue = standing?.status === 'ranked' && standing.position !== null ? `${standing.position}º lugar` : 'Sem pontos';
  const seasonDetail = standing?.status === 'ranked'
    ? `${standing.points.toLocaleString('pt-BR')} pontos · ${seasonCountdown}`
    : standing?.status === 'profile_not_public'
      ? 'Perfil privado não entra no ranking'
      : `Conclua uma competição · ${seasonCountdown}`;

  // Atalhos do PC (1280px para cima): só valem com o Início à vista, sem diálogo aberto nem foco em campo ou botão.
  const { dispatch } = useGame();
  const dailyOpen = useRef<(() => void) | null>(null);
  const keyActions = useRef<Record<string, () => void>>({});
  keyActions.current = {
    Enter: savedCampaign ? props.onContinue : props.onPlaySolo,
    n: savedCampaign ? props.onNewCampaign : props.onOnline,
    a: props.onAlbum,
    i: gated({ title: 'Inventário', description: 'Seus pacotes, itens e cosméticos ficam guardados na conta.' }, props.onInventory),
    e: gated(ACCOUNT_FEATURES.events, props.onEvents),
    t: gated(ACCOUNT_FEATURES.season, props.onSeason),
    r: gated(ACCOUNT_FEATURES.rankings, () => dispatch({ type: 'SET_ACCOUNT_SECTION', section: 'records' })),
    c: gated(ACCOUNT_FEATURES.achievements, props.onAchievements),
    h: gated(ACCOUNT_FEATURES.history, props.onHistory),
    g: props.onGuide,
    v: () => dispatch({ type: 'SET_PHASE', phase: 'novidades' }),
    m: gated(ACCOUNT_FEATURES.events, props.onMiniEvents),
    d: hasAccount ? () => dailyOpen.current?.() : () => requireAccount(ACCOUNT_FEATURES.dailyRewards),
  };
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (!window.matchMedia('(min-width: 1280px)').matches || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      // Campo de texto: a tecla é da pessoa. Botão ou aba com foco (depois de um clique, por exemplo) não bloqueia as letras, só o Enter, que já aciona o botão.
      const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (focused?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === 'Enter' && focused && focused !== document.body && focused.closest('button, a, [role="button"], [role="tab"]')) return;
      const action = keyActions.current[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action || (busy && event.key === 'Enter')) return;
      event.preventDefault();
      // Tira o anel de foco que o último clique deixou numa aba do cabeçalho.
      focused?.blur();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, busy]);

  const wide = useWide();

  const dashboard = (
    // The bottom padding only clears the tab bar, so the signature rests right on top of it.
    <div className={cn('mx-auto w-full max-w-[calc(1280px+1.5rem)] px-3 pt-4 sm:max-w-[calc(1280px+2.5rem)] sm:px-5 sm:pt-6 xl:flex xl:min-h-[calc(100dvh-9.5rem)] xl:flex-col xl:pb-6 xl:pt-8 2xl:max-w-(--ui-content-max)', 'pb-[calc(var(--ui-bottom-nav-h)+1px+env(safe-area-inset-bottom)+0.75rem)]')}>
      <h1 className="sr-only">UCL Immortals — início</h1>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 xl:flex-1 xl:grid-rows-2">
        {/* ── Featured: the next step (continue, or start) ── */}
        <section
          aria-label="Modo solo"
          className="relative isolate overflow-hidden rounded-(--ui-radius-xl) border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] p-5 sm:p-7 lg:col-span-8 lg:row-span-2 lg:flex lg:min-h-[21rem] lg:flex-col lg:justify-end lg:p-8"
        >
          {/* The saved campaign uses a solid surface to avoid gradient banding over its masked crest. */}
          {!savedCampaign && <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_88%_30%,rgba(232,200,74,0.16),transparent_60%),linear-gradient(180deg,transparent_40%,rgba(8,8,16,0.55))]" />}
          {savedCampaign ? (
            <CampaignCrestArt crestId={savedCampaign.crestId ?? null} name={savedCampaign.teamName || undefined} />
          ) : (
            <LegendFan />
          )}
          {hasAccount ? <AmuletChips className="amulet-chips--card" /> : null}

          {savedCampaign ? (
            <div className="relative z-10 w-full sm:w-[78%] lg:w-[68%]">
              <p className="text-body font-semibold text-[var(--ui-brand-strong)] lg:text-lg">Sua campanha</p>
              <div className="mt-2 flex items-center gap-3">
                <h2 className="min-w-0 truncate font-display text-[clamp(2.5rem,6vw,4.25rem)] uppercase leading-[0.9] tracking-display text-[var(--ui-text)] lg:text-[clamp(3.25rem,5.2vw,5.25rem)]">{savedCampaign.teamName || 'Seu time'}</h2>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {stageLabel ? <Tag>{stageLabel}</Tag> : null}
                {difficultyName ? <Tag><DifficultyEmblem difficulty={savedCampaign.difficulty} size={22} className="-ml-1 mr-1.5" />{difficultyName}</Tag> : null}
                {savedCampaign.custom ? <Tag>Personalizada</Tag> : null}
              </div>
              <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 lg:mt-9">
                <Button intent="primary" size="large" onClick={props.onContinue} disabled={busy} className="w-full sm:w-auto sm:min-w-[16rem] lg:min-w-[17rem]">
                  <Play size={18} fill="currentColor" aria-hidden="true" /> CONTINUAR
                </Button>
                <Button intent="secondary" size="large" onClick={props.onNewCampaign} disabled={busy} className="w-full shrink-0 whitespace-nowrap font-ui text-body-sm normal-case tracking-normal sm:w-auto lg:px-4">
                  <Plus size={16} aria-hidden="true" /> Nova campanha
                </Button>
              </div>
            </div>
          ) : (
            <>
              <LegendFan compact />
              {/* From lg up the title sits top-left like the Álbum card's, at the same size; the buttons stay at the bottom. */}
              <div className="lg:mb-auto">
                <h2 className="mt-2 max-w-xl font-display text-[clamp(2.5rem,6vw,4.25rem)] uppercase leading-[0.9] tracking-display text-[var(--ui-text)] lg:mt-0 lg:text-[2.75rem] lg:leading-none lg:tracking-caps">Monte um time de lendas</h2>
                <p className="mt-3 max-w-md text-body text-[var(--ui-text-soft)] lg:mt-2.5 lg:text-body">Do elenco à taça, cada decisão é sua.</p>
              </div>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 lg:mt-8">
                <Button intent="primary" size="large" onClick={props.onPlaySolo} disabled={busy} className="w-full sm:w-auto sm:min-w-[16rem]">
                  <Play size={18} fill="currentColor" aria-hidden="true" /> JOGAR SOLO
                </Button>
                <Button intent="secondary" size="large" onClick={props.onOnline} disabled={busy} className="w-full sm:w-auto sm:min-w-[16rem]">
                  <Users size={18} aria-hidden="true" /> JOGAR MULTIPLAYER
                </Button>
                <Button intent="secondary" size="large" onClick={props.onCustom} disabled={busy} className="w-full sm:w-auto sm:min-w-[12rem]">
                  <SlidersHorizontal size={18} aria-hidden="true" /> PERSONALIZADO
                </Button>
              </div>
            </>
          )}
        </section>

        {/* ── The album, next to the featured card on a wide screen ── */}
        <ModeCard
          backdrop="88% 30%" hotkey="A" title={hasAccount ? 'Álbum' : 'Catálogo'} onClick={props.onAlbum} className="lg:row-span-2"
          detail={hasAccount
            ? <span className="block">{progress.owned.toLocaleString('pt-BR')} de {progress.total.toLocaleString('pt-BR')} cartas</span>
            : 'Todos os jogadores do jogo, com atributos e versões.'}
          center={hasAccount ? <CompletionRing percent={albumPercent} /> : null}
        />
      </div>

      {/* ── Progress: account status at a glance. Without an account the same cards show, locked. ── */}
      <section aria-label="Seu progresso" className="mt-4 lg:mt-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
          <StatusCard
            icon={<ObjIcon name="trofeu" size={22} />} label={`Temporada ${season}`} locked={!hasAccount}
            value={hasAccount ? seasonValue : 'Ranking'} detail={hasAccount ? seasonDetail : 'Dispute as temporadas'}
            loading={hasAccount && standingLoading} onClick={gated(ACCOUNT_FEATURES.season, props.onSeason)} hotkey="T"
          />
          {hasAccount ? (
            <DailyRewardsHomeButton renderTrigger={info => (
              <StatusCard
                icon={<ObjIcon name="presente" size={22} />} label="Recompensa diária" highlight={info.available} loading={info.loading} onClick={info.open}
                value={info.available ? 'Disponível' : 'Resgatada'}
                detail={info.available ? `Dia ${info.streakDay ?? 1}: ${info.rewardLabel ?? 'Pacote'}` : 'Volte amanhã para manter a sequência'}
              />
            )} />
          ) : (
            <StatusCard
              icon={<ObjIcon name="presente" size={22} />} label="Recompensa diária" locked onClick={gated(ACCOUNT_FEATURES.dailyRewards, () => undefined)}
              value="Grátis" detail="Um pacote por dia, com sua conta"
            />
          )}
          <StatusCard
            icon={mainEvent ? null : <CalendarDays size={16} />}
            label={mainEvent ? 'Evento principal' : 'Eventos'} locked={!hasAccount}
            onClick={gated(ACCOUNT_FEATURES.events, props.onEvents)} loading={hasAccount && activeEvents === null && !mainEvent} highlight={hasAccount && (!!mainEvent || (activeEvents ?? 0) > 0)}
            value={mainEvent?.name ?? (!hasAccount ? 'Desafios' : (activeEvents ? `${activeEvents} ${activeEvents === 1 ? 'ativo' : 'ativos'}` : 'Nenhum ativo'))}
            detail={!hasAccount ? 'Prêmios exclusivos para contas' : mainEvent ? activeEvents === null ? 'Mini-eventos da campanha' : `${activeEvents} mini-eventos ativos` : activeEvents ? 'Desafios com prêmios exclusivos' : 'Veja os próximos desafios'}
            backgroundImage={mainEvent?.homeCardImage} hotkey="E"
          />
          <StatusCard
            icon={<Medal size={16} />} label="Conquistas" locked={!hasAccount}
            value={hasAccount ? 'Ver progresso' : 'Carreira'} detail={hasAccount ? 'Acompanhe metas e níveis' : 'Metas e níveis de progresso'}
            onClick={gated(ACCOUNT_FEATURES.achievements, props.onAchievements)} hotkey="C"
          />
          <div className="col-span-2 lg:col-span-1">
            <StatusCard
              icon={<History size={16} />} label="Histórico" locked={!hasAccount} onClick={gated(ACCOUNT_FEATURES.history, props.onHistory)} hotkey="H"
              loading={hasAccount && historyTotal === null}
              value={!hasAccount ? 'Resultados' : historyTotal ? `${historyTotal} ${historyTotal === 1 ? 'competição' : 'competições'}` : 'Nenhuma ainda'}
              detail={!hasAccount ? 'Salvos na sua conta' : historyTotal ? 'Veja seus resultados' : 'Conclua uma competição'}
            />
          </div>
        </div>
        <div className="mt-3 flex justify-center">
          <Button intent="ghost" size="small" onClick={props.onGuide}><CircleHelp size={16} aria-hidden="true" />Guia<Hotkey keys="G" className="ml-1" /></Button>
        </div>
      </section>

      {!hasAccount ? (
        // What an account adds, as four short columns under one call to action (no icon list).
        <section aria-label="Crie sua conta" className="mt-6 overflow-hidden rounded-(--ui-radius-xl) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] lg:mt-8">
          <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between lg:p-8">
            <div className="min-w-0">
              <p className="text-body-sm font-semibold text-[var(--ui-brand-strong)]">Jogue com conta</p>
              <h2 className="mt-2 max-w-2xl font-display text-[clamp(2rem,4vw,2.75rem)] uppercase leading-[0.95] tracking-display text-[var(--ui-text)]">Guarde seu progresso e dispute o ranking</h2>
            </div>
            <Button intent="primary" size="large" onClick={props.onLogin} className="w-full shrink-0 lg:w-auto lg:min-w-[15rem]">
              <LogIn size={18} aria-hidden="true" /> ENTRAR OU CRIAR CONTA
            </Button>
          </div>
          <dl className="grid grid-cols-2 border-t border-[var(--ui-line-subtle)] lg:grid-cols-4">
            {[
              ['Álbum', 'Abra pacotes e evolua suas cartas.'],
              ['Ranking', 'Temporadas mensais com prêmios.'],
              ['Amigos', 'Convites para salas e trocas de cartas.'],
              ['Nuvem', 'Campanhas salvas em qualquer aparelho.'],
            ].map(([title, text], index) => (
              <div key={title} className={cn('p-5 sm:p-6', index % 2 === 0 && 'border-r border-[var(--ui-line-subtle)]', index < 2 && 'border-b border-[var(--ui-line-subtle)] lg:border-b-0', index === 1 && 'lg:border-r')}>
                <dt className="font-display text-title uppercase leading-none tracking-caps text-[var(--ui-text)]">{title}</dt>
                <dd className="mt-2 text-body-sm text-[var(--ui-text-muted)]">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <footer className="mt-12 flex justify-center">
        <span className="text-label font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>by J.Lessa</span>
      </footer>
    </div>
  );

  if (wide) {
    return (
      <HomeDesktop
        active={active} hasAccount={hasAccount} busy={busy} savedCampaign={savedCampaign} stageLabel={stageLabel}
        season={season} seasonDays={seasonDays}
        seasonRank={standing?.status === 'ranked' && standing.position !== null ? `${standing.position}º` : null}
        seasonPoints={standing ? standing.points : null} seasonLoading={standingLoading}
        cardFan={<LegendFan compact maxScale={1.6} overlap={52} fade={false} interactive={FAN_SHUFFLE} grow={1.07} className="lg:block absolute inset-x-0 bottom-0 top-0 m-0 h-auto w-auto overflow-visible opacity-100 sm:m-0 sm:h-auto" />}
        activeEvents={activeEvents} mainEvent={mainEvent}
        onContinue={props.onContinue} onNewCampaign={props.onNewCampaign} onPlaySolo={props.onPlaySolo} onCustom={props.onCustom} onOnline={props.onOnline}
        onInventory={props.onInventory} onAchievements={props.onAchievements} onEvents={props.onEvents} onMiniEvents={props.onMiniEvents}
        onSeason={props.onSeason} onHistory={props.onHistory} onAlbum={props.onAlbum} onGuide={props.onGuide} dailyOpenRef={dailyOpen}
      />
    );
  }

  // A phone gets its own arrangement, the same with or without an account (locked areas show a padlock);
  // the wide one from lg up is the dashboard above.
  return (
    <>
      <div className="mx-auto w-full max-w-[36rem] lg:hidden">
        <HomeMobile
          active={active}
          hasAccount={hasAccount}
          busy={busy}
          savedCampaign={savedCampaign}
          stageLabel={stageLabel}
          season={season}
          seasonDays={seasonDays}
          seasonRank={standing?.status === 'ranked' && standing.position !== null ? `${standing.position}º` : null}
          seasonPoints={standing ? standing.points : null}
          seasonLoading={standingLoading}
          cardFan={<LegendFan compact maxScale={1.6} overlap={52} fade={false} interactive={FAN_SHUFFLE} grow={1.07} className="absolute inset-x-0 bottom-0 top-0 m-0 h-auto w-auto overflow-visible opacity-100 sm:m-0 sm:h-auto" />}
          activeEvents={activeEvents}
          mainEvent={mainEvent}
          onContinue={props.onContinue}
          onNewCampaign={props.onNewCampaign}
          onPlaySolo={props.onPlaySolo}
          onCustom={props.onCustom}
          onOnline={props.onOnline}
          onInventory={props.onInventory}
          onAchievements={props.onAchievements}
          onEvents={props.onEvents}
          onMiniEvents={props.onMiniEvents}
          onSeason={props.onSeason}
          onHistory={props.onHistory}
        />
      </div>
      <div className="hidden lg:block">{dashboard}</div>
    </>
  );
}
