// UCL Immortals — home on a phone (below the lg breakpoint, with or without an account).
// One screen that never scrolls, built around the stage: the season strip and the main event on top, the stage in the
// middle (the club crest, or today's Única cards when there is no saved campaign, standing on the centre spot of the
// pitch with four object shortcuts at its sides), the club title, and the main action under it. The top bar (photo, name,
// coins, bell, sound) is the shared AccountHeader and the tab bar is the shared AccountTabBar.
// Decisions and the reasons for each: docs/design/features/identidade-do-inicio.md.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ChevronRight, Lock } from 'lucide-react';
import { DIFFICULTY_LEVELS } from '@shared/game/gameData';
import type { MainEventDefinition } from '@shared/game/mainEvents';
import { SEASON_THEMES } from '@shared/game/seasons';
import { getProfileCover } from '@shared/profileCovers';
import type { GameAction, SavedSoloCampaign } from '../../contexts/GameContext';
import { useAccount, type AchievementsPayload } from '../../contexts/AccountContext';
import { achievementRewards } from '../account/achievementRewardList';
import { GUEST_SCOPE, usePatchNotesUnseen } from '../../lib/patchNotesSeen';
import DailyRewardsHomeButton from '../account/DailyRewards';
import { GUEST_TAB_FEATURES, HOME_LOCKED_FEATURES, useAccountGate, type AccountGateFeature } from '../account/AccountGate';
import { useAlbum } from '../../contexts/AlbumContext';
import Crest from '../game/Crest';
import AmuletChips from '../amulets/AmuletChips';
import DifficultyEmblem from '../game/DifficultyEmblem';
import { Button, ObjIcon, type UiObject } from '../../design-system';
import { cn } from '../../lib/utils';
import './homeMobile.css';

const STADIUM_URL = '/stadiums/home-hub.webp';
export const PACK_TIERS = new Set(['bronze', 'silver', 'gold', 'legendary', 'immortal']);

/** Where each art is cropped inside the strip or the card (every art has its own subject). Add one when a theme or event is added. */
interface ArtFocus { size: string; position: string }
const EVENT_ART_FOCUS: Record<string, ArtFocus> = {
  'gala-ballon-dor-2026': { size: 'auto 290%', position: '100% 62%' },
  'panteao-olimpo-2026': { size: 'cover', position: '100% 42%' },
};
const DEFAULT_FOCUS: ArtFocus = { size: 'cover', position: '50% 50%' };

/** Borda de cantos de cada evento principal (folha 4x2 em /events). Evento sem entrada fica só com o filete. Adicione uma ao criar o evento. */
const EVENT_FRAME: Record<string, { corners: string; edgeH: string; edgeV: string; medal: string }> = {
  'gala-ballon-dor-2026': { corners: '/events/frame-gala.webp', edgeH: '/events/gala-edge-h.webp', edgeV: '/events/gala-edge-v.webp', medal: '/events/gala-medal.webp' },
  'panteao-olimpo-2026': { corners: '/events/frame-olimpo.webp', edgeH: '/events/olimpo-edge-h.webp', edgeV: '/events/olimpo-edge-v.webp', medal: '/events/olimpo-medal.webp' },
};
const MINI_FRAME = '/events/frame-mini.webp';
/** Borda do card da temporada no PC (mesmo kit do evento principal, em /seasons). Temporada sem entrada fica sem borda. Adicione uma ao criar o tema. */
export const SEASON_FRAME: Record<number, (typeof EVENT_FRAME)[string]> = {
  0: { corners: '/seasons/frame-0.webp', edgeH: '/seasons/frame-0-edge-h.webp', edgeV: '/seasons/frame-0-edge-v.webp', medal: '/seasons/frame-0-medal.webp' },
  1: { corners: '/seasons/frame-1.webp', edgeH: '/seasons/frame-1-edge-h.webp', edgeV: '/seasons/frame-1-edge-v.webp', medal: '/seasons/frame-1-medal.webp' },
};

