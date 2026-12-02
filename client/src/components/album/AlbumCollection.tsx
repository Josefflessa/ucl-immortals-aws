// The account's album page: its progress on top, then the account's cards ("Minhas cartas", with the
// spare copies), the club pages and the free card catalogue (which guests see alone). Packs and
// envelopes are opened in the account inventory.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, EmptyState, Metric, SectionHeader, Skeleton, Tab, TabList, TabPanel, Tabs } from '../../design-system';
import { useAlbum } from '../../contexts/AlbumContext';
import { useAccount } from '../../contexts/AccountContext';
import { cn } from '../../lib/utils';
import { albumProgress, CATALOG } from './albumData';
import AlbumBook from './AlbumBook';
import AlbumMyCards, { type MyCardsView } from './AlbumMyCards';

type AlbumTab = 'cards' | 'pages' | 'catalog';

export default function AlbumCollection({ catalog, initialTab = 'cards' }: { catalog: ReactNode; initialTab?: AlbumTab }) {
  const { album, loading, error, refresh, refreshIfStale } = useAlbum();
  const { eventCards } = useAccount();
  const [tab, setTab] = useState<AlbumTab>(initialTab);
  const [cardsView, setCardsView] = useState<MyCardsView>('all');

  // Pick up campaigns completed elsewhere without reloading an album fetched in the last 30s.
  useEffect(() => { void refreshIfStale(); }, [refreshIfStale]);

  const progress = useMemo(() => albumProgress(album, eventCards), [album?.stickers, eventCards]);
  const percent = progress.total ? Math.floor((progress.owned / progress.total) * 100) : 0;
  let spareCopies = 0;
  album?.stickers.forEach(sticker => { spareCopies += sticker.spare; });
  const showSpares = () => { setTab('cards'); setCardsView('spares'); };

  return (
    <>
      {/* Same header as the other account screens (achievements, events, history). */}
      <SectionHeader
        title="Álbum"
        actions={album ? (
          <span role="status" aria-label={`${progress.owned} de ${progress.total} cartas no álbum`} className={cn('font-display whitespace-nowrap text-[clamp(30px,5vw,46px)] font-normal leading-[0.98] tabular-nums', progress.owned > 0 ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')}>
            {progress.owned}<span className="text-[0.55em] text-[var(--ui-text-muted)]">/{progress.total}</span>
          </span>
        ) : undefined}
      />

      {!album ? (
        error ? (
          <EmptyState title="Não foi possível abrir o álbum" description={error} action={<Button intent="secondary" onClick={() => void refresh()}>Tentar de novo</Button>} />
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-busy={loading}>
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        )
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {/* A short label and a plain number. The explanation is dropped on a phone so the cards come into view. */}
            <Metric label="Progresso" className="min-w-0" value={<span className="tabular-nums">{percent}%</span>} detail={<span className="block max-sm:hidden">das cartas do álbum já conquistadas</span>} />
            <Metric label="Páginas" className="min-w-0" value={<span className="tabular-nums">{progress.pages}<span className="text-base text-[var(--ui-text-faint)]">/{CATALOG.pages.length}</span></span>} detail={<span className="block max-sm:hidden">com todas as cartas conquistadas</span>} />
            <button type="button" onClick={showSpares} aria-label={`Repetidas: ${spareCopies} ${spareCopies === 1 ? 'cópia' : 'cópias'} para aplicar ou vender. Ver repetidas`} className="min-w-0 rounded-[var(--ui-radius-lg)] text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]">
              <Metric label="Repetidas" className="h-full min-w-0 transition-colors hover:border-[var(--ui-line-strong)]" value={<span className="tabular-nums">{spareCopies}</span>} detail={<span className="block max-sm:hidden">cópias para aplicar ou vender</span>} />
            </button>
          </div>

          <Tabs value={tab} onValueChange={value => setTab(value as AlbumTab)}>
            <TabList aria-label="Seções do álbum" className="ui-tabs--equal [&>.ui-tab]:!overflow-visible [&>.ui-tab]:![text-overflow:clip] max-sm:[&>.ui-tab]:!px-0 max-sm:[&>.ui-tab]:!tracking-normal max-[359px]:[&>.ui-tab]:!text-micro">
              <Tab value="cards">Minhas cartas</Tab>
              <Tab value="pages">Páginas</Tab>
              <Tab value="catalog">Catálogo</Tab>
            </TabList>
            <TabPanel value="cards" className="pt-5"><AlbumMyCards view={cardsView} onViewChange={setCardsView} /></TabPanel>
            <TabPanel value="pages" className="pt-5"><AlbumBook /></TabPanel>
            <TabPanel value="catalog" className="pt-5">{catalog}</TabPanel>
          </Tabs>
        </>
      )}
    </>
  );
}
