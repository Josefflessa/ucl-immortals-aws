// UCL Immortals — home on a phone (below the lg breakpoint, signed in).
// One screen with the same pieces as the wide dashboard, arranged like a mobile card game's lobby: the season and
// the two "something to collect" cards on top, the campaign as the centre stage between four shortcuts, the main
// action under it, and the tab bar below. The top bar (avatar, coins, bell, sound) is the shared AccountHeader.

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Backpack, CalendarDays, Gift, History, Lock, Medal, Play, Plus, Trophy, Users } from 'lucide-react';
import { DIFFICULTY_LEVELS } from '@shared/game/gameData';
import type { MainEventDefinition } from '@shared/game/mainEvents';
import type { SavedSoloCampaign } from '../../contexts/GameContext';
import DailyRewardsHomeButton from '../account/DailyRewards';
import { GUEST_TAB_FEATURES, HOME_LOCKED_FEATURES, useAccountGate, type AccountGateFeature } from '../account/AccountGate';
import { useAlbum } from '../../contexts/AlbumContext';
import Crest from '../game/Crest';
import DifficultyEmblem from '../game/DifficultyEmblem';
import { Button } from '../../design-system';
import { cn } from '../../lib/utils';


const STADIUM_URL = '/stadiums/home-night.webp';
const PACK_TIERS = new Set(['bronze', 'silver', 'gold', 'legendary', 'immortal']);

export interface HomeMobileProps {
  active: boolean;
  /** Without an account the same screen shows, with the account areas locked. */
  hasAccount: boolean;
  busy: boolean;
  savedCampaign: SavedSoloCampaign | null;
  stageLabel: string | null;
  season: number;
  seasonDays: number;
  seasonValue: string;
  /** Null when the player has no score to show (no points yet, or a private profile). */
  seasonPoints: number | null;
  seasonLoading: boolean;
  /** The fan of the day's Única cards, shown on the stage while there is no saved campaign. */
  cardFan: ReactNode;
  activeEvents: number | null;
  mainEvent: MainEventDefinition | null;
  onContinue: () => void;
  onNewCampaign: () => void;
  onPlaySolo: () => void;
  onOnline: () => void;
  onInventory: () => void;
  onAchievements: () => void;
  onEvents: () => void;
  onRankings: () => void;
  onHistory: () => void;
}

/** The stage's own backdrop: the night stadium photo, darkened toward the bottom where the buttons sit, with a warm glow behind the cards. */
function StageBackdrop() {
  return (
    <>
      <img src={STADIUM_URL} alt="" aria-hidden="true" decoding="async" className="pointer-events-none absolute inset-0 -z-20 size-full object-cover" style={{ objectPosition: '30% 40%' }} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'radial-gradient(70% 55% at 50% 38%, var(--ui-brand-soft), transparent 70%), linear-gradient(180deg, color-mix(in srgb, var(--ui-bg) 35%, transparent) 0%, color-mix(in srgb, var(--ui-bg) 72%, transparent) 55%, color-mix(in srgb, var(--ui-bg) 94%, transparent) 100%)' }} />
    </>
  );
}