/** Quatro cantos ornamentais por cima da placa. Com `rich` (evento principal) entram também o filete contínuo e o medalhão do topo. */
export function EventFrame({ corners, rich }: { corners: string; rich?: (typeof EVENT_FRAME)[string] }) {
  const vars = { '--frame': `url("${corners}")`, ...(rich ? { '--edge-h': `url("${rich.edgeH}")`, '--edge-v': `url("${rich.edgeV}")`, '--medal': `url("${rich.medal}")` } : {}) } as CSSProperties;
  return (
    <span className={cn('hm-event__frame', rich && 'hm-event__frame--rich')} aria-hidden="true" style={vars}>
      {rich ? <><i className="hm-event__edge hm-event__edge--t" /><i className="hm-event__edge hm-event__edge--b" /><i className="hm-event__edge hm-event__edge--l" /><i className="hm-event__edge hm-event__edge--r" /><i className="hm-event__medal" /></> : null}
      <i className="hm-event__corner hm-event__corner--tl" />
      <i className="hm-event__corner hm-event__corner--tr" />
      <i className="hm-event__corner hm-event__corner--bl" />
      <i className="hm-event__corner hm-event__corner--br" />
    </span>
  );
}

export interface HomeMobileProps {
  dispatch: React.Dispatch<GameAction>;
  active: boolean;
  /** Without an account the same screen shows, with the account areas locked. */
  hasAccount: boolean;
  busy: boolean;
  savedCampaign: SavedSoloCampaign | null;
  stageLabel: string | null;
  season: number;
  seasonDays: number;
  /** The player's place in the season ("12º"). Null when there is no score to show (no points yet, or a private profile). */
  seasonRank: string | null;
  /** Pontos da conta na temporada (null enquanto carrega). */
  seasonPoints: number | null;
  seasonLoading: boolean;
  /** The fan of the day's Única cards, shown on the stage while there is no saved campaign. */
  cardFan: ReactNode;
  activeEvents: number | null;
  mainEvent: MainEventDefinition | null;
  onContinue: () => void;
  onNewCampaign: () => void;
  onRemoveCampaign: () => void;
  onPlaySolo: () => void;
  onCustom: () => void;
  onOnline: () => void;
  onInventory: () => void;
  onAchievements: () => void;
  onEvents: () => void;
  onMiniEvents: () => void;
  onSeason: () => void;
  onHistory: () => void;
}

// flushSync: o React aplica a medida antes de pintar. Sem ele a altura nova só chegava no quadro seguinte, e a Home piscava fora do lugar quando algo em volta (o cabeçalho, por exemplo) mudava de tamanho.
/** The hero's side: as large as the free space allows, never cut on a low screen, and it keeps the last size while the home is hidden. */
function useFitSize(min: number, max: number) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState(min + 40);
  const lastSize = useRef(size);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = (sync = false) => {
      const { clientWidth, clientHeight } = el;
      if (clientWidth <= 0 || clientHeight <= 0) return;
      const next = Math.max(min, Math.min(max, Math.floor(Math.min(clientWidth - 160, clientHeight * 0.86))));
      if (next === lastSize.current) return;
      lastSize.current = next;
      if (sync) flushSync(() => setSize(next));
      else setSize(next);
    };
    fit();
    const observer = new ResizeObserver(() => fit(true));
    observer.observe(el);
    return () => observer.disconnect();
  }, [min, max]);
  return [ref, size] as const;
}

const daysUntil = (endMs: number) => Math.max(0, Math.ceil((endMs - Date.now()) / 86_400_000));

