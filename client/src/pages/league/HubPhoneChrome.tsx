// The hub's chrome on a phone: a slim header that always shows where the competition stands (stage, round,
// position, balance, exit), a bottom bar with the five destinations, and a row of segments for the groups
// that hold more than one screen. The grouping lives in hubNavigation.ts.
import { useRef } from 'react';
import { CalendarDays, GitBranch, ListOrdered, MoreHorizontal, Shield, ShoppingBag, Swords, type LucideIcon } from 'lucide-react';
import { DIFFICULTY_LEVELS } from '@shared/game/gameData';
import DifficultyEmblem from '../../components/game/DifficultyEmblem';
import CompetitionExitControl from '../../components/game/CompetitionExitControl';
import MissionQuickSummary from '../../components/game/MissionQuickSummary';
import CreditsWallet from '../../components/game/CreditsWallet';
import { Tab, TabList, Tabs } from '../../design-system';
import { cn } from '../../lib/utils';
import { hubGroupEntry, hubGroupOf, hubGroupSegments, hubNavItems, type HubGroup, type HubTab } from './hubNavigation';
import type { LeagueHub } from './useLeagueHub';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

/** Height the bottom bar takes (plus the home-indicator inset): pinned bars and the page padding read it. */
export const HUB_NAV_HEIGHT = 'calc(60px + env(safe-area-inset-bottom))';

export function HubTopRow({ hub }: { hub: LeagueHub }) {
  const { state, isKnockout, isGroupStage, knockoutLabel, leagueRound, leagueRounds } = hub;
  const difficultyName = DIFFICULTY_LEVELS.find(level => level.id === state.difficulty)?.name ?? state.difficulty;
  const kicker = isKnockout ? 'Mata-mata' : isGroupStage ? 'Fase de grupos' : 'Fase de liga';
  const title = isKnockout ? knockoutLabel : `Rodada ${leagueRound} de ${leagueRounds}`;
  return (
    <header className="sticky top-0 z-(--ui-z-sticky) grid min-h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg-raised)]/95 px-4 backdrop-blur" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="min-w-0">
        <div className="truncate text-[11px] font-bold uppercase leading-none tracking-[0.14em] text-[var(--ui-text-faint)]" style={GAME}>{kicker}</div>
        <h1 className="mt-1 whitespace-nowrap font-display text-xl uppercase leading-none tracking-caps text-[var(--ui-text)]">{title}</h1>
      </div>
      {/* The balance sits in the middle: it is the number you look at most. */}
      <CreditsWallet points={state.points} />
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex flex-1 items-center justify-center gap-1 leading-none" style={GAME} aria-label={`Dificuldade ${difficultyName}`}>
          <DifficultyEmblem difficulty={state.difficulty} size={28} />
          <span className="text-[12px] font-black text-[var(--ui-brand-strong)]">{difficultyName}</span>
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
  more: MoreHorizontal,
};

export function HubBottomNav({ hub }: { hub: LeagueHub }) {
  const { activeTab, setActiveTab, setClassificationSubTab, isKnockout, hasLeagueClassification } = hub;
  const format = { isKnockout, hasLeagueClassification };
  const items = hubNavItems(format);
  const current = hubGroupOf(activeTab);
  // Each destination reopens the screen you were on in it, so going to the shop and back does not lose your place.
  const lastTab = useRef<Partial<Record<HubGroup, HubTab>>>({});
  // Missions are a side trip from the round screen: leaving them and coming back lands on the round, not on them.
  if (activeTab !== 'missions') lastTab.current[current] = activeTab;

  const go = (group: HubGroup) => {
    if (group === current) {
      // The bar's own button closes the missions (like "Voltar"); on any other screen it scrolls to the top.
      if (activeTab === 'missions') setActiveTab(hubGroupEntry(group, format));
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // The knockout's table destination is the bracket; with a league table behind it, that is a sub-view.
    if (group === 'table' && isKnockout && hasLeagueClassification) setClassificationSubTab('bracket');
    setActiveTab(lastTab.current[group] ?? hubGroupEntry(group, format));
  };

  return (
    <nav aria-label="Navegação da competição" className="fixed inset-x-0 bottom-0 z-(--ui-z-action-bar) grid grid-cols-5 border-t border-[var(--ui-line-subtle)] bg-[var(--ui-bg-raised)]/97 backdrop-blur" style={{ height: HUB_NAV_HEIGHT, paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {items.map(item => {
        const active = item.id === current;
        const Icon = item.id === 'round' && isKnockout ? Swords : item.id === 'table' && isKnockout ? GitBranch : ICONS[item.id];
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => go(item.id)}
            className={cn('relative flex flex-col items-center justify-center gap-1 transition-colors', active ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)] active:text-[var(--ui-text)]')}
          >
            {active ? <span aria-hidden="true" className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-[var(--ui-brand)]" /> : null}
            <Icon size={22} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
            <span className="text-[11px] font-bold leading-none" style={GAME}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

/** The segments of a group that holds several screens (the shop's three, statistics and history). */
export function HubGroupTabs({ hub }: { hub: LeagueHub }) {
  const { activeTab, setActiveTab, isKnockout, hasLeagueClassification } = hub;
  const segments = hubGroupSegments(hubGroupOf(activeTab), { isKnockout, hasLeagueClassification });
  if (segments.length < 2) return null;
  return (
    <Tabs value={activeTab} onValueChange={value => setActiveTab(value as HubTab)}>
      <TabList className="mb-4 ui-tabs--split-mobile">
        {segments.map(segment => (
          <Tab key={segment.id} value={segment.id}>
            {segment.label}
          </Tab>
        ))}
      </TabList>
    </Tabs>
  );
}

/** The missions banner, big and on the round screen. Opens the missions; on them it turns into "Voltar". */
export function HubMissionsBanner({ hub }: { hub: LeagueHub }) {
  const { activeTab, setActiveTab } = hub;
  const open = activeTab === 'missions';
  return <MissionQuickSummary isOpen={open} onOpen={() => setActiveTab(open ? 'fixtures' : 'missions')} />;
}
