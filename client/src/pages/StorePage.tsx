import { memo, useEffect, useLayoutEffect, useState, type Dispatch, type ReactNode } from 'react';
import type { GameAction } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import AlbumPackShop from '../components/store/AlbumPackShop';
import AmuletShop from '../components/store/AmuletShop';
import BannerShop from '../components/store/BannerShop';
import AppearanceShop from '../components/store/AppearanceShop';
import AccountCoinBalance from '../components/account/AccountCoinBalance';
import { AppShell, Button, PageContainer, SectionHeader, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';

type StoreCategory = 'packs' | 'banners' | 'customization';

function StoreCategoryTab({ value, title, description, children, showDivider = true }: {
  value: StoreCategory;
  title: string;
  description: string;
  children: ReactNode;
  showDivider?: boolean;
}) {
  return (
    <TabPanel value={value} className="space-y-4 pt-4">
      <SectionHeader level="section" title={title} description={description} className={`mb-0 pb-4 ${showDivider ? 'border-b border-[var(--ui-line-subtle)]' : ''}`} />
      {children}
    </TabPanel>
  );
}

/** The account-wide store. All purchases use the same account coin balance. */
function StorePage({ active, openAmulets, dispatch }: { active: boolean; openAmulets: boolean; dispatch: Dispatch<GameAction> }) {
  const { account, loading: accountLoading } = useAccount();
  const { album, loading: albumLoading, error: albumError, refresh, refreshIfStale } = useAlbum();
  const [category, setCategory] = useState<StoreCategory>('packs');
  const [packsView, setPacksView] = useState<'packs' | 'amulets'>(openAmulets ? 'amulets' : 'packs');
  const accountId = account?.id ?? null;

  useEffect(() => {
    if (active && !accountLoading && !accountId) dispatch({ type: 'SET_PHASE', phase: 'menu' });
  }, [active, accountId, accountLoading, dispatch]);

  useEffect(() => {
    if (active && accountId) void refreshIfStale();
  }, [active, accountId, refreshIfStale]);

  useLayoutEffect(() => {
    if (active && openAmulets) { setCategory('packs'); setPacksView('amulets'); }
  }, [active, openAmulets]);

  return (
    <AppShell>
      <PageContainer data-tab-slide-content wide className="space-y-4 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <SectionHeader
          title="Loja"
          actions={album ? (
            <span className="contents xl:hidden"><AccountCoinBalance value={album.coins} /></span>
          ) : undefined}
        />

        {!account || albumLoading ? (
          <Skeleton className="h-72 w-full rounded-2xl" aria-label="Carregando loja" />
        ) : albumError && !album ? (
          <StatusBanner tone="danger" title="Não foi possível carregar o saldo da conta">
            {albumError}{' '}
            <Button type="button" intent="secondary" size="small" onClick={() => void refresh()} className="ml-1">Tentar novamente</Button>
          </StatusBanner>
        ) : !album ? (
          <Skeleton className="h-72 w-full rounded-2xl" aria-label="Carregando loja" />
        ) : (
          <>
          {albumError ? <StatusBanner tone="warning" title="Exibindo os últimos dados salvos">
            {albumError}{' '}
            <Button type="button" intent="secondary" size="small" onClick={() => void refresh()} className="ml-1">Tentar novamente</Button>
          </StatusBanner> : null}
          <Tabs value={category} onValueChange={value => setCategory(value as StoreCategory)} className="ui-tabs-root--side">
            <TabList aria-label="Categorias da loja" className="ui-tabs--equal ui-tabs--side">
              <Tab value="packs">Itens</Tab>
              <Tab value="banners">Banners</Tab>
              <Tab value="customization">Cosméticos</Tab>
            </TabList>

            <TabPanel value="packs" className="pt-4">
              <Tabs value={packsView} onValueChange={value => setPacksView(value as 'packs' | 'amulets')}>
                <TabList aria-label="Tipo de item" className="ui-tabs--equal">
                  <Tab value="packs">Pacotes</Tab>
                  <Tab value="amulets">Amuletos</Tab>
                </TabList>
                <TabPanel value="packs" className="space-y-4 pt-4">
                  <SectionHeader level="section" title="Pacotes de cartas" description="Confira o conteúdo e as chances de cada pacote. Os pacotes comprados ficam no Inventário." className="mb-0 pb-4" />
                  <AlbumPackShop active={active} />
                </TabPanel>
                <TabPanel value="amulets" className="space-y-4 pt-4">
                  <SectionHeader level="section" title="Amuletos" description="Aplique até dois no Inventário antes de terminar uma competição e ganhe mais com ela." className="mb-0 pb-4" />
                  {active ? <AmuletShop /> : null}
                </TabPanel>
              </Tabs>
            </TabPanel>

            <StoreCategoryTab value="banners" title="Banners" description="Confira os banners disponíveis e as cartas que podem sair no sorteio.">
              {active ? <BannerShop /> : null}
            </StoreCategoryTab>

            <StoreCategoryTab value="customization" title="Cosméticos" description="Itens para personalizar o seu perfil e os seus jogos.">
              {active ? <AppearanceShop /> : null}
            </StoreCategoryTab>
          </Tabs>
          </>
        )}
      </PageContainer>
    </AppShell>
  );
}

export default memo(StorePage);