/** The season strip: context, not a call. Edge to edge with no box, the theme art entering from the right and the place in the ranking next to the text. */
function SeasonStrip({ hasAccount, season, seasonDays, seasonRank, seasonPoints, seasonLoading, onClick }: Pick<HomeMobileProps, 'hasAccount' | 'season' | 'seasonDays' | 'seasonRank' | 'seasonPoints' | 'seasonLoading'> & { onClick: () => void }) {
  const theme = SEASON_THEMES[season];
  const cover = theme ? getProfileCover(theme.coverKey) : undefined;
  const strip = theme?.strip;
  const artSrc = strip?.src ?? cover?.src;
  const focus = strip ? { size: strip.size, position: strip.position } : DEFAULT_FOCUS;
  const rank = !hasAccount ? null : seasonLoading ? '…' : seasonRank ?? 'Sem pontos';
  const ref = useRef<HTMLButtonElement>(null);
  // The season art reaches behind the top bar (photo, coins, bell): the strip learns how tall that bar is.
  useLayoutEffect(() => {
    const header = document.querySelector('header');
    const strip = ref.current;
    if (!header || !strip) return;
    const apply = () => strip.style.setProperty('--hm-header-h', `${header.getBoundingClientRect().height}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return (
    <button type="button" ref={ref} className="hm-season" onClick={onClick} aria-label={`Temporada ${season}, ${seasonDays > 0 ? `${seasonDays} dias restantes` : 'encerrada'}${hasAccount ? `, ranking ${seasonRank ?? 'sem pontos'}${seasonPoints !== null ? `, ${seasonPoints.toLocaleString('pt-BR')} pontos` : ''}` : ', ranking exige conta'}`}>
      {/* Fixed to the viewport, including while changing tabs. */}
      {artSrc ? <span className="hm-season__art" aria-hidden="true" style={{ backgroundImage: `url("${artSrc}")`, backgroundSize: focus.size, backgroundPosition: focus.position }} /> : null}
      <span className="hm-season__text">
        {theme
          ? <img className="hm-season__wordmark" src={theme.wordmark.src} width={theme.wordmark.width} height={theme.wordmark.height} alt={`Temporada ${season}`} draggable={false} />
          : <span className="hm-display hm-season__title">Temporada {season}</span>}
        <span className="hm-season__sub">
          <span>{seasonDays > 0 ? `Restam ${seasonDays} ${seasonDays === 1 ? 'dia' : 'dias'}` : 'Encerrada'}</span>
          <span className="hm-season__rank">
            Ranking {rank === null ? <Lock size={12} aria-hidden="true" className="text-[var(--ui-brand-strong)]" /> : <b>{rank}</b>}
          </span>
          {hasAccount && !seasonLoading && seasonPoints !== null ? <span className="hm-season__rank"><b>{seasonPoints.toLocaleString('pt-BR')}</b> pts</span> : null}
        </span>
      </span>
    </button>
  );
}

/** The events row: the main event is the wide call (its art fills the plate), the mini-events a narrower plate beside it with the count. Without a main event, or without an account, one plate. */
export function EventRow({ hasAccount, mainEvent, activeEvents, onMain, onMini, keys }: Pick<HomeMobileProps, 'hasAccount' | 'mainEvent' | 'activeEvents'> & { onMain: () => void; onMini: () => void; /** PC: atalhos de teclado mostrados em cada placa. */ keys?: { main?: ReactNode; mini?: ReactNode } }) {
  const focus = (mainEvent && EVENT_ART_FOCUS[mainEvent.id]) || DEFAULT_FOCUS;
  const days = mainEvent ? daysUntil(mainEvent.endsAt) : 0;
  if (mainEvent) {
    return (
      <div className="hm-event-row">
        <button type="button" className="ui-plaque hm-event hm-event--main" onClick={onMain}>
          <span className="ui-plaque__clip">
            <span className="hm-event__art" aria-hidden="true" style={{ backgroundImage: `url("${mainEvent.homeCardImage}")`, backgroundSize: focus.size, backgroundPosition: focus.position }} />
          </span>
          <span className="hm-event__body">
            <span className="hm-kicker">Evento principal</span>
            <span className="hm-display hm-event__title">{mainEvent.name}</span>
            <span className="hm-event__meta">
              {!hasAccount ? <Lock size={12} aria-hidden="true" /> : null}
              <span className="hm-event__go">{days > 0 ? `Restam ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Ver evento'}<ChevronRight size={12} strokeWidth={2.6} aria-hidden="true" /></span>
            </span>
          </span>
          {mainEvent && EVENT_FRAME[mainEvent.id] ? <EventFrame corners={EVENT_FRAME[mainEvent.id].corners} rich={EVENT_FRAME[mainEvent.id]} /> : null}
          {!hasAccount ? <span className="sr-only">(precisa de conta)</span> : null}
          {keys?.main}
        </button>
        <button type="button" className="ui-plaque hm-event hm-event--mini" onClick={onMini} aria-label={!hasAccount ? 'Mini-eventos, precisa de conta' : `Mini-eventos${activeEvents === null ? '' : `, ${activeEvents} ativos`}`}>
          <span className="ui-plaque__clip">
            <span className="hm-event__gift" aria-hidden="true"><ObjIcon name="presente" size={132} /></span>
          </span>
          <span className="hm-event__body">
            <span className="hm-display hm-event__count">{!hasAccount ? <Lock size={20} aria-hidden="true" /> : activeEvents ?? '…'}</span>
            <span className="hm-kicker">Mini-eventos</span>
          </span>
          <EventFrame corners={MINI_FRAME} />
          {keys?.mini}
        </button>
      </div>
    );
  }
  const title = !hasAccount ? 'Desafios' : activeEvents ? `${activeEvents} ${activeEvents === 1 ? 'ativo' : 'ativos'}` : 'Nenhum ativo';
  const meta = !hasAccount ? 'Com conta' : 'Ver desafios';
  return (
    <div className="hm-event-row">
      <button type="button" className="ui-plaque hm-event" onClick={onMain}>
        <span className="ui-plaque__clip"><span className="hm-event__object" aria-hidden="true"><ObjIcon name="trofeu" size={58} className={cn(!hasAccount && 'opacity-60')} /></span></span>
        <span className="hm-event__body">
          <span className="hm-kicker">Eventos</span>
          <span className="hm-display hm-event__title">{title}</span>
          <span className="hm-event__meta">
            {!hasAccount ? <Lock size={12} aria-hidden="true" /> : null}
            <span className="hm-event__go">{meta}{hasAccount ? <ChevronRight size={12} strokeWidth={2.6} aria-hidden="true" /> : null}</span>
          </span>
        </span>
        {!hasAccount ? <span className="sr-only">(precisa de conta)</span> : null}
        {keys?.main}
      </button>
    </div>
  );
}

/** Today's daily packs, one image per pack (the streak multiplier), overlapped like a small fan. */
export function DailyPacks({ tier, count }: { tier: string; count: number }) {
  const n = Math.min(Math.max(count, 1), 4);
  return (
    <span className="hm-packs" data-count={n} aria-label={n > 1 ? `${n} pacotes` : undefined}>
      {Array.from({ length: n }, (_, index) => <img key={index} src={`/packs/${tier}.webp`} alt="" draggable={false} />)}
    </span>
  );
}

/** A shortcut at the sides of the stage: a loose object with its name under it, no box. */
function SideButton({ icon, art, label, badge = 0, badgeText, dot = false, gold = false, idle = false, locked = false, onClick }: {
  icon?: UiObject; art?: ReactNode; label: string; badge?: number; /** Spoken form of the badge; the default is "novidade(s)". */ badgeText?: (count: number) => string; dot?: boolean; gold?: boolean; idle?: boolean; locked?: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={cn('hm-side-btn', idle && 'hm-side-btn--idle', gold && 'hm-side-btn--gold')}>
      <span className="hm-side-btn__icon">
        {icon ? <ObjIcon name={icon} size={44} /> : art}
        {badge > 0 ? <b className="hm-badge" aria-hidden="true">{badge > 9 ? '9+' : badge}</b> : null}
        {dot ? <i className="hm-side-btn__dot" aria-hidden="true" /> : null}
      </span>
      <span className="hm-side-btn__label">{label}</span>
      {badge > 0 ? <i className="sr-only">({badgeText ? badgeText(badge) : `${badge} ${badge === 1 ? 'novidade' : 'novidades'}`})</i> : null}
      {locked ? <><Lock size={11} aria-hidden="true" className="hm-lock" /><i className="sr-only">(precisa de conta)</i></> : null}
    </button>
  );
}

export default function HomeMobile(props: HomeMobileProps) {
  const { active, hasAccount, savedCampaign, stageLabel, busy } = props;
  const { requireAccount } = useAccountGate();
  const { album } = useAlbum();
  const inventoryNewCount = hasAccount ? album?.inventoryNewCount ?? 0 : 0;
  const { dispatch } = props;
  const { account } = useAccount();
  const newsCount = usePatchNotesUnseen(account?.id ?? GUEST_SCOPE, account?.createdAt).length;
  // Prêmios de conquista esperando resgate: a mesma bolinha vermelha do Inventário.
  const { peekOwnAchievements, getOwnAchievements } = useAccount();
  const [rewardsToClaim, setRewardsToClaim] = useState(0);
  useEffect(() => {
    if (!account || !props.active) return undefined;
    let current = true;
    const count = (payload: AchievementsPayload) => achievementRewards(payload).filter(reward => !reward.claimed).length;
    const cached = peekOwnAchievements();
    if (cached) setRewardsToClaim(count(cached));
    void getOwnAchievements().then(payload => { if (current) setRewardsToClaim(count(payload)); }).catch(() => undefined);
    return () => { current = false; };
  }, [account?.id, props.active, getOwnAchievements, peekOwnAchievements]);
  // With an account the action runs; without one the locked area asks for an account first.
  const gated = (feature: AccountGateFeature, action: () => void) => (hasAccount ? action : () => requireAccount(feature));
  const difficultyName = savedCampaign?.difficulty ? DIFFICULTY_LEVELS.find(level => level.id === savedCampaign.difficulty)?.name : null;

  // The home never scrolls: it takes exactly what is left of the screen under whatever sits above it (the bar).
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const lastHeight = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (!active) return undefined;
    const fit = (sync = false) => {
      const box = rootRef.current?.getBoundingClientRect();
      if (!box?.width) return;
      const next = Math.max(0, Math.round(window.innerHeight - box.top + window.scrollY));
      if (next === lastHeight.current) return;
      lastHeight.current = next;
      if (sync) flushSync(() => setHeight(next));
      else setHeight(next);
    };
    const resize = () => fit();
    document.documentElement.classList.add('home-fit');
    // Reuse the mounted Home's height. The observer can verify it after layout.
    if (lastHeight.current === null) fit();
    window.addEventListener('resize', resize);
    const observer = new ResizeObserver(() => fit(true));
    if (rootRef.current) observer.observe(rootRef.current);
    observer.observe(document.body);
    return () => { document.documentElement.classList.remove('home-fit'); window.removeEventListener('resize', resize); observer.disconnect(); };
  }, [active]);

  // The hero changes (crest or Única cards), the scene is the same: the pitch, its centre spot, the vignette and the contact shadow.
  const [stageRef, size] = useFitSize(84, savedCampaign ? 200 : 230);
  const [stageLabelMain, stageLabelSub] = (stageLabel ?? '').split(' · ');
  // "Fase de liga · Rodada 4" becomes the label "Fase de liga" and the value "Rodada 4". Without a point ("Mata-mata"), the label is "Momento".
  const stageKicker = stageLabelSub ? stageLabelMain : 'Momento';
  const stageValue = stageLabelSub ?? stageLabelMain;
  const locked = !hasAccount;

  return (
    <div ref={rootRef} style={height === null ? undefined : { height }} className="hm-root">
      <h1 className="sr-only">UCL Immortals — início</h1>

      <SeasonStrip hasAccount={hasAccount} season={props.season} seasonDays={props.seasonDays} seasonRank={props.seasonRank} seasonPoints={props.seasonPoints} seasonLoading={props.seasonLoading} onClick={gated(HOME_LOCKED_FEATURES.season, props.onSeason)} />
      <div className="hm-event-wrap">
        <EventRow hasAccount={hasAccount} mainEvent={props.mainEvent} activeEvents={props.activeEvents} onMain={gated(HOME_LOCKED_FEATURES.events, props.onEvents)} onMini={gated(HOME_LOCKED_FEATURES.events, props.onMiniEvents)} />
      </div>

      <section ref={stageRef} aria-label={savedCampaign ? 'Sua campanha' : 'Modo solo'} className="hm-stage">
        <nav className="hm-side hm-side--left" aria-label="Atalhos">
          <SideButton icon="trofeu" label="Conquistas" badge={hasAccount ? rewardsToClaim : 0} badgeText={count => `${count} ${count === 1 ? 'prêmio para resgatar' : 'prêmios para resgatar'}`} locked={locked} onClick={gated(HOME_LOCKED_FEATURES.achievements, props.onAchievements)} />
          <SideButton icon="historico" label="Histórico" locked={locked} onClick={gated(HOME_LOCKED_FEATURES.history, props.onHistory)} />
          {/* Novidades não pede conta: o visitante lê as notas igual. */}
          <SideButton art={<img src="/objects/novidades.webp" alt="" draggable={false} className="hm-side-btn__object" />} label="Novidades" badge={newsCount} onClick={() => dispatch({ type: 'SET_PHASE', phase: 'novidades' })} />
        </nav>
        <div className={cn('hm-hero', !savedCampaign && 'hm-hero--fan')} style={{ width: size, height: size, '--s': `${size}px` } as CSSProperties}>
          <img className="hm-scene" src={STADIUM_URL} alt="" aria-hidden="true" decoding="async" />
          <i className="hm-vignette" aria-hidden="true" />
          <i className="hm-shadow" aria-hidden="true" />
          {savedCampaign
            ? <Crest crestId={savedCampaign.crestId ?? null} name={savedCampaign.teamName || undefined} size={size} />
            : <div className="hm-hero__fan">{props.cardFan}</div>}
          {hasAccount ? <AmuletChips /> : null}
        </div>
        <nav className="hm-side hm-side--right" aria-label="Recompensa e inventário">
          {hasAccount ? (
            <DailyRewardsHomeButton renderTrigger={info => (
              <SideButton
                art={<DailyPacks tier={info.rewardTier && PACK_TIERS.has(info.rewardTier) ? info.rewardTier : 'gold'} count={info.available ? info.quantity ?? 1 : 1} />}
                label={info.loading ? 'Recompensa' : info.available ? `Dia ${info.streakDay ?? 1}` : 'Resgatada'}
                dot={info.available} gold={info.available} idle={!info.loading && !info.available}
                onClick={info.open}
              />
            )} />
          ) : (
            <SideButton art={<img src="/packs/gold.webp" alt="" draggable={false} className="hm-side-btn__pack" />} label="Grátis" locked onClick={gated(HOME_LOCKED_FEATURES.dailyRewards, () => undefined)} />
          )}
          <SideButton icon="bau" label="Inventário" badge={inventoryNewCount} locked={locked} onClick={gated(GUEST_TAB_FEATURES.inventory, props.onInventory)} />
          {/* O Guia não pede conta: o visitante usa igual. */}
          <SideButton art={<img src="/objects/comojogar.webp" alt="" draggable={false} className="hm-side-btn__object" />} label="Guia" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'como_jogar' })} />
        </nav>
      </section>

      {savedCampaign ? (
        <section className="hm-title" aria-label="Sua campanha">
          <div className="hm-title__kicker">
            <i className="ui-rule" aria-hidden="true" />
            <span className="hm-kicker">{savedCampaign?.custom ? 'Campanha personalizada' : 'Sua campanha'}</span>
            <i className="ui-rule" aria-hidden="true" style={{ transform: 'scaleX(-1)' }} />
          </div>
          <h2 className="hm-display ui-silver hm-title__name">{savedCampaign.teamName || 'Seu time'}</h2>
          <div className="ui-plaque ui-plaque--slant hm-info">
            {stageValue ? (
              <span>
                <ObjIcon name="trofeu" size={22} />
                <span><small>{stageKicker}</small><b>{stageValue}</b></span>
              </span>
            ) : null}
            {difficultyName ? (
              <span>
                <DifficultyEmblem difficulty={savedCampaign.difficulty} size={22} />
                <span><small>Dificuldade</small><b className="hm-gold">{difficultyName}</b></span>
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="hm-actions">
        {savedCampaign ? (
          <>
            <Button intent="primary" size="large" block className="hm-cta" onClick={props.onContinue} disabled={busy}>
              Continuar
            </Button>
            <div className="hm-cta-row">
              <Button intent="secondary" className="hm-cta--quiet" onClick={props.onNewCampaign} disabled={busy}>Nova campanha</Button>
              <Button intent="secondary" className="hm-cta--quiet" onClick={props.onRemoveCampaign} disabled={busy}>Remover campanha</Button>
            </div>
          </>
        ) : (
          <>
            <Button intent="primary" size="large" block className="hm-cta" onClick={props.onPlaySolo} disabled={busy}>
              Jogar solo
            </Button>
            <div className="hm-cta-row">
              <Button intent="secondary" className="hm-cta--quiet" onClick={props.onOnline} disabled={busy}>Multiplayer</Button>
              <Button intent="secondary" className="hm-cta--quiet" onClick={props.onCustom} disabled={busy}>Personalizado</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
