// UCL Immortals — live trade table between two friends (same idea as the competition's trade room).
// Each side puts only its own spare cards and sees the other side's in real time. When both accept
// and nothing changes for 5 seconds, the server swaps the cards; cancelling before that cancels the trade.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, Repeat } from 'lucide-react';
import {
  TRADE_COUNTDOWN_MS,
  TRADE_MAX_CARDS_PER_SIDE,
  TRADE_MAX_QUANTITY_PER_CARD,
  type FriendTradeV2,
  type TradeItem,
} from '@shared/game/social';
import { useAccount } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { albumCard } from '../album/albumData';
import PlayerCard from '../game/PlayerCard';
import { INLINE_ICON } from '../game/inlineIcon';
import { ShopActions } from '../game/ShopFlowParts';
import { Badge, Button, GameModal, Progress, StatusBanner } from '../../design-system';
import TradeCardPicker from './TradeCardPicker';
import { isCompleted, socialApi, type TradeMutation } from './socialApi';
import { countdownSeconds, editItems, otherSide, sideItems, sideReady, socialError, tradeHeadline, tradeSide, tradeStage } from './socialModel';

export interface TradePartner {
  friendshipId: string;
  name: string;
}

const POLL_MS = 1500;

function CardsGrid({ items, ownedIds, empty }: { items: readonly TradeItem[]; ownedIds?: ReadonlySet<string>; empty: string }) {
  if (items.length === 0) return <p className="rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-3 py-8 text-center text-sm text-[var(--ui-text-muted)]">{empty}</p>;
  return <ul className="shop-flow__cards">
    {items.map(item => {
      const card = albumCard(item.card_id);
      if (!card) return null;
      return <li key={item.card_id} className="flex flex-col items-center gap-1">
        <span className="relative">
          <PlayerCard player={card} compact lite flat />
          {item.quantity > 1 ? <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--ui-brand)] px-1.5 text-xs font-bold tabular-nums text-[#1a1405] shadow">×{item.quantity}</span> : null}
        </span>
        {ownedIds && !ownedIds.has(item.card_id) ? <Badge tone="success" className="px-1.5 py-0.5 text-micro">Nova para você</Badge> : null}
      </li>;
    })}
  </ul>;
}

