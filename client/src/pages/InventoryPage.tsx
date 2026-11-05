// The account inventory (docs/design/features/inventario-da-conta.md): packs and envelopes to open, and
// every other item the account holds (currencies, materials, consumables). What arrived since the last
// visit is marked "Novo" until its tab is left; opening the screen clears the tab bar's badge. Appearance is
// not here: it is equipped from the profile.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { inventoryItem, isOpenableItem, type InventoryItemKind, type InventoryNews } from '@shared/game/inventory';
import { useGame, type InventorySection } from '../contexts/GameContext';
import { api, useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import PackInventory from '../components/inventory/PackInventory';
import { AppShell, Button, EmptyState, GameModal, PageContainer, SectionHeader, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';

interface InventoryPayload {
  items: Record<string, number>;
  news: InventoryNews;
  loadedAt: number;
}

const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const KIND_LABEL: Partial<Record<InventoryItemKind, string>> = { currency: 'Moeda', material: 'Material', consumable: 'Consumível' };

/** Every item that is not a pack or an envelope: what it is, where it came from and until when it works. */
function OtherItems({ items, newKeys }: { items: Record<string, number>; newKeys: ReadonlySet<string> }) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const entries = Object.entries(items).filter(([key, quantity]) => quantity > 0 && !isOpenableItem(key) && inventoryItem(key));
  if (entries.length === 0) {
    return <EmptyState title="Nenhum item ainda" description="Moedas especiais, materiais e outros itens que você ganhar ficam guardados aqui." />;
  }
  const selectedItem = selectedKey ? inventoryItem(selectedKey) : null;
  const selectedQuantity = selectedKey ? items[selectedKey] ?? 0 : 0;
  const expired = selectedItem?.validUntil !== undefined && selectedItem.validUntil <= Date.now();
  return (
    <>
      <div className="flex flex-wrap justify-start gap-1 sm:gap-2">
        {entries.map(([key, quantity]) => {
          const item = inventoryItem(key)!;
          const isNew = newKeys.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(key)}
              aria-label={`${item.name}, ${quantity.toLocaleString('pt-BR')} no inventário${isNew ? ', novo' : ''}`}
              title={item.name}
              className="group relative flex min-h-28 w-24 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-2 py-3 transition-colors hover:border-[var(--ui-line-strong)] hover:bg-[var(--ui-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
            >
              {isNew ? <span aria-hidden="true" className="absolute right-3 top-3 size-2 rounded-full bg-[var(--ui-brand-strong)]" /> : null}
              <span className="grid size-16 place-items-center rounded-full bg-[radial-gradient(circle,rgba(215,174,61,.13),transparent_72%)] transition-transform group-hover:scale-105">
                {item.icon ? <img src={item.icon} alt="" aria-hidden="true" className="size-12 object-contain" /> : <span className="text-xl font-bold text-[var(--ui-brand-strong)]">{item.name.slice(0, 1)}</span>}
              </span>
              <span className="rounded-full bg-[var(--ui-surface-2)] px-2.5 py-1 text-sm font-bold tabular-nums text-[var(--ui-text)]">{quantity.toLocaleString('pt-BR')}</span>
            </button>
          );
        })}
      </div>

      <GameModal
        open={selectedItem !== null}
        onOpenChange={open => { if (!open) setSelectedKey(null); }}
        title={selectedItem?.name}
        subtitle={selectedItem ? `${KIND_LABEL[selectedItem.kind] ?? 'Item'} · ${selectedQuantity.toLocaleString('pt-BR')} no inventário` : undefined}
        closeLabel="Fechar item"
      >
        {selectedItem ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              {selectedItem.icon ? <img src={selectedItem.icon} alt="" aria-hidden="true" className="size-20 object-contain" /> : null}
              <p className="font-display text-heading leading-none tabular-nums text-[var(--ui-text)]">{selectedQuantity.toLocaleString('pt-BR')}</p>
            </div>
            <p className="text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">{selectedItem.description}</p>
            {selectedItem.source ? <p className="border-t border-[var(--ui-line-subtle)] pt-3 text-caption text-[var(--ui-text-muted)]">Origem · {selectedItem.source}</p> : null}
            {selectedItem.validUntil !== undefined ? (
              <p className={`flex items-center gap-1.5 border-t border-[var(--ui-line-subtle)] pt-3 text-caption ${expired ? 'text-[var(--ui-text-faint)]' : 'text-[var(--ui-text-muted)]'}`}>
                <CalendarClock size={14} aria-hidden="true" />
                {expired ? `Expirou em ${DATE.format(selectedItem.validUntil)}; não pode mais ser usado.` : `Válido até ${DATE.format(selectedItem.validUntil)}`}
              </p>
            ) : null}
          </div>
        ) : null}
      </GameModal>
    </>
  );
}