/** A status card: label and value grouped on the left, with art centered at the right. */
function StatusTile({ label, value, detail, highlight = false, loading = false, art, backgroundImage, locked = false, onClick }: {
  label: string; value: ReactNode; detail?: ReactNode; highlight?: boolean; loading?: boolean; art?: ReactNode; backgroundImage?: string; locked?: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative isolate flex min-h-[4.5rem] min-w-0 flex-col justify-start overflow-hidden rounded-(--ui-radius-lg) border bg-[var(--ui-surface-1)] p-3 text-left transition-colors',
        detail && 'min-h-[5.5rem] [@media(max-height:760px)]:min-h-[5rem]',
        art && 'min-h-[5.5rem] [@media(max-height:760px)]:min-h-[5rem]',
        highlight ? 'border-[var(--ui-brand-line)] hover:border-[var(--ui-brand)]' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-line-strong)]',
      )}
      style={backgroundImage ? {
        backgroundImage: `linear-gradient(90deg, color-mix(in srgb, var(--ui-bg) 93%, transparent) 0%, color-mix(in srgb, var(--ui-bg) 77%, transparent) 55%, color-mix(in srgb, var(--ui-bg) 22%, transparent) 100%), url("${backgroundImage}")`,
        backgroundPosition: 'center, 100% 58%',
        backgroundSize: '100% 100%, auto 250%',
        backgroundRepeat: 'no-repeat, no-repeat',
      } : undefined}
    >
      {highlight ? <span aria-hidden="true" className="pointer-events-none absolute -right-6 top-1/2 -z-10 size-28 -translate-y-1/2 rounded-full bg-[var(--ui-brand-soft)] blur-xl" /> : null}
      {art ? <span aria-hidden="true" className="pointer-events-none absolute right-1 top-1/2 -z-10 grid -translate-y-1/2 place-items-center">{art}</span> : null}
      {locked ? <Lock size={13} aria-hidden="true" className="absolute right-2.5 top-2.5 text-[var(--ui-text-faint)]" /> : null}
      {locked ? <span className="sr-only">(precisa de conta)</span> : null}
      <span className={cn('ui-kicker block truncate', highlight ? '!text-[var(--ui-brand-strong)]' : '!text-[var(--ui-text-muted)]')}>{label}</span>
      {loading ? <span className="flex min-h-0 flex-1 items-center"><span className="ui-skeleton block h-9 w-20" /></span> : (
        <span className="flex min-h-0 min-w-0 flex-1 flex-col justify-center">
          <span className="block truncate font-display text-title-lg uppercase leading-[1.2] tracking-caps text-[var(--ui-text)]">{value}</span>
          {detail ? <span className="mt-0.5 block truncate text-label leading-ui-snug text-[var(--ui-text-soft)]">{detail}</span> : null}
        </span>
      )}
    </button>
  );
}

/** One of the three shortcuts under the actions: icon over its name, with a red count on the icon when something is new. */
function ShortcutButton({ icon, label, badge = 0, locked = false, onClick }: { icon: ReactNode; label: string; badge?: number; locked?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'relative flex h-14 [@media(max-height:760px)]:h-12 min-w-0 flex-col items-center justify-center gap-1.5 rounded-(--ui-radius-md) border transition-colors',
        'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-[var(--ui-text-soft)] hover:border-[var(--ui-line-strong)] hover:text-[var(--ui-text)]',
        locked && 'opacity-80',
      )}
    >
      <span aria-hidden="true" className="relative">
        {icon}
        {badge > 0 ? (
          <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--ui-surface-1)] bg-[var(--ui-danger)] px-1 text-micro font-bold leading-none tabular-nums text-white">
            {badge > 9 ? '9+' : badge}
          </span>
        ) : null}
      </span>
      {badge > 0 ? <span className="sr-only">({badge} {badge === 1 ? 'novidade' : 'novidades'})</span> : null}
      <span className="text-micro font-bold uppercase leading-none tracking-tight-caps text-[var(--ui-text-muted)]">{label}</span>
      {locked ? <Lock size={11} aria-hidden="true" className="absolute right-1.5 top-1.5 text-[var(--ui-text-faint)]" /> : null}
      {locked ? <span className="sr-only">(precisa de conta)</span> : null}
    </button>
  );
}

