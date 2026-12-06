// The account inventory (docs/design/features/inventario-da-conta.md): packs and envelopes to open, and
// every other item the account holds (currencies, materials, consumables). What arrived since the last
// visit is marked "Novo" until its tab is left; opening the screen clears the tab bar's badge. The Cosméticos tab
// lists every cosmetic the account owns: the competition ones (pitch, reactions, goal screen) are equipped there,
// the profile ones (frame, cover, name) are equipped in the profile's Personalizar.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { inventoryItem, isOpenableItem, type InventoryItemKind, type InventoryNews } from '@shared/game/inventory';
import { useGame, type InventorySection } from '../contexts/GameContext';
import { api, useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import PackInventory from '../components/inventory/PackInventory';
import CosmeticsInventory from '../components/inventory/CosmeticsInventory';
import { AMULET_SLOTS, amuletById, amuletByKey, type AmuletId } from '@shared/game/amulets';
import { AppShell, Badge, Button, EmptyState, GameModal, PageContainer, SectionHeader, Skeleton, StatusBanner, Tab, TabList, TabPanel, Tabs } from '../design-system';

interface InventoryPayload {
  items: Record<string, number>;
  news: InventoryNews;
  loadedAt: number;
}

const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const KIND_LABEL: Partial<Record<InventoryItemKind, string>> = { currency: 'Moeda', material: 'Material', consumable: 'Consumível' };

/**
 * The items that are not packs or envelopes, in two tabs: the amulets (with the applied ones on top, since they are
 * applied here) and every other item. What it is, where it came from and until when it works.
 */
function OtherItems({ items, newKeys, mode }: { items: Record<string, number>; newKeys: ReadonlySet<string>; mode: 'items' | 'amulets' }) {
  const { account, applyAmulets } = useAccount();
  const [amuletBusy, setAmuletBusy] = useState(false);
  const [amuletError, setAmuletError] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const entries = Object.entries(items).filter(([key, quantity]) => quantity > 0 && !isOpenableItem(key) && inventoryItem(key) && (mode === 'amulets') === (amuletByKey(key) !== null));
  const selectedItem = selectedKey ? inventoryItem(selectedKey) : null;
  const selectedQuantity = selectedKey ? items[selectedKey] ?? 0 : 0;
  const expired = selectedItem?.validUntil !== undefined && selectedItem.validUntil <= Date.now();
  const armed: AmuletId[] = account?.armedAmulets ?? [];
  const selectedAmulet = selectedKey ? amuletByKey(selectedKey) : null;
  const armedOfSelected = selectedAmulet ? armed.filter(id => id === selectedAmulet.id).length : 0;
  const applyReason = !selectedAmulet ? null
    : expired ? 'O evento acabou e o amuleto não pode mais ser usado.'
    : armed.length >= AMULET_SLOTS ? 'Os dois espaços já estão ocupados. Cancele um amuleto para aplicar outro.'
    : armedOfSelected >= selectedQuantity ? 'Todas as cópias que você tem já estão aplicadas.'
    : null;
  const changeArmed = async (next: AmuletId[]) => {
    if (amuletBusy) return;
    setAmuletBusy(true);
    setAmuletError('');
    try { await applyAmulets(next); } catch (cause) { setAmuletError(cause instanceof Error ? cause.message : 'Não foi possível aplicar o amuleto.'); } finally { setAmuletBusy(false); }
  };
  const cancelAt = (index: number) => void changeArmed(armed.filter((_, i) => i !== index));
  const cancelOne = (id: AmuletId) => { const index = armed.lastIndexOf(id); if (index >= 0) cancelAt(index); };
  if (mode === 'items' && entries.length === 0) {
    return <EmptyState title="Nenhum item ainda" description="Moedas especiais, materiais e outros itens que você ganhar ficam guardados aqui." />;
  }
  return (
    <>
      {mode === 'amulets' && account ? (
        <section aria-label="Amuletos aplicados" className="mb-4 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
          <h3 className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">Aplicados</h3>
          <p className="mt-1 text-body-sm text-[var(--ui-text-muted)]">Aplique até dois. Eles dobram um ganho da próxima competição que você terminar. Toque num aplicado para cancelar.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {Array.from({ length: AMULET_SLOTS }, (_, index) => {
              const amulet = amuletById(armed[index]);
              return amulet ? (
                <button
                  key={index}
                  type="button"
                  disabled={amuletBusy}
                  onClick={() => cancelAt(index)}
                  aria-label={`Cancelar ${amulet.name}`}
                  className="flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface-2)] px-2 py-2 text-center transition-colors enabled:hover:border-[var(--ui-danger)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
                >
                  <span className="grid size-12 place-items-center rounded-full bg-[var(--ui-surface-1)]"><img src={amulet.icon} alt="" aria-hidden="true" className="size-10 object-contain" /></span>
                  <span className="max-w-full truncate text-caption font-bold text-[var(--ui-text)]">{amulet.name}</span>
                  <span className="text-caption text-[var(--ui-text-faint)]">Tocar para cancelar</span>
                </button>
              ) : (
                <div key={index} className="flex min-h-[88px] items-center justify-center rounded-xl border border-dashed border-[var(--ui-line-strong)] px-2 py-2 text-body-sm text-[var(--ui-text-faint)]">Espaço vazio</div>
              );
            })}
          </div>
          {amuletError ? <StatusBanner tone="danger" role="alert" className="mt-3">{amuletError}</StatusBanner> : null}
        </section>
      ) : null}
      {mode === 'amulets' && entries.length === 0 ? (
        <EmptyState title="Nenhum amuleto ainda" description="Compre na Loja ou na loja do evento, ou resgate nas Novidades." />
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:[grid-template-columns:repeat(auto-fill,minmax(170px,1fr))] xl:gap-4">
        {entries.map(([key, quantity]) => {
          const item = inventoryItem(key)!;
          const isNew = newKeys.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(key)}
              aria-label={`${item.name}, ${quantity.toLocaleString('pt-BR')} no inventário${isNew ? ', novo' : ''}`}
              className="relative flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-3 py-4 text-center transition-colors hover:border-[var(--ui-line-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
            >
              {isNew ? <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[var(--ui-brand-strong)]" /> : null}
              <span className="grid size-16 place-items-center">
                {item.icon ? <img src={item.icon} alt="" aria-hidden="true" className="size-14 object-contain" /> : <span className="text-xl font-bold text-[var(--ui-brand-strong)]">{item.name.slice(0, 1)}</span>}
              </span>
              <span className="max-w-full truncate text-caption font-bold uppercase tracking-wider text-[var(--ui-text-muted)]">{item.name}</span>
              <span className="rounded-full bg-[var(--ui-surface-2)] px-2.5 py-0.5 text-sm font-bold tabular-nums text-[var(--ui-text)]">{quantity.toLocaleString('pt-BR')}</span>
            </button>
          );
        })}
      </div>

      <GameModal
        open={selectedItem !== null}
        onOpenChange={open => { if (!open) setSelectedKey(null); }}
        title={selectedItem?.name}
        subtitle={selectedItem ? KIND_LABEL[selectedItem.kind] ?? 'Item' : undefined}
        closeLabel="Fechar item"
      >
        {selectedItem ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 py-2">
              {selectedItem.icon ? <img src={selectedItem.icon} alt="" aria-hidden="true" className="size-28 object-contain" /> : null}
              <span className="rounded-full bg-[var(--ui-surface-2)] px-3 py-1 text-body-sm font-bold tabular-nums text-[var(--ui-text)]">{selectedQuantity.toLocaleString('pt-BR')} no inventário</span>
            </div>
            <div className="border-t border-[var(--ui-line-subtle)] pt-3">
              <p className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">O que é</p>
              <p className="mt-1 text-body-sm leading-ui-normal text-[var(--ui-text)]">{selectedItem.description}</p>
            </div>
            {selectedItem.source ? (
              <div className="border-t border-[var(--ui-line-subtle)] pt-3">
                <p className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">Como foi obtido</p>
                <p className="mt-1 text-body-sm leading-ui-normal text-[var(--ui-text)]">{selectedItem.source}</p>
              </div>
            ) : null}
            {selectedItem.validUntil !== undefined ? (
              <div className="border-t border-[var(--ui-line-subtle)] pt-3">
                <p className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">Validade</p>
                <p className={`mt-1 flex items-center gap-1.5 text-body-sm ${expired ? 'text-[var(--ui-text-faint)]' : 'text-[var(--ui-text)]'}`}>
                  <CalendarClock size={14} aria-hidden="true" />
                  {expired ? `Expirou em ${DATE.format(selectedItem.validUntil)}, não pode mais ser usado.` : `Válido até ${DATE.format(selectedItem.validUntil)}`}
                </p>
              </div>
            ) : null}
            {selectedAmulet && account ? (
              <div className="space-y-2 border-t border-[var(--ui-line-subtle)] pt-3">
                {armedOfSelected > 0 ? <Badge tone="success">{armedOfSelected > 1 ? `Aplicado x${armedOfSelected}` : 'Aplicado'}</Badge> : null}
                <div className="flex flex-col gap-2">
                  <Button type="button" intent="primary" className="min-h-11 w-full" disabled={applyReason !== null || amuletBusy} loading={amuletBusy} onClick={() => void changeArmed([...armed, selectedAmulet.id])}>Aplicar</Button>
                  {armedOfSelected > 0 ? <Button type="button" intent="ghost" className="min-h-11 w-full border border-[var(--ui-line-subtle)]" disabled={amuletBusy} onClick={() => cancelOne(selectedAmulet.id)}>Cancelar</Button> : null}
                </div>
                {applyReason ? <p className="text-body-sm text-[var(--ui-text-muted)]">{applyReason}</p> : null}
                {amuletError ? <StatusBanner tone="danger" role="alert">{amuletError}</StatusBanner> : null}
              </div>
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
  // `amulets` is only a way to open Itens already on its Amuletos sub-tab (the chips on the home use it).
  const [section, setSection] = useState<InventorySection>(state.inventorySection === 'amulets' ? 'items' : state.inventorySection ?? 'packs');
  const [itemsView, setItemsView] = useState<'items' | 'amulets'>(state.inventorySection === 'amulets' ? 'amulets' : 'items');
  const [itemsChosen, setItemsChosen] = useState(false);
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

  useEffect(() => {
    if (!state.inventorySection) return;
    setSection(state.inventorySection === 'amulets' ? 'items' : state.inventorySection);
    if (state.inventorySection === 'amulets') setItemsView('amulets');
  }, [state.inventorySection]);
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
  const heldKeys = payload ? Object.entries(payload.items).filter(([key, quantity]) => quantity > 0 && !isOpenableItem(key) && inventoryItem(key)).map(([key]) => key) : [];
  const otherCount = heldKeys.filter(key => !amuletByKey(key)).length;
  const amuletCount = heldKeys.filter(key => amuletByKey(key)).length;
  // Landing on an empty "Outros" when the account only holds amulets would be a dead end, so it opens on Amuletos until a choice is made.
  const shownView: 'items' | 'amulets' = !itemsChosen && itemsView === 'items' && otherCount === 0 && amuletCount > 0 ? 'amulets' : itemsView;
  const newAmulets = Array.from(newItems).some(key => amuletByKey(key));
  const newOthers = Array.from(newItems).some(key => sectionOf(key) === 'items' && !amuletByKey(key));
  const tabs: [InventorySection, string, number, boolean][] = [
    ['packs', 'Pacotes', packCount, Array.from(newItems).some(key => sectionOf(key) === 'packs')],
    ['items', 'Itens', otherCount + amuletCount, newOthers || newAmulets],
    ['cosmetics', 'Cosméticos', 0, false],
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
              <Tabs value={shownView} onValueChange={value => { setItemsChosen(true); setItemsView(value as 'items' | 'amulets'); }}>
                <TabList aria-label="Tipo de item" className="ui-tabs--equal">
                  <Tab value="items" aria-label={`Outros${otherCount > 0 ? `, ${otherCount}` : ''}${newOthers ? ', com novidade' : ''}`}>
                    Outros
                    {otherCount > 0 ? <span aria-hidden="true" className="ml-1.5 text-xs tabular-nums opacity-60">{otherCount}</span> : null}
                    {newOthers ? <span aria-hidden="true" className="ml-1 inline-block size-1.5 -translate-y-1.5 rounded-full bg-[var(--ui-danger)]" /> : null}
                  </Tab>
                  <Tab value="amulets" aria-label={`Amuletos${amuletCount > 0 ? `, ${amuletCount}` : ''}${newAmulets ? ', com novidade' : ''}`}>
                    Amuletos
                    {amuletCount > 0 ? <span aria-hidden="true" className="ml-1.5 text-xs tabular-nums opacity-60">{amuletCount}</span> : null}
                    {newAmulets ? <span aria-hidden="true" className="ml-1 inline-block size-1.5 -translate-y-1.5 rounded-full bg-[var(--ui-danger)]" /> : null}
                  </Tab>
                </TabList>
                {(['items', 'amulets'] as const).map(view => (
                  <TabPanel key={view} value={view} className="pt-4">
                    {payload ? <OtherItems items={payload.items} newKeys={newItems} mode={view} /> : error ? (
                      <StatusBanner tone="danger" title="Não foi possível carregar os itens">
                        {error}{' '}
                        <Button type="button" intent="secondary" size="small" onClick={() => void load()} className="ml-1">Tentar novamente</Button>
                      </StatusBanner>
                    ) : <Skeleton className="h-40 w-full rounded-2xl" aria-label="Carregando itens" />}
                  </TabPanel>
                ))}
              </Tabs>
            </TabPanel>

            <TabPanel value="cosmetics" className="space-y-4 pt-4">
              <CosmeticsInventory initialType={state.inventoryCosmetic} />
            </TabPanel>
          </Tabs>
        )}
      </PageContainer>
    </AppShell>
  );
}