export default function InventoryPage() {
  const { state, dispatch } = useGame();
  const { account, loading: accountLoading } = useAccount();
  const { album, refreshIfStale, markInventorySeen } = useAlbum();
  const [section, setSection] = useState<InventorySection>(state.inventorySection ?? 'packs');
  // A tab's news show the first time it is seen: leaving it clears its "Novo" marks and dot.
  const [viewedSections, setViewedSections] = useState<ReadonlySet<InventorySection>>(() => new Set());
  const changeSection = (next: InventorySection) => {
    if (next === section) return;
    setViewedSections(current => new Set(current).add(section));
    setSection(next);
  };
  const [payload, setPayload] = useState<InventoryPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const accountId = account?.id ?? null;

  useEffect(() => {
    if (!accountLoading && !accountId) dispatch({ type: 'SET_PHASE', phase: 'menu' });
  }, [accountId, accountLoading, dispatch]);

  useEffect(() => { if (state.inventorySection) setSection(state.inventorySection); }, [state.inventorySection]);
  const sectionOf = (key: string): InventorySection => (isOpenableItem(key) ? 'packs' : 'items');

  const load = useCallback(async () => {
    setError(null);
    try {
      // The album first: it grants campaign and achievement packs that the inventory then lists. When it was
      // loaded a moment ago (the app does it at start and after every purchase) that heavy sync is skipped.
      await refreshIfStale();
      const next = await api<InventoryPayload>('/api/account/inventory');
      setPayload(next);
      // The news stay marked for this visit; the badge clears now.
      void markInventorySeen(next.loadedAt).catch(() => {});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o inventário.');
    }
  }, [refreshIfStale, markInventorySeen]);

  useEffect(() => { if (accountId) void load(); }, [accountId, load]);

  const newItems = useMemo(() => new Set((payload?.news.items ?? []).filter(key => !viewedSections.has(sectionOf(key)))), [payload, viewedSections]);
  const packCount = album ? Object.entries(album.inventory).reduce((sum, [key, quantity]) => sum + (isOpenableItem(key) ? quantity ?? 0 : 0), 0) : 0;
  const otherCount = payload ? Object.entries(payload.items).filter(([key, quantity]) => quantity > 0 && !isOpenableItem(key)).length : 0;
  const tabs: [InventorySection, string, number, boolean][] = [
    ['packs', 'Pacotes', packCount, Array.from(newItems).some(key => sectionOf(key) === 'packs')],
    ['items', 'Itens', otherCount, Array.from(newItems).some(key => sectionOf(key) === 'items')],
  ];

  return (
    <AppShell>
      <PageContainer wide className="space-y-4 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        <SectionHeader title="Inventário" />

        {!account || (!album && !payload && !error) ? (
          <Skeleton className="h-72 w-full rounded-2xl" aria-label="Carregando inventário" />
        ) : error && !payload && !album ? (
          <StatusBanner tone="danger" title="Não foi possível carregar o inventário">
            {error}{' '}
            <Button type="button" intent="secondary" size="small" onClick={() => void load()} className="ml-1">Tentar novamente</Button>
          </StatusBanner>
        ) : (
          <Tabs value={section} onValueChange={value => changeSection(value as InventorySection)} className="ui-tabs-root--side">
            <TabList aria-label="Seções do inventário" className="ui-tabs--equal ui-tabs--side">
              {tabs.map(([value, label, count, hasNews]) => (
                <Tab key={value} value={value} aria-label={`${label}${count > 0 ? `, ${count}` : ''}${hasNews ? ', com novidade' : ''}`}>
                  {label}
                  {count > 0 ? <span aria-hidden="true" className="ml-1.5 text-xs tabular-nums opacity-60">{count}</span> : null}
                  {hasNews ? <span aria-hidden="true" className="ml-1 inline-block size-1.5 -translate-y-1.5 rounded-full bg-[var(--ui-danger)]" /> : null}
                </Tab>
              ))}
            </TabList>

            <TabPanel value="packs" className="space-y-4 pt-4">
              <SectionHeader level="section" title="Pacotes e envelopes" description="Abra agora ou guarde para depois. As cartas vão direto para o seu Álbum." className="mb-0 pb-4" />
              <PackInventory newKeys={newItems} />
            </TabPanel>

            <TabPanel value="items" className="space-y-4 pt-4">
              <SectionHeader level="section" title="Itens" className="mb-0 pb-4" />
              {payload ? <OtherItems items={payload.items} newKeys={newItems} /> : error ? (
                <StatusBanner tone="danger" title="Não foi possível carregar os itens">
                  {error}{' '}
                  <Button type="button" intent="secondary" size="small" onClick={() => void load()} className="ml-1">Tentar novamente</Button>
                </StatusBanner>
              ) : <Skeleton className="h-40 w-full rounded-2xl" aria-label="Carregando itens" />}
            </TabPanel>
          </Tabs>
        )}
      </PageContainer>
    </AppShell>
  );
}
