// Amulet category in the account-wide store (docs/design/features/amuletos-de-competicao.md).
// Only the amulets sold for account coins live here; the Prestígio ones are sold in the main event shop.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AMULETS, amuletValidUntil, isAmuletUsable, type AmuletDef } from '@shared/game/amulets';
import { Badge, Button, GameModal } from '../../design-system';
import { useAlbum } from '../../contexts/AlbumContext';
import { CoinAmount, QuantityStepper } from '../album/AlbumPieces';

// The limited-time amulet (the event one) comes first, so it is not missed.
const FOR_SALE = AMULETS.filter(amulet => amulet.shop.currency === 'coins')
  .sort((a, b) => Number(amuletValidUntil(b) !== undefined) - Number(amuletValidUntil(a) !== undefined));
const UNTIL = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export default function AmuletShop() {
  const { album, buyAmulet } = useAlbum();
  const [owned, setOwned] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<AmuletDef | null>(null);
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);
  const coins = album?.coins ?? 0;

  const loadOwned = () => fetch('/api/account/inventory', { credentials: 'include' })
    .then(response => response.ok ? response.json() as Promise<{ items?: Record<string, number> }> : null)
    .then(value => { if (value?.items) setOwned(value.items); })
    .catch(() => undefined);

  // One read when the tab opens; purchases update the count locally after a refresh of the same endpoint.
  useEffect(() => { void loadOwned(); }, []);

  const buy = async (amulet: AmuletDef) => {
    const quantity = purchaseQuantity;
    setBusy(true);
    try {
      await buyAmulet(amulet.id, quantity);
      setConfirming(null);
      setOwned(current => ({ ...current, [amulet.key]: (current[amulet.key] ?? 0) + quantity }));
      toast.success(`${quantity} ${quantity === 1 ? 'amuleto guardado' : 'amuletos guardados'} no Inventário.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível comprar agora.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {FOR_SALE.filter(amulet => { const ends = amuletValidUntil(amulet); return ends === undefined || Date.now() < ends; }).map(amulet => {
          const price = amulet.shop.price;
          const usable = isAmuletUsable(amulet);
          const have = owned[amulet.key] ?? 0;
          const until = amuletValidUntil(amulet);
          return (
            <article key={amulet.id} className="flex h-full flex-col overflow-hidden rounded-(--ui-radius-xl) border" style={{ borderColor: `${amulet.color}55`, background: `radial-gradient(120% 70% at 50% 0%, ${amulet.color}26, transparent 60%), var(--ui-surface-1)` }}>
              <div className="flex items-center gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
                <img src={amulet.icon} alt="" aria-hidden="true" width={72} height={72} className="size-[72px] shrink-0 object-contain" />
                <div className="min-w-0">
                  <h3 className="font-display text-title-sm uppercase leading-ui-tight tracking-caps text-[var(--ui-text)]">{amulet.name}</h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {until !== undefined ? <Badge tone="warning">Tempo limitado</Badge> : null}
                    <Badge tone="default">Você tem {have}</Badge>
                  </div>
                </div>
              </div>
              <div className="flex flex-1 flex-col px-4 pb-4 sm:px-5 sm:pb-5">
                <p className="mt-3 text-body-sm text-[var(--ui-text-soft)]">{amulet.effectText}</p>
                {until !== undefined ? (
                  <p className="mt-2 text-body-sm font-semibold text-[var(--ui-warning)]">
                    {usable ? `Só até ${UNTIL.format(until).replace(',', ' às')} (horário de Brasília), enquanto o evento durar.` : 'O evento acabou e ele saiu da loja.'}
                  </p>
                ) : null}
                <div className="mt-auto pt-4">
                  {!usable ? (
                    <Button intent="secondary" block disabled className="font-ui normal-case tracking-normal">Evento encerrado</Button>
                  ) : (
                    <Button intent="primary" block disabled={busy || coins < price} onClick={() => { setPurchaseQuantity(1); setConfirming(amulet); }} className="px-2 text-[0.72rem] tracking-normal sm:px-4 sm:text-sm sm:tracking-caps">
                      <span className="flex w-full min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 sm:justify-between sm:gap-x-2"><span>Comprar</span><CoinAmount value={price} size={12} className="shrink-0 text-inherit" /></span>
                    </Button>
                  )}
                  {usable && coins < price ? <p className="mt-1 text-center text-micro leading-tight text-[var(--ui-text-muted)]">Faltam {(price - coins).toLocaleString('pt-BR')} moedas</p> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <GameModal
        open={confirming !== null}
        onOpenChange={open => { if (!open && !busy) setConfirming(null); }}
        title={confirming ? `Comprar ${confirming.name}` : 'Confirmar compra'}
        closeLabel="Cancelar compra"
        footer={confirming ? (
          <div className="flex w-full flex-col gap-2">
            <div className="flex w-full items-center gap-2">
              <QuantityStepper value={purchaseQuantity} onChange={setPurchaseQuantity} label="amuletos" max={10} canIncrease={coins >= confirming.shop.price * (purchaseQuantity + 1)} disabled={busy} />
              <Button intent="primary" className="min-w-0 flex-1 px-2" disabled={busy || coins < confirming.shop.price * purchaseQuantity} loading={busy} onClick={() => void buy(confirming)}>
                <span className="flex w-full min-w-0 items-center justify-center gap-2 whitespace-nowrap">
                  <span className="truncate">Comprar {purchaseQuantity}</span>
                  <CoinAmount value={confirming.shop.price * purchaseQuantity} size={13} className="shrink-0 text-inherit" />
                </span>
              </Button>
            </div>
            <Button intent="ghost" disabled={busy} onClick={() => setConfirming(null)} className="w-full">Cancelar</Button>
          </div>
        ) : null}
      >
        {confirming ? (
          <div className="text-center">
            <div className="flex justify-center"><img src={confirming.icon} alt="" aria-hidden="true" width={96} height={96} className="size-24 object-contain" /></div>
            <p className="mt-3 text-sm text-[var(--ui-text-soft)]">{confirming.effectText} Os amuletos ficam no Inventário e você os aplica lá, antes de terminar a competição.{amuletValidUntil(confirming) !== undefined ? ` Disponível só até ${UNTIL.format(amuletValidUntil(confirming)!).replace(',', ' às')}.` : ''}</p>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-3 py-2.5 text-xs">
              <span className="text-[var(--ui-text-muted)]">Saldo após a compra</span>
              <CoinAmount value={Math.max(0, coins - confirming.shop.price * purchaseQuantity)} size={13} />
            </div>
          </div>
        ) : null}
      </GameModal>
    </div>
  );
}
