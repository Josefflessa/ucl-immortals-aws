// The account inventory's packs and envelopes: open one (with the opening animation) or many at once.
import { useState } from 'react';
import { Layers, Package } from 'lucide-react';
import { MAX_BULK_ITEM_OPEN, type AlbumItemKey } from '@shared/game/album';
import { Badge, Button, EmptyState, GameModal } from '../../design-system';
import { useAlbum } from '../../contexts/AlbumContext';
import { itemColor, itemLabel, sortedItems } from '../album/albumData';
import { ItemArt, QuantityStepper } from '../album/AlbumPieces';
import AlbumPackOpening from '../album/AlbumPackOpening';

export default function PackInventory({ newKeys }: { newKeys: ReadonlySet<string> }) {
  const { album } = useAlbum();
  const [opening, setOpening] = useState<AlbumItemKey[] | null>(null);
  const [openingBulk, setOpeningBulk] = useState(false);
  const [openingSession, setOpeningSession] = useState(0);
  const [bulkItemKey, setBulkItemKey] = useState<AlbumItemKey | null>(null);
  const [bulkQuantity, setBulkQuantity] = useState(2);

  const items = album ? sortedItems(album.inventory) : [];
  const bulkAvailable = bulkItemKey && album ? album.inventory[bulkItemKey] ?? 0 : 0;
  const bulkMax = Math.min(bulkAvailable, MAX_BULK_ITEM_OPEN);
  const bulkItemKind = bulkItemKey?.startsWith('envelope:') ? 'envelope' : 'pack';
  const startOpening = (key: AlbumItemKey, quantity: number, asBulk: boolean) => {
    setOpening(Array.from({ length: quantity }, () => key));
    setOpeningBulk(asBulk);
    setOpeningSession(session => session + 1);
    setBulkItemKey(null);
  };
  const openNextWithAnimation = () => {
    const key = opening?.[0];
    const quantity = key && album ? album.inventory[key] ?? 0 : 0;
    if (!key || quantity < 1) return;
    setOpening([key]);
    setOpeningBulk(false);
    setOpeningSession(session => session + 1);
  };

  return (
    <>
      {items.length === 0 ? (
        <EmptyState title="Nenhum pacote guardado" description="Ganhe pacotes e envelopes jogando campanhas, completando conquistas e páginas do Álbum, no resgate diário ou na Loja." />
      ) : (
        <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:[grid-template-columns:repeat(auto-fill,minmax(190px,1fr))] xl:gap-4">
          {items.map(([key, quantity]) => {
            const isNew = newKeys.has(key);
            return (
              <div key={key} className="relative flex flex-col items-center rounded-xl border border-[var(--ui-line-subtle)] px-3 pb-3 pt-4" style={{ background: `radial-gradient(circle at 50% 30%, ${itemColor(key)}1F, transparent 70%)` }}>
                {isNew ? <Badge tone="brand" className="absolute left-2 top-2 z-10">Novo</Badge> : null}
                {quantity > 1 ? <span className="absolute right-2 top-2 z-10 rounded-full border border-black/40 px-2 py-0.5 text-xs font-bold text-[#0B0C12]" style={{ background: itemColor(key) }}>×{quantity}</span> : null}
                <div className="relative flex h-[118px] items-end">
                  <ItemArt itemKey={key} height={112} />
                </div>
                <div className="mt-2 text-center text-xs font-bold text-[var(--ui-text)]">{itemLabel(key)}</div>
                <div className="mt-0.5 text-center text-caption text-[var(--ui-text-muted)]">{key.startsWith('pack:') ? '5 cartas' : '2 cartas'}</div>
                <div className="mt-2.5 flex w-full flex-col gap-1.5">
                  <Button intent="primary" onClick={() => startOpening(key, 1, false)} aria-label={`Abrir ${itemLabel(key)}`} className="min-h-9 w-full text-xs">
                    <Package size={14} aria-hidden="true" /> Abrir
                  </Button>
                  {quantity > 1 ? (
                    <Button intent="ghost" onClick={() => { setBulkItemKey(key); setBulkQuantity(Math.max(2, Math.min(quantity, MAX_BULK_ITEM_OPEN))); }} aria-label={`Abrir vários: ${itemLabel(key)}`} className="min-h-9 w-full text-xs">
                      <Layers size={13} aria-hidden="true" /> Abrir em lote
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        </>
      )}

      {opening ? (
        <AlbumPackOpening
          key={openingSession}
          items={opening}
          bulk={openingBulk}
          remainingCount={album?.inventory[opening[0]] ?? 0}
          onOpenNext={openNextWithAnimation}
          onClose={() => { setOpening(null); setOpeningBulk(false); }}
        />
      ) : null}
      <GameModal
        open={bulkItemKey !== null}
        onOpenChange={open => { if (!open) setBulkItemKey(null); }}
        title="Abrir em lote"
        footer={bulkItemKey && bulkMax >= 2 ? (
          <div className="flex w-full justify-center">
            <Button intent="primary" onClick={() => startOpening(bulkItemKey, bulkQuantity, true)} className="w-full sm:w-auto">
              Abrir em lote
            </Button>
          </div>
        ) : undefined}
      >
        {bulkItemKey ? (
          <div className="flex flex-col items-center gap-3 py-1 text-center">
            <ItemArt itemKey={bulkItemKey} height={96} />
            <div className="text-sm font-bold text-[var(--ui-text-muted)]">{itemLabel(bulkItemKey)}</div>
            <QuantityStepper value={bulkQuantity} onChange={setBulkQuantity} label={bulkItemKind === 'pack' ? 'pacotes' : 'envelopes'} min={2} max={bulkMax} />
          </div>
        ) : null}
      </GameModal>
    </>
  );
}
