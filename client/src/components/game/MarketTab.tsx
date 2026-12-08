// UCL Immortals — Aba "Mercado", com três sub-abas:
//  • VENDER   — vende reservas PRA BANCA por valor fixo (sellValue): marque uma ou várias e venda juntas. Solo e online.
//  • ANUNCIAR — anuncia reservas pros outros jogadores da sala (P2P, escrow). Só online.
//  • TROCAR   — negociação direta de reservas (+ créditos) com outro jogador. Só online.
// Same pattern as the shop: each card is the button and opens a review (MarketDealModal) with
// the bill; the reducer (solo) or the server (online) decides the deal.
import { useContext, useState } from 'react';
import { useHubTabNames } from '../../hooks/useHubTabNames';
import { MarketPurchasePendingContext, useGame } from '../../contexts/GameContext';
import { sellValue as baseSellValue } from '@shared/game/shop';
import { sellPriceFor } from '@shared/game/ruleset';
import { marketMinPrice } from '@shared/game/market';
import PlayerCard from './PlayerCard';
import { teamEffectiveStats } from '../../lib/squadEffectiveStats';
import { Button, ChoiceCheck, EmptyState, Tab, TabList, Tabs } from '../../design-system';
import CoinIcon from './CoinIcon';
import MarketDealModal, { MarketBatchSellModal, type MarketDeal } from './MarketDealModal';
import { ListingsPanel, TradesPanel } from './MarketOnline';
import { Coins, Handshake, Repeat } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import { useIsPhone } from '../../hooks/useIsPhone';
import './shopFlow.css';

type MarketView = 'sell' | 'listings' | 'trades';

