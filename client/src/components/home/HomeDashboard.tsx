// UCL Immortals — Home data and switch: loads season, events and the daily trio, then renders HomeMobile (under 1280px) or HomeDesktop.

import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ALL_UNIQUE_CARDS, type Player } from '@shared/game/gameData';
import { currentSeason, seasonBounds } from '@shared/game/seasons';
import { MAIN_EVENTS, mainEventStatus } from '@shared/game/mainEvents';
import type { GameAction, SavedSoloCampaign } from '../../contexts/GameContext';
import { useAccount, type ScoreLeaderboardPosition } from '../../contexts/AccountContext';
import { HOME_LOCKED_FEATURES, useAccountGate, type AccountGateFeature } from '../account/AccountGate';
import HomeMobile from './HomeMobile';
import HomeDesktop from './HomeDesktop';
import PlayerCard from '../game/PlayerCard';
import FanFront, { FAN_CUES, FAN_DURATION, type FanSize, type FanSlot } from '../motion/FanFront';
import { useTimeline } from '../motion/useTimeline';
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

/** `overlap`: how far (px) each card tucks under the previous one. A tighter fan lets the cards grow in the same space (the phone home uses it). */
const LegendFan = memo(function LegendFan({ compact = false, className, maxScale = 0.7, fade = true, overlap = 24, interactive = false, grow = 1 }: { compact?: boolean; className?: string; maxScale?: number; fade?: boolean; overlap?: number; interactive?: boolean; grow?: number }) {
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
  const lastFit = useRef<{ geometry: string; cards: Player[] } | null>(null);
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
    const pixel = 1 / (window.devicePixelRatio || 1);
    // The fan and its frame move together. A tab change alone doesn't change the fit.
    const geometry = `${box.width}:${box.height}:${overlap}:${grow}:${maxScale}:${pixel}`;
    if (lastFit.current?.geometry === geometry && lastFit.current.cards === cards) return;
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
    lastFit.current = { geometry, cards };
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
});

/** O PC (1280px para cima) tem o próprio Início; abaixo disso vale o do celular, centralizado em janelas largas. */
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
  dispatch: React.Dispatch<GameAction>;
  /** False while the persistent home is kept mounted behind another screen. */
  active: boolean;
  hasAccount: boolean;
  busy: boolean;
  savedCampaign: SavedSoloCampaign | null;
  stageLabel: string | null;
  onContinue: () => void;
  onNewCampaign: () => void;
  onRemoveCampaign: () => void;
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

const ACCOUNT_FEATURES = HOME_LOCKED_FEATURES;

export default function HomeDashboard(props: HomeDashboardProps) {
  const { active, hasAccount, busy, savedCampaign, stageLabel, dispatch } = props;
  const { account, getScoreLeaderboardPosition, getEvents } = useAccount();
  const { requireAccount } = useAccountGate();
  // With an account the action runs; without one the locked card asks for an account first.
  const gated = (feature: AccountGateFeature, action: () => void) => (hasAccount ? action : () => requireAccount(feature));
  const accountId = account?.id ?? '';
  const cached = hasAccount ? homeCache.get(accountId) : undefined;
  const [standing, setStanding] = useState<ScoreLeaderboardPosition | null>(cached?.standing ?? null);
  const [standingLoading, setStandingLoading] = useState(hasAccount && !cached?.standing);
  const [activeEvents, setActiveEvents] = useState<number | null>(cached?.activeEvents ?? null);
  const mainEvent = MAIN_EVENTS.find(event => mainEventStatus(event) !== 'ended') ?? null;

  useEffect(() => {
    if (!active || !hasAccount) return undefined;
    let alive = true;
    void getScoreLeaderboardPosition().then(value => { if (alive) setStanding(value); if (value) homeCache.set(accountId, { standing: value, activeEvents: homeCache.get(accountId)?.activeEvents ?? null }); }).catch(() => undefined).finally(() => { if (alive) setStandingLoading(false); });
    void getEvents().then(payload => {
      const open = payload.events.filter(event => event.status === 'active' && !event.completed).length;
      homeCache.set(accountId, { standing: homeCache.get(accountId)?.standing ?? null, activeEvents: open });
      if (alive) setActiveEvents(open);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [active, accountId, hasAccount, getScoreLeaderboardPosition, getEvents]);

  const season = standing?.season ?? currentSeason();
  const seasonDays = daysLeft(seasonBounds(season).end);

  // Atalhos do PC (1280px para cima): só valem com o Início à vista, sem diálogo aberto nem foco em campo ou botão.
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

  if (wide) {
    return (
      <HomeDesktop
        dispatch={dispatch}
        active={active} hasAccount={hasAccount} busy={busy} savedCampaign={savedCampaign} stageLabel={stageLabel}
        season={season} seasonDays={seasonDays}
        seasonRank={standing?.status === 'ranked' && standing.position !== null ? `${standing.position}º` : null}
        seasonPoints={standing ? standing.points : null} seasonLoading={standingLoading}
        cardFan={<LegendFan compact maxScale={1.6} overlap={52} fade={false} interactive={FAN_SHUFFLE} grow={1.07} className="lg:block absolute inset-x-0 bottom-0 top-0 m-0 h-auto w-auto overflow-visible opacity-100 sm:m-0 sm:h-auto" />}
        activeEvents={activeEvents} mainEvent={mainEvent}
        onContinue={props.onContinue} onNewCampaign={props.onNewCampaign} onRemoveCampaign={props.onRemoveCampaign} onPlaySolo={props.onPlaySolo} onCustom={props.onCustom} onOnline={props.onOnline}
        onInventory={props.onInventory} onAchievements={props.onAchievements} onEvents={props.onEvents} onMiniEvents={props.onMiniEvents}
        onSeason={props.onSeason} onHistory={props.onHistory} onAlbum={props.onAlbum} onGuide={props.onGuide} dailyOpenRef={dailyOpen}
      />
    );
  }

  // Phones and tablets share one arrangement, the same with or without an account (locked areas show a padlock):
  // up to 1279px, centered on wider windows; from 1280px the PC home takes over.
  return (
    <>
      <div className="mx-auto w-full max-w-[36rem]">
        <HomeMobile
          dispatch={dispatch}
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
          onRemoveCampaign={props.onRemoveCampaign}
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
    </>
  );
}
