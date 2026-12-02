// UCL Immortals — League Phase Page
// Show standings, round-by-round fixtures, and results

import ClubHubTab from '../components/game/ClubHubTab';
import MarketTab from '../components/game/MarketTab';
import ShopTab from '../components/game/ShopTab';
import MissionsTab from '../components/game/MissionsTab';
import KnockoutTiesTab from '../components/game/KnockoutTiesTab';
import BracketTab from '../components/game/BracketTab';
import { ArrowLeft } from 'lucide-react';
import { AppShell, Button, PageContainer, Tab, TabList, Tabs } from '../design-system';
import { useLeagueHub } from './league/useLeagueHub';
import { HubHeader, HubSummary } from './league/HubHeader';
import FixturesTab from './league/FixturesTab';
import StandingsTab from './league/StandingsTab';
import StatsTab from './league/StatsTab';
import HistoryTab from './league/HistoryTab';
import HubModals from './league/HubModals';
import { HUB_NAV_HEIGHT, HubBackBar, HubBottomNav, HubGroupTabs, HubTopRow } from './league/HubPhoneChrome';
import { useIsPhone } from '../hooks/useIsPhone';
import { useEffect, type CSSProperties } from 'react';
import KnockoutDrawOverlay, { useKnockoutDraw } from '../components/game/KnockoutDrawOverlay';

export default function LeaguePage() {
  const hub = useLeagueHub();
  const knockoutDraw = useKnockoutDraw();
  const isPhone = useIsPhone();
  // Every screen of the hub opens at the top, whether it came from the bottom bar, a segment or a banner.
  useEffect(() => { window.scrollTo({ top: 0 }); }, [hub.activeTab]);
  const {
    activeTab, isKnockout, hasLeagueClassification, hasGroupStage,
    classificationSubTab, setClassificationSubTab,
  } = hub;
  // Desktop side column: the league table next to the round's matches. Other tabs need the full
  // width (squad, shop, stats…), and the knockout bracket is too wide for it (it has its own tab).
  const showAside = activeTab === 'fixtures' && !isKnockout;
  const botBonuses = hub.allTeams.flatMap(team => team.isBot && team.players[0]?.botEvolutionPercent !== undefined ? [team.players[0].botEvolutionPercent - 100] : []);
  const bonusMin = Math.min(...botBonuses), bonusMax = Math.max(...botBonuses);

  return (
    <AppShell className="flex flex-col" style={isPhone ? ({ '--hub-nav-h': HUB_NAV_HEIGHT, '--hub-safe': '0px' } as CSSProperties) : undefined}>
      {isPhone ? <HubTopRow hub={hub} /> : (
        <>
          {/* Desktop (1280px and up) uses the phone's header and five destinations, laid out for the width. The tablet range keeps the tabs. */}
          <div className="contents xl:hidden"><HubHeader hub={hub} /></div>
          <HubTopRow hub={hub} wide className="max-xl:hidden" />
        </>
      )}

      <PageContainer className={isPhone ? 'pt-3 pb-[calc(var(--hub-nav-h)+1rem)]' : 'pt-5 sm:pt-6'}>
        {isPhone ? <HubGroupTabs hub={hub} /> : (
          <>
            <div className="contents xl:hidden"><HubSummary hub={hub} /></div>
            <div className="max-xl:hidden">
              <HubBottomNav hub={hub} inline />
              <div className="mx-auto max-w-3xl"><HubGroupTabs hub={hub} /></div>
            </div>
          </>
        )}

        {/* Desktop: on the round tab, the matches on the left and the league table on the right.
            Mobile keeps the single column. */}
        <div className={showAside ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_var(--ui-rail-w,400px)]' : undefined}>
        <div className="min-w-0">

        {activeTab === 'fixtures' && botBonuses.length > 0 && (
          <div className="ui-panel mb-3 px-4 py-3 text-body-sm text-[var(--ui-text-soft)]">
            Evolução dos bots nesta fase: <b className="text-[var(--ui-text)]">+{bonusMin}{bonusMax !== bonusMin ? `% a +${bonusMax}` : ''}%</b> nos atributos e no Geral. O bônus já aparece nas cartas.
          </div>
        )}

        {/* Matches tab — knockout shows the bracket ties; league shows round fixtures */}
        {activeTab === 'fixtures' && isKnockout && <KnockoutTiesTab hub={hub} />}
        {activeTab === 'bracket' && isKnockout && !hasLeagueClassification && <BracketTab />}
        {activeTab === 'standings' && isKnockout && hasLeagueClassification && (
          <Tabs
            value={classificationSubTab}
            onValueChange={(value) => setClassificationSubTab(value as typeof classificationSubTab)}
          >
            <TabList className="mb-4 ui-tabs--split-mobile xl:mx-auto xl:max-w-3xl">
              <Tab value="league">{hasGroupStage ? 'FASE DE GRUPOS' : 'FASE DE LIGA'}</Tab>
              <Tab value="bracket">CHAVEAMENTO</Tab>
            </TabList>
          </Tabs>
        )}
        {activeTab === 'standings' && isKnockout && hasLeagueClassification && classificationSubTab === 'bracket' && (
          <BracketTab />
        )}
        {activeTab === 'fixtures' && !isKnockout && <FixturesTab hub={hub} />}

        <StandingsTab hub={hub} />

        <StatsTab hub={hub} />

        {/* Área do clube: time em campo + projetos estruturais. */}
        {activeTab === 'squad' && <ClubHubTab />}
        {activeTab === 'market' && <MarketTab />}

        {activeTab === 'shop' && <ShopTab />}
        {activeTab === 'missions' && (
          <>
            <Button intent="secondary" onClick={() => hub.setActiveTab('fixtures')} className="mb-4 max-xl:hidden xl:flex">
              <ArrowLeft size={16} aria-hidden="true" />Voltar
            </Button>
            <MissionsTab />
            {isPhone && <HubBackBar label="Voltar" onBack={() => hub.setActiveTab('fixtures')} />}
          </>
        )}

        {/* Results */}
        {activeTab === 'results' && <HistoryTab hub={hub} />}
        </div>

        {showAside && (
          <aside className="hidden lg:block lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto xl:top-20 xl:max-h-[calc(100dvh-6rem)]">
            <div className="ui-section-label mb-2">Classificação</div>
            <StandingsTab hub={hub} placement="aside" />
          </aside>
        )}
        </div>

      </PageContainer>

      {isPhone ? <HubBottomNav hub={hub} /> : null}

      <HubModals hub={hub} />

      {knockoutDraw.request ? <KnockoutDrawOverlay request={knockoutDraw.request} onDone={knockoutDraw.close} /> : null}

    </AppShell>
  );
}