export default function MarketTab() {
  const names = useHubTabNames();
  const isPhone = useIsPhone();
  const {
    state, dispatch, marketSellOnline, marketListOnline, marketCancelOnline, marketBuyOnline,
    tradeInviteOnline, tradeLeaveOnline,
  } = useGame();
  const pendingMarketPurchaseIds = useContext(MarketPurchasePendingContext);
  const team = state.playerTeam;
  // Modo Personalizado: o valor da venda de reservas segue as regras (o servidor paga o mesmo valor).
  const sellValue = (rarity: string) => sellPriceFor(state.ruleSet, baseSellValue(rarity));
  const online = state.mode === 'online';
  const showListings = online && state.ruleSet?.economy.onlineMarket !== false;
  const showTrades = online && state.ruleSet?.economy.onlineTrades !== false;
  const showSell = state.ruleSet?.economy.sellPlayers !== false;
  const [subTab, setSubTab] = useState<MarketView>('sell');
  const [deal, setDeal] = useState<(MarketDeal & { listingId?: string }) | null>(null);
  // Selling: tap marks a reserve, the bar at the bottom sells every marked one together.
  const [picked, setPicked] = useState<string[]>([]);
  const [sellReview, setSellReview] = useState(false);
  if (!team) return null;

  const bench = team.players.slice(11);
  // Own reserves show the values they have in Meu Time (team-wide buffs, no individual chemistry).
  const ownStats = teamEffectiveStats(team, state.phase === 'knockout', state.points);
  const meId = online ? state.onlinePlayers.find(p => p.team?.id === team.id)?.id : undefined;
  const view: MarketView = (subTab === 'listings' && showListings) || (subTab === 'trades' && showTrades) || (subTab === 'sell' && showSell) ? subTab : showSell ? 'sell' : showListings ? 'listings' : 'trades';

  const confirmDeal = (price?: number) => {
    if (!deal) return;
    if (deal.kind === 'buy' && deal.listingId) {
      marketBuyOnline(deal.listingId);
    } else if (deal.kind === 'list') {
      marketListOnline(deal.player.id, Math.max(deal.minPrice, price ?? deal.minPrice));
    }
  };

  // A sale of several is the single sale repeated: one SELL_PLAYER (solo) or one market_sell (online) per card,
  // so every card goes through the same rule and a card that left the bench meanwhile is simply skipped.
  const selected = bench.filter(p => picked.includes(p.id));
  const selectedTotal = selected.reduce((sum, p) => sum + sellValue(p.rarity), 0);
  const allSelected = selected.length === bench.length;
  const togglePick = (id: string) => setPicked(current => current.includes(id) ? current.filter(other => other !== id) : [...current, id]);
  const sellSelected = () => {
    selected.forEach(p => { if (online) marketSellOnline(p.id); else dispatch({ type: 'SELL_PLAYER', playerId: p.id }); });
    setSellReview(false);
    setPicked([]);
  };

  const sellPanel = bench.length === 0 ? (
    <EmptyState title="Sem reservas para vender" description={`Suas contratações e as reservas do draft aparecem aqui. Para vender um titular, mova-o para o banco em ${names.clubName}.`} />
  ) : (
    <>
      <div className="shop-flow__sell-head">
        <div className="min-w-0">
          <div className="text-[15px] font-black leading-tight text-[var(--ui-text)]">{bench.length} {bench.length === 1 ? 'reserva' : 'reservas'}</div>
          <div className="mt-0.5 flex items-center gap-1 text-[13px] text-[var(--ui-text-muted)]">Valem <b className="inline-flex items-center gap-1 text-[var(--ui-brand-strong)]"><CoinIcon />{bench.reduce((sum, p) => sum + sellValue(p.rarity), 0)}</b></div>
        </div>
        {bench.length > 1 ? (
          <Button intent="secondary" size="small" className="shrink-0" onClick={() => setPicked(allSelected ? [] : bench.map(p => p.id))}>
            {allSelected ? 'Limpar' : 'Selecionar todas'}
          </Button>
        ) : null}
      </div>
      <div className={isPhone ? 'mt-4 grid grid-cols-2 justify-items-center gap-x-3 gap-y-5' : 'shop-flow__cards mt-4'}>
        {bench.map(p => {
          const isPicked = picked.includes(p.id);
          return (
            <button key={p.id} type="button" className="shop-flow__deal shop-flow__pick" data-picked={isPicked || undefined} aria-pressed={isPicked}
              aria-label={`${p.shortName}, vale ${sellValue(p.rarity)} créditos`} onClick={() => togglePick(p.id)}>
              <span className="shop-flow__pick-card">
                <PlayerCard player={p} effectiveStats={ownStats[p.id]} compact lite showAlbumLevel />
                {isPicked ? <ChoiceCheck size="small" className="shop-flow__pick-mark" /> : <span className="shop-flow__pick-mark shop-flow__pick-mark--empty" aria-hidden="true" />}
              </span>
              <span className="shop-flow__pick-value"><CoinIcon />{sellValue(p.rarity)}</span>
            </button>
          );
        })}
      </div>
      {selected.length > 0 ? (
        <>
        <div className="shop-flow__batch-spacer" aria-hidden="true" />
        <div className="shop-flow__batch-bar" role="region" aria-label="Vender selecionadas">
          <span className="min-w-0" aria-live="polite">
            <b className="block text-[15px] leading-tight text-[var(--ui-text)]">{selected.length} {selected.length === 1 ? 'selecionada' : 'selecionadas'}</b>
            <button type="button" className="shop-flow__batch-clear" onClick={() => setPicked([])}>Limpar</button>
          </span>
          <Button intent="danger" size="large" onClick={() => setSellReview(true)}>Vender · <CoinIcon />{selectedTotal}</Button>
        </div>
        </>
      ) : null}
    </>
  );

  const listingsPanel = (
    <ListingsPanel
      state={state}
      bench={bench}
      ownStats={ownStats}
      meId={meId}
      pendingPurchaseIds={pendingMarketPurchaseIds}
      onList={player => setDeal({ kind: 'list', player, stats: ownStats[player.id], minPrice: marketMinPrice(player) })}
      onBuy={(listing, stats) => setDeal({ kind: 'buy', player: listing.player, stats, price: listing.price, sellerName: listing.sellerName, listingId: listing.id })}
      onCancel={marketCancelOnline}
    />
  );

  const tradesPanel = <TradesPanel state={state} meId={meId} onInvite={tradeInviteOnline} onLeave={tradeLeaveOnline} />;

  return (
    <div className="ui-stack">
      {+showSell + +showListings + +showTrades > 1 ? (
        <Tabs value={view} onValueChange={value => setSubTab(value as MarketView)}>
          <TabList className="ui-tabs--equal xl:mx-auto xl:max-w-3xl" aria-label="Mercado">
            {showSell ? <Tab value="sell"><Coins {...INLINE_ICON} />Vender</Tab> : null}
            {showListings ? <Tab value="listings"><Handshake {...INLINE_ICON} />Anúncios</Tab> : null}
            {showTrades ? <Tab value="trades"><Repeat {...INLINE_ICON} />Trocar</Tab> : null}
          </TabList>
        </Tabs>
      ) : null}

      {view === 'sell' && sellPanel}
      {view === 'listings' && showListings && listingsPanel}
      {view === 'trades' && showTrades && tradesPanel}

      {deal ? <MarketDealModal deal={deal} points={state.points} onClose={() => setDeal(null)} onConfirm={confirmDeal} /> : null}
      {sellReview && selected.length === 1 ? (
        <MarketDealModal deal={{ kind: 'sell', player: selected[0], stats: ownStats[selected[0].id], value: selectedTotal }} points={state.points} onClose={() => setSellReview(false)} onConfirm={sellSelected} />
      ) : null}
      {sellReview && selected.length > 1 ? <MarketBatchSellModal players={selected} stats={ownStats} points={state.points} onClose={() => setSellReview(false)} onConfirm={sellSelected} /> : null}
    </div>
  );
}