export default function TradeRoom({ partner, initialTrade, onClose }: {
  partner: TradePartner;
  initialTrade: FriendTradeV2;
  /** Called once the room is over (trade done, cancelled by anyone, or closed). `changed` = something happened on the server. */
  onClose: (changed: boolean) => void;
}) {
  const { account } = useAccount();
  const { album, refresh: refreshAlbum } = useAlbum();
  const accountId = account?.id ?? '';
  const friendId = partner.friendshipId;
  const first = partner.name.trim().split(/\s+/)[0] || partner.name;

  const [trade, setTrade] = useState<FriendTradeV2>(initialTrade);
  const [result, setResult] = useState<FriendTradeV2 | null>(null);
  const [endedNotice, setEndedNotice] = useState('');
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);

  const tradeRef = useRef(trade);
  const revisionRef = useRef(initialTrade.revision);
  const inflight = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const finished = useRef(false);
  const completing = useRef(false);
  const syncing = useRef(false);
  const leaving = useRef(false);
  const countdownStart = useRef<{ readyAt: number; local: number } | null>(null);
  tradeRef.current = trade;

  const mySide = tradeSide(trade, accountId);
  const myItems = sideItems(trade, mySide);
  const theirItems = sideItems(trade, otherSide(mySide));
  const myReady = sideReady(trade, mySide);
  const stage = result ? 'closed' : endedNotice ? 'closed' : tradeStage(trade, accountId);
  const bothHaveCards = myItems.length > 0 && theirItems.length > 0;

  const mySpare = useMemo(() => {
    const spare = new Map<string, number>();
    album?.stickers.forEach((sticker, id) => { if (sticker.spare > 0) spare.set(id, sticker.spare); });
    return spare;
  }, [album]);
  const myOwned = useMemo(() => new Set(album?.stickers.keys() ?? []), [album]);

  // The countdown runs from the moment this screen sees both accept (the server enforces its own 5 s too).
  if (trade.ready_at != null && trade.requester_ready && trade.addressee_ready) {
    if (countdownStart.current?.readyAt !== trade.ready_at) countdownStart.current = { readyAt: trade.ready_at, local: performance.now() };
  } else {
    countdownStart.current = null;
  }
  const remainingMs = countdownStart.current ? TRADE_COUNTDOWN_MS - (performance.now() - countdownStart.current.local) : null;

  const adopt = useCallback((next: FriendTradeV2) => {
    if (next.id !== tradeRef.current.id || next.revision < revisionRef.current) return;
    revisionRef.current = next.revision;
    tradeRef.current = next;
    setTrade(next);
  }, []);

  const finish = useCallback((done: FriendTradeV2) => {
    if (finished.current) return;
    finished.current = true;
    setError('');
    setResult(done);
    void refreshAlbum();
  }, [refreshAlbum]);

  const handleResult = useCallback((value: TradeMutation) => {
    if (isCompleted(value)) finish(value.trade);
    else adopt(value.trade);
  }, [adopt, finish]);

  const resync = useCallback(async () => {
    if (syncing.current || finished.current) return;
    syncing.current = true;
    try {
      const trades = await socialApi.trades(friendId);
      const current = tradeRef.current;
      const accepted = trades.find(item => item.id === current.id && item.status === 'accepted');
      if (accepted) {
        await socialApi.complete(friendId, accepted.id, accepted.revision).catch(() => undefined);
        finish(accepted);
        return;
      }
      const live = trades.find(item => item.id === current.id && item.status === 'pending');
      if (live) adopt(live);
      else if (!finished.current) { finished.current = true; setError(''); setEndedNotice(`${first} saiu e a troca foi cancelada.`); }
    } catch {
      // The next poll tries again.
    } finally {
      syncing.current = false;
    }
  }, [friendId, first, adopt, finish]);

  // Live state: the other person edits and accepts at the same time.
  useEffect(() => {
    const poll = () => {
      if (document.visibilityState !== 'visible' || inflight.current > 0 || finished.current || syncing.current) return;
      void resync();
    };
    const timer = window.setInterval(poll, POLL_MS);
    return () => window.clearInterval(timer);
  }, [resync]);

  // While counting down, the screen redraws a few times a second.
  useEffect(() => {
    if (stage !== 'countdown') return;
    const timer = window.setInterval(() => setTick(value => value + 1), 150);
    return () => window.clearInterval(timer);
  }, [stage]);

  // When the count ends, ask the server to make the trade (both screens ask; only one runs it).
  useEffect(() => {
    if (stage !== 'countdown' || remainingMs === null || remainingMs > 0 || completing.current || finished.current) return;
    completing.current = true;
    socialApi.complete(friendId, tradeRef.current.id, revisionRef.current)
      .then(handleResult)
      .catch(async cause => {
        const code = cause instanceof Error ? cause.message : '';
        if (code === 'countdown_not_finished') {
          // Our clock ran ahead of the server's: wait a little longer before asking again.
          if (countdownStart.current) countdownStart.current.local += 400;
          return;
        }
        if (code === 'trade_changed') { await resync(); return; }
        setError(socialError(cause, 'Não foi possível concluir a troca.'));
        await resync();
      })
      .finally(() => { completing.current = false; });
  });

  /** Server changes run one after the other, each with the revision the previous one returned. */
  const mutate = useCallback((action: () => Promise<TradeMutation>) => {
    inflight.current += 1;
    setBusy(true);
    setError('');
    queue.current = queue.current
      .then(action)
      .then(handleResult)
      .catch(async cause => {
        setError(socialError(cause, 'Não foi possível atualizar a troca.'));
        await resync();
      })
      .finally(() => {
        inflight.current -= 1;
        if (inflight.current === 0) setBusy(false);
      });
  }, [handleResult, resync]);

  const setMine = (items: TradeItem[]) => {
    const id = trade.id;
    mutate(() => socialApi.setOffer(friendId, id, items, revisionRef.current));
  };

  const changeCopies = (cardId: string, delta: number) => {
    const current = myItems.find(item => item.card_id === cardId)?.quantity ?? 0;
    const max = Math.min(mySpare.get(cardId) ?? 0, TRADE_MAX_QUANTITY_PER_CARD);
    const next = Math.max(0, Math.min(max, current + delta));
    if (next === current) return;
    if (current === 0 && myItems.length >= TRADE_MAX_CARDS_PER_SIDE) {
      setError(socialError(new Error('too_many_cards'), ''));
      return;
    }
    setMine(editItems(myItems, cardId, next));
  };

  const setReady = (ready: boolean) => {
    const id = trade.id;
    // The other side accepting also bumps the revision: when the cards are the same, ask again with the new one.
    mutate(async () => {
      try {
        return await socialApi.setReady(friendId, id, ready, revisionRef.current);
      } catch (cause) {
        if (!(cause instanceof Error) || cause.message !== 'trade_changed') throw cause;
        const latest = (await socialApi.trades(friendId)).find(item => item.id === id && item.status === 'pending');
        const seen = tradeRef.current;
        const same = latest && JSON.stringify([latest.requester_items, latest.addressee_items]) === JSON.stringify([seen.requester_items, seen.addressee_items]);
        if (!latest || !same) throw cause;
        return socialApi.setReady(friendId, id, ready, latest.revision);
      }
    });
  };

  const leave = useCallback(async () => {
    if (leaving.current) return;
    if (finished.current || tradeRef.current.status !== 'pending') { onClose(true); return; }
    leaving.current = true;
    setBusy(true);
    setError('');
    try {
      await socialApi.closeTrade(friendId, tradeRef.current.id, tradeSide(tradeRef.current, accountId) === 'requester' ? 'cancel' : 'decline');
      finished.current = true;
      onClose(true);
    } catch (cause) {
      setError(socialError(cause, 'Não foi possível cancelar a troca. Tente novamente.'));
      await resync();
    } finally {
      leaving.current = false;
      setBusy(false);
    }
  }, [friendId, accountId, onClose, resync]);

  const closeAfterEnd = () => onClose(true);
  const seconds = remainingMs === null ? null : countdownSeconds(remainingMs);
  const progress = remainingMs === null ? 0 : Math.min(100, Math.max(0, ((TRADE_COUNTDOWN_MS - remainingMs) / TRADE_COUNTDOWN_MS) * 100));

  const footer = stage === 'closed' ? <ShopActions><Button intent="primary" size="large" onClick={closeAfterEnd}>Fechar</Button></ShopActions>
    : stage === 'countdown' ? <ShopActions><Button intent="danger" size="large" onClick={() => void leave()}>Cancelar troca</Button></ShopActions>
      : <ShopActions>
        <Button intent="ghost" onClick={() => void leave()}>Cancelar troca</Button>
        {myReady
          ? <Button intent="secondary" size="large" loading={busy} onClick={() => setReady(false)}>Desfazer aceite</Button>
          : <Button intent="primary" size="large" loading={busy} disabled={!bothHaveCards} onClick={() => setReady(true)}><Check size={16} aria-hidden="true" /> Aceitar troca</Button>}
      </ShopActions>;

  return <GameModal
    open
    onOpenChange={next => { if (!next) { if (stage === 'closed') closeAfterEnd(); else void leave(); } }}
    size="wide"
    className="flex max-h-[90vh] flex-col"
    title={<span className="inline-flex items-center gap-2"><Repeat {...INLINE_ICON} />Troca com {partner.name}</span>}
    stickyTop={stage === 'countdown' && seconds !== null ? <div className="shop-flow__top">
      <div role="timer" aria-live="polite" aria-label={`Trocando em ${seconds} segundos`} className="flex w-full items-center gap-3">
        <span className="font-display text-4xl leading-none tabular-nums text-[var(--ui-brand-strong)]">{seconds}</span>
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="block text-sm font-bold text-[var(--ui-text)]">Trocando em {seconds}s</span>
          <Progress value={progress} tone="success" aria-label="Contagem da troca" />
          <span className="block text-xs text-[var(--ui-text-muted)]">Para impedir, toque em Cancelar troca.</span>
        </span>
      </div>
    </div> : undefined}
    footer={footer}
  >
    {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
    {result ? <div className="space-y-4">
      <StatusBanner tone="success" title="Troca concluída">As cartas já estão no seu álbum e no seu inventário.</StatusBanner>
      <div className="shop-flow grid grid-cols-1 gap-5 sm:grid-cols-2">
        <section aria-label="Você recebeu"><div className="shop-flow__side-head"><h3 className="ui-section-label">Você recebeu</h3></div><CardsGrid items={sideItems(result, otherSide(tradeSide(result, accountId)))} ownedIds={undefined} empty="" /></section>
        <section aria-label="Você entregou"><div className="shop-flow__side-head"><h3 className="ui-section-label">Você entregou</h3></div><CardsGrid items={sideItems(result, tradeSide(result, accountId))} empty="" /></section>
      </div>
    </div> : endedNotice ? <StatusBanner tone="warning">{endedNotice}</StatusBanner> : <>
      <p className="mb-4 text-sm text-[var(--ui-text-soft)]" aria-live="polite">{tradeHeadline(trade, accountId, first)}</p>
      <div className="shop-flow grid grid-cols-1 gap-5 sm:grid-cols-2">
        <section aria-label="Sua oferta">
          <div className="shop-flow__side-head">
            <h3 className="ui-section-label">Sua oferta · {myItems.length}</h3>
            {myReady ? <Badge tone="success">Aceitou</Badge> : null}
          </div>
          {myItems.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-3 py-8 text-center text-sm text-[var(--ui-text-muted)]">Escolha as cartas repetidas que você quer entregar.</p>
            : <ul className="shop-flow__cards">
              {myItems.map(item => {
                const card = albumCard(item.card_id);
                if (!card) return null;
                const spare = mySpare.get(item.card_id) ?? item.quantity;
                return <li key={item.card_id} className="flex flex-col items-center gap-1">
                  <PlayerCard player={card} compact lite flat />
                  <span className="flex items-center gap-1">
                    <Button intent="ghost" aria-label={`Tirar uma cópia de ${card.shortName}`} disabled={stage === 'countdown' || busy} onClick={() => changeCopies(item.card_id, -1)} className="size-8 min-h-8 rounded-full border border-[var(--ui-line-subtle)] px-0"><Minus size={14} aria-hidden="true" /></Button>
                    <span className="min-w-8 text-center text-sm font-bold tabular-nums text-[var(--ui-text)]" aria-label={`${item.quantity} de ${spare} cópias`}>×{item.quantity}</span>
                    <Button intent="ghost" aria-label={`Adicionar uma cópia de ${card.shortName}`} disabled={item.quantity >= spare || stage === 'countdown' || busy} onClick={() => changeCopies(item.card_id, 1)} className="size-8 min-h-8 rounded-full border border-[var(--ui-line-subtle)] px-0"><Plus size={14} aria-hidden="true" /></Button>
                  </span>
                </li>;
              })}
            </ul>}
          <Button intent="secondary" block className="mt-3" disabled={stage === 'countdown' || busy} onClick={() => setPickerOpen(true)}><Plus size={16} aria-hidden="true" /> {myItems.length === 0 ? 'Escolher cartas' : 'Mudar cartas'}</Button>
        </section>

        <section aria-label={`Oferta de ${partner.name}`}>
          <div className="shop-flow__side-head">
            <h3 className="ui-section-label">Oferta de {first} · {theirItems.length}</h3>
            {sideReady(trade, otherSide(mySide)) ? <Badge tone="success">Aceitou</Badge> : null}
          </div>
          <CardsGrid items={theirItems} ownedIds={myOwned} empty={stage === 'waiting-friend' ? `Aguardando ${first} entrar…` : `${first} ainda está escolhendo…`} />
        </section>
      </div>
      <TradeCardPicker open={pickerOpen} onOpenChange={setPickerOpen} items={myItems} disabled={stage === 'countdown' || busy} onChange={changeCopies} />
    </>}
  </GameModal>;
}
