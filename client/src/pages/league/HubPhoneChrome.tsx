// The hub's chrome on a phone: a slim header that always shows where the competition stands (stage, round,
// position, balance, exit), a bottom bar with the five destinations, and a row of segments for the groups
// that hold more than one screen. The grouping lives in hubNavigation.ts.
import { ArrowLeft, CalendarDays, ChartColumn, GitBranch, ListOrdered, Shield, ShoppingBag, Swords, type LucideIcon } from 'lucide-react';
import { DIFFICULTY_LEVELS } from '@shared/game/gameData';
import DifficultyEmblem from '../../components/game/DifficultyEmblem';
import CompetitionExitControl from '../../components/game/CompetitionExitControl';
import MissionQuickSummary from '../../components/game/MissionQuickSummary';
import CreditsWallet from '../../components/game/CreditsWallet';
import { Button, Tab, TabList, Tabs } from '../../design-system';
import { cn } from '../../lib/utils';
import { hubGroupEntry, hubGroupOf, hubGroupSegments, hubNavItems, type HubGroup, type HubTab } from './hubNavigation';
import type { LeagueHub } from './useLeagueHub';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

/** Height the bottom bar takes (plus the home-indicator inset): pinned bars and the page padding read it. */
export const HUB_NAV_HEIGHT = 'calc(var(--ui-bottom-nav-h) + env(safe-area-inset-bottom))';