export default function HomeMobile(props: HomeMobileProps) {
  const { active, hasAccount, savedCampaign, stageLabel, busy } = props;
  const { requireAccount } = useAccountGate();
  const { album } = useAlbum();
  const inventoryNewCount = hasAccount ? album?.inventoryNewCount ?? 0 : 0;
  // With an account the action runs; without one the locked tile asks for an account first.
  const gated = (feature: AccountGateFeature, action: () => void) => (hasAccount ? action : () => requireAccount(feature));
  const difficultyName = savedCampaign?.difficulty ? DIFFICULTY_LEVELS.find(level => level.id === savedCampaign.difficulty)?.name : null;
  // The home never scrolls: it takes exactly what is left of the screen under whatever sits above it (the bar, the weekend banner).
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const artRef = useRef<HTMLDivElement | null>(null);
  const [crestSize, setCrestSize] = useState(120);
  useLayoutEffect(() => {
    if (!active) return undefined;
    const fit = () => {
      const root = rootRef.current;
      if (!root?.getClientRects().length) return;
      const top = root.getBoundingClientRect().top;
      setHeight(Math.max(0, Math.round(window.innerHeight - top + window.scrollY)));
    };
    document.documentElement.classList.add('home-fit');
    fit();
    window.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    if (rootRef.current) observer.observe(rootRef.current);
    observer.observe(document.body);
    const art = artRef.current;
    const fitCrest = () => {
      if (!art?.getClientRects().length || art.clientHeight <= 0 || art.clientWidth <= 0) return;
      setCrestSize(Math.max(64, Math.min(176, Math.floor(Math.min(art.clientHeight, art.clientWidth) - 8))));
    };
    fitCrest();
    const artObserver = new ResizeObserver(fitCrest);
    if (art) artObserver.observe(art);
    return () => { artObserver.disconnect(); document.documentElement.classList.remove('home-fit'); window.removeEventListener('resize', fit); observer.disconnect(); };
  }, [active]);
  const seasonCountdown = props.seasonDays <= 0
    ? 'Temporada encerrada'
    : `Restam ${props.seasonDays} ${props.seasonDays === 1 ? 'dia' : 'dias'}`;

  return (
    <div ref={rootRef} style={height === null ? undefined : { height }} className="relative isolate flex min-h-[28rem] flex-col gap-2.5 overflow-hidden px-3 pb-[calc(61px+env(safe-area-inset-bottom)+0.75rem)] pt-1 lg:hidden">
      <h1 className="sr-only">UCL Immortals — início</h1>
      {/* Season: the standing and the points, one tap from the rankings. */}
      <button
        type="button"
        onClick={gated(HOME_LOCKED_FEATURES.rankings, props.onRankings)}
        className="flex items-center gap-3 rounded-(--ui-radius-lg) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] py-2 pl-3.5 pr-2 text-left transition-colors hover:border-[var(--ui-line-strong)]"
      >
        <span className="min-w-0 flex-1">
          <span className="ui-kicker block !text-[var(--ui-text-muted)]">Temporada {props.season} · {seasonCountdown}</span>
          {!hasAccount ? (
            <span className="mt-1.5 block truncate font-display text-heading uppercase leading-none tracking-caps text-[var(--ui-text)]">Ranking <span className="sr-only">(precisa de conta)</span></span>
          ) : props.seasonLoading ? <span className="ui-skeleton mt-1.5 block h-7 w-28" /> : <span className="mt-1.5 block truncate font-display text-heading uppercase leading-none tracking-caps text-[var(--ui-text)]">{props.seasonValue}</span>}
        </span>
        {!hasAccount ? (
          <Lock size={20} aria-hidden="true" className="mr-2 text-[var(--ui-text-faint)]" />
        ) : props.seasonPoints !== null ? (
          <span className="flex h-10 items-center gap-1.5 rounded-(--ui-radius-md) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] pl-2.5 pr-3 text-[var(--ui-brand-strong)]">
            <Trophy size={20} aria-hidden="true" />
            <b className="font-display text-heading font-normal leading-none tracking-caps tabular-nums">{props.seasonPoints.toLocaleString('pt-BR')}</b>
          </span>
        ) : <Trophy size={22} aria-hidden="true" className="mr-2 text-[var(--ui-text-faint)]" />}
      </button>

      {/* Two things to look at: today's reward and the events. */}
      <div className="grid grid-cols-2 gap-2">
        {hasAccount ? (
          <DailyRewardsHomeButton renderTrigger={info => (
            <StatusTile
              label="Recompensa" highlight={info.available} loading={info.loading} onClick={info.open}
              art={info.available && info.rewardTier && PACK_TIERS.has(info.rewardTier)
                ? <img src={`/packs/${info.rewardTier}.webp`} alt="" className="size-20 [@media(max-height:760px)]:size-16 translate-x-3 rotate-6 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]" />
                : <Gift size={56} strokeWidth={1.25} className="[@media(max-height:760px)]:size-12 -rotate-12 text-[var(--ui-text-faint)] opacity-30" />}
              value={info.available ? 'Disponível' : 'Resgatada'}
            />
          )} />
        ) : (
          <StatusTile
            label="Recompensa" locked onClick={gated(HOME_LOCKED_FEATURES.dailyRewards, () => undefined)}
            art={<Gift size={56} strokeWidth={1.25} className="[@media(max-height:760px)]:size-12 -rotate-12 text-[var(--ui-text-faint)] opacity-30" />}
            value="Grátis"
          />
        )}
        <StatusTile
          label={hasAccount && props.mainEvent ? 'Evento principal' : 'Eventos'} onClick={gated(HOME_LOCKED_FEATURES.events, props.onEvents)}
          locked={!hasAccount}
          loading={hasAccount && props.activeEvents === null && !props.mainEvent} highlight={hasAccount && (!!props.mainEvent || (props.activeEvents ?? 0) > 0)}
          backgroundImage={hasAccount ? props.mainEvent?.homeCardImage : undefined}
          detail={hasAccount && props.mainEvent ? props.activeEvents === null ? 'Mini-eventos da campanha' : `${props.activeEvents} mini-eventos ativos` : undefined}
          art={!hasAccount || !props.mainEvent ? <CalendarDays size={60} strokeWidth={1.25} className={cn('[@media(max-height:760px)]:size-12 -rotate-12', hasAccount && (props.activeEvents ?? 0) > 0 ? 'text-[var(--ui-brand-strong)] opacity-40' : 'text-[var(--ui-text-faint)] opacity-30')} /> : undefined}
          value={!hasAccount ? 'Desafios' : props.mainEvent?.name ?? (props.activeEvents ? `${props.activeEvents} ${props.activeEvents === 1 ? 'ativo' : 'ativos'}` : 'Nenhum')}
        />
      </div>

      {/* Stage: the campaign, full width. */}
      <section aria-label={savedCampaign ? 'Sua campanha' : 'Modo solo'} className="relative isolate min-h-0 flex-1 overflow-hidden rounded-(--ui-radius-xl) border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] shadow-[var(--ui-shadow-raised)]">
        <StageBackdrop />

        <div className="flex h-full flex-col items-center justify-end px-3 pb-4 pt-3 text-center">
          <div ref={artRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center px-0 pb-4 pt-1">
            {savedCampaign
              ? <div aria-hidden="true" className="drop-shadow-[0_12px_16px_rgba(0,0,0,0.6)]"><Crest crestId={savedCampaign.crestId ?? null} name={savedCampaign.teamName || undefined} size={crestSize} /></div>
              : props.cardFan}
          </div>

          {savedCampaign ? (
            <>
              <p className="ui-kicker !text-caption !text-[var(--ui-brand-strong)]">Sua campanha</p>
              <h2 className="mt-1.5 max-w-full break-words font-display text-display uppercase leading-[0.95] tracking-display text-[var(--ui-text)]">{savedCampaign.teamName || 'Seu time'}</h2>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {stageLabel ? <span className="inline-flex min-h-7 items-center rounded-(--ui-radius-pill) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-3 text-body-sm font-semibold text-[var(--ui-text-soft)]">{stageLabel}</span> : null}
                {difficultyName ? <span className="inline-flex min-h-7 items-center gap-1.5 rounded-(--ui-radius-pill) border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-3 text-body-sm font-semibold text-[var(--ui-text-soft)]"><DifficultyEmblem difficulty={savedCampaign.difficulty} size={18} />{difficultyName}</span> : null}
              </div>
            </>
          ) : null}
          <div className={cn('grid w-full gap-2', savedCampaign && 'mt-3')}>
            {savedCampaign ? (
            <>
              <Button intent="primary" size="large" block onClick={props.onContinue} disabled={busy}><Play size={18} fill="currentColor" aria-hidden="true" /> CONTINUAR</Button>
              <Button intent="secondary" block onClick={props.onNewCampaign} disabled={busy} className="min-h-11"><Plus size={16} aria-hidden="true" /> Nova campanha</Button>
            </>
          ) : (
            <>
              <Button intent="primary" size="large" block onClick={props.onPlaySolo} disabled={busy}><Play size={18} fill="currentColor" aria-hidden="true" /> JOGAR SOLO</Button>
              <Button intent="secondary" block onClick={props.onOnline} disabled={busy} className="min-h-11"><Users size={16} aria-hidden="true" /> JOGAR MULTIPLAYER</Button>
            </>
          )}
          </div>
        </div>
      </section>

      {/* Where else to go. The album is a tab of the bar below; the inventory is here. */}
      <div className="grid grid-cols-3 gap-2">
        <ShortcutButton icon={<Medal size={20} />} label="Conquistas" locked={!hasAccount} onClick={gated(HOME_LOCKED_FEATURES.achievements, props.onAchievements)} />
        <ShortcutButton icon={<Backpack size={22} />} label="Inventário" badge={inventoryNewCount} locked={!hasAccount} onClick={gated(GUEST_TAB_FEATURES.inventory, props.onInventory)} />
        <ShortcutButton icon={<History size={20} />} label="Histórico" locked={!hasAccount} onClick={gated(HOME_LOCKED_FEATURES.history, props.onHistory)} />
      </div>
    </div>
  );
}