/** `wide` is the desktop version (1280px and up): the same row, aligned with the page content instead of the screen edges. */
export function HubTopRow({ hub, wide = false, className }: { hub: LeagueHub; wide?: boolean; className?: string }) {
  const { state, isKnockout, isGroupStage, knockoutLabel, leagueRound, leagueRounds } = hub;
  const difficultyName = DIFFICULTY_LEVELS.find(level => level.id === state.difficulty)?.name ?? state.difficulty;
  const kicker = isKnockout ? 'Mata-mata' : isGroupStage ? 'Fase de grupos' : 'Fase de liga';
  const title = isKnockout ? knockoutLabel : `Rodada ${leagueRound} de ${leagueRounds}`;
  return (
    <header
      className={cn('sticky top-0 z-(--ui-z-sticky) grid min-h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg-raised)]/95 px-4', wide && 'min-h-[68px] gap-8', className)}
      style={wide ? { paddingInline: 'max(var(--ui-gutter), calc((100% - var(--ui-content-max)) / 2 + var(--ui-gutter)))' } : { paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="min-w-0">
        <div className={cn('truncate text-[11px] font-bold uppercase leading-none tracking-[0.14em] text-[var(--ui-text-faint)]', wide && 'text-[13px]')} style={GAME}>{kicker}</div>
        <h1 className={cn('mt-1 whitespace-nowrap font-display text-xl uppercase leading-none tracking-caps text-[var(--ui-text)]', wide && 'text-3xl')}>{title}</h1>
      </div>
      {/* The balance sits in the middle: it is the number you look at most. */}
      <CreditsWallet points={state.points} wide={wide} />
      <div className={cn('flex min-w-0 items-center gap-2', wide && 'gap-4 [&_button]:min-h-11 [&_button]:px-5 [&_button]:text-sm [&_button_span]:inline')}>
        <div className="flex flex-1 items-center justify-center gap-1 leading-none" style={GAME} aria-label={`Dificuldade ${difficultyName}`}>
          <DifficultyEmblem difficulty={state.difficulty} size={wide ? 40 : 28} />
          <span className={cn('text-[12px] font-black text-[var(--ui-brand-strong)]', wide && 'text-[16px]')}>{difficultyName}</span>
        </div>
        <CompetitionExitControl />
      </div>
    </header>
  );
}

const ICONS: Record<HubGroup, LucideIcon> = {
  round: CalendarDays,
  table: ListOrdered,
  club: Shield,
  shop: ShoppingBag,
  stats: ChartColumn,
};

/** `inline` is the desktop version: the same five destinations as a bar in the page flow, under the header, instead of pinned to the bottom. */
export function HubBottomNav({ hub, inline = false, className }: { hub: LeagueHub; inline?: boolean; className?: string }) {
  const { activeTab, setActiveTab, setClassificationSubTab, setStatsSubTab, setResultsSubTab, setSelectedHistoryKey, isKnockout, hasLeagueClassification, online, areas } = hub;
  const format = { isKnockout, hasLeagueClassification, online, areas };
  const items = hubNavItems(format);
  const current = hubGroupOf(activeTab);
  // A destination always opens on its own first screen: leaving it and coming back does not keep the segment you
  // were on (the history, the stats category, the market's tab). The same tap on the current destination goes back
  // to that first screen, and only when you are already on it scrolls to the top.
  const resetSubScreens = () => {
    setStatsSubTab('squad');
    setResultsSubTab('mine');
    setSelectedHistoryKey(null);
  };

  const go = (group: HubGroup) => {
    const entry = hubGroupEntry(group, format);
    if (group === current) {
      if (activeTab !== entry) { resetSubScreens(); setActiveTab(entry); }
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // The knockout's table destination is the bracket; with a league table behind it, that is a sub-view.
    if (group === 'table' && isKnockout && hasLeagueClassification) setClassificationSubTab('bracket');
    resetSubScreens();
    setActiveTab(entry);
  };

  return (
    <nav
      aria-label="Navegação da competição"
      className={cn('ui-bottom-nav', inline ? 'mx-auto mb-5 h-20 w-full max-w-4xl overflow-hidden rounded-(--ui-radius-lg) border' : 'fixed inset-x-0 bottom-0 z-(--ui-z-action-bar)', className)}
      style={inline ? undefined : { height: HUB_NAV_HEIGHT, paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {items.map(item => {
        const active = item.id === current;
        const Icon = item.id === 'round' && isKnockout ? Swords : item.id === 'table' && isKnockout ? GitBranch : ICONS[item.id];
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => go(item.id)}
            className={cn('ui-bottom-nav__item', inline && 'cursor-pointer hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] aria-[current=page]:hover:bg-[var(--ui-brand-soft)]')}
          >
            <Icon size={inline ? 26 : 22} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
            <span className="ui-bottom-nav__label" style={inline ? { ...GAME, fontSize: 13 } : GAME}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/** The segments of a group that holds several screens (the shop's three, statistics and history). */
export function HubGroupTabs({ hub }: { hub: LeagueHub }) {
  const { activeTab, setActiveTab, isKnockout, hasLeagueClassification, online, areas } = hub;
  const segments = hubGroupSegments(hubGroupOf(activeTab), { isKnockout, hasLeagueClassification, online, areas });
  // Missions are a side trip from the round (their strip turns into "Voltar"): no segment is the current one there.
  if (segments.length < 2 || activeTab === 'missions') return null;
  return (
    <Tabs value={activeTab} onValueChange={value => setActiveTab(value as HubTab)}>
      <TabList className="mb-4 ui-tabs--split-mobile xl:[&>.ui-tab]:min-h-12 xl:[&>.ui-tab]:text-sm">
        {segments.map(segment => (
          <Tab key={segment.id} value={segment.id}>
            {segment.label}
          </Tab>
        ))}
      </TabList>
    </Tabs>
  );
}

/**
 * The way back from a side trip (the missions): a bar pinned above the bottom navigation, the same one the round
 * uses for "Jogar rodada". It takes its own height in the page, so the last card is never hidden behind it.
 */
export function HubBackBar({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <div
        className="fixed inset-x-0 z-40 rounded-t-2xl border-t border-[var(--ui-line-subtle)] px-4 pt-3 shadow-[0_-10px_30px_rgba(0,0,0,0.45)]"
        style={{ bottom: 'var(--hub-nav-h, 0px)', paddingBottom: '0.75rem', background: 'rgba(8, 8, 16, 0.96)', backdropFilter: 'blur(14px)' }}
      >
        <Button intent="secondary" size="large" block onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />{label}</Button>
      </div>
    </>
  );
}

/** The missions strip as the foot of your own match card (it attaches to the card's edges). */
export function HubMissionsFooter({ hub }: { hub: LeagueHub }) {
  const { activeTab, setActiveTab, missionsOpen } = hub;
  if (!missionsOpen) return null;
  const open = activeTab === 'missions';
  return <MissionQuickSummary variant="footer" isOpen={open} onOpen={() => setActiveTab(open ? 'fixtures' : 'missions')} />;
}

/** The missions banner, big and on the round screen. Opens the missions; on them it turns into "Voltar". */
export function HubMissionsBanner({ hub }: { hub: LeagueHub }) {
  const { activeTab, setActiveTab, missionsOpen } = hub;
  if (!missionsOpen) return null;
  const open = activeTab === 'missions';
  return <MissionQuickSummary isOpen={open} onOpen={() => setActiveTab(open ? 'fixtures' : 'missions')} />;
}
