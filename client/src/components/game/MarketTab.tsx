// UCL Immortals — Aba "Mercado", com três sub-abas:
//  • VENDER   — vende reservas PRA BANCA por valor fixo (sellValue): marque uma ou várias e venda juntas. Solo e online.
//  • ANUNCIAR — anuncia reservas pros outros jogadores da sala (P2P, escrow). Só online.
//  • TROCAR   — negociação direta de reservas (+ créditos) com outro jogador. Só online.
// Same pattern as the shop: each card is the button and opens a review (MarketDealModal) with
// the bill; the reducer (solo) or the server (online) decides the deal.
import { useContext, useState } from 'react';
import { useHubTabNames } from '../../hooks/useHubTabNames';
import { MarketPurchasePendingContext, useGame } from '../../contexts/GameContext';
import { sellValue } from '@shared/game/shop';
import { marketMinPrice } from '@shared/game/market';
import { getCardIntrinsicStats } from '@shared/game/gameEngine';
import PlayerCard from './PlayerCard';
import { teamEffectiveStats } from '../../lib/squadEffectiveStats';
import { Button, ChoiceCheck, EmptyState, Panel, Tab, TabList, Tabs } from '../../design-system';
import CoinIcon from './CoinIcon';
import MarketDealModal, { MarketBatchSellModal, type MarketDeal } from './MarketDealModal';
import { Coins, Handshake, Hourglass, Mail, Repeat } from 'lucide-react';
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
  const online = state.mode === 'online';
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
  const view: MarketView = online ? subTab : 'sell'; // solo só tem VENDER

  // 🔄 Trocar: minha sessão ativa (se eu já convidei alguém ou já estou negociando), e quem
  // ainda pode ser convidado (ninguém ocupado em outra sessão, e com jogador no banco).
  const mySession = state.onlineTradeSessions.find(t => t.hostId === meId || t.guestId === meId) ?? null;
  const busyIds = new Set(state.onlineTradeSessions.flatMap(t => [t.hostId, t.guestId]));
  const tradeOpponents = state.onlinePlayers.filter(p => p.id !== meId && !busyIds.has(p.id) && p.team && p.team.players.slice(11).length > 0);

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
        <div className="shop-flow__batch-bar" role="region" aria-label="Vender selecionadas">
          <span className="min-w-0" aria-live="polite">
            <b className="block text-[15px] leading-tight text-[var(--ui-text)]">{selected.length} {selected.length === 1 ? 'selecionada' : 'selecionadas'}</b>
            <button type="button" className="shop-flow__batch-clear" onClick={() => setPicked([])}>Limpar</button>
          </span>
          <Button intent="danger" size="large" onClick={() => setSellReview(true)}>Vender · <CoinIcon />{selectedTotal}</Button>
        </div>
      ) : null}
    </>
  );

  const listingsPanel = (
    <div className="space-y-5">
      <section aria-label="Meu banco">
        <h3 className="ui-section-label mb-2">Meu banco — anuncie</h3>
        {bench.length === 0 ? (
          <EmptyState title="Sem reservas para anunciar" />
        ) : (
          <div className="shop-flow__cards">
            {bench.map(p => (
              <button key={p.id} type="button" className="shop-flow__deal" aria-label={`Anunciar ${p.shortName}`}
                onClick={() => setDeal({ kind: 'list', player: p, stats: ownStats[p.id], minPrice: marketMinPrice(p) })}>
                <PlayerCard player={p} effectiveStats={ownStats[p.id]} compact lite showAlbumLevel />
                <span className="shop-flow__deal-tag">Anunciar</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-label="À venda no mercado">
        <h3 className="ui-section-label mb-2">À venda no mercado</h3>
        {state.onlineMarket.length === 0 ? (
          <EmptyState title="Nenhum jogador à venda" description="Os anúncios da sala aparecem aqui." />
        ) : (
          <div className="shop-flow__cards">
            {state.onlineMarket.map(li => {
              const mine = li.sellerId === meId;
              const alreadyOwn = team.players.some(p => p.id === li.player.id);
              const isBuying = pendingMarketPurchaseIds.has(li.id);
              // A listed card shows what it carries with it, not the seller's team bonuses.
              const stats = getCardIntrinsicStats(li.player, { isKnockout: state.phase === 'knockout' });
              if (mine) {
                return (
                  <div key={li.id} className="shop-flow__deal">
                    <PlayerCard player={li.player} effectiveStats={stats} compact lite />
                    <span className="shop-flow__deal-meta">Seu anúncio · <CoinIcon />{li.price}</span>
                    <Button intent="secondary" size="small" onClick={() => marketCancelOnline(li.id)}>Cancelar anúncio</Button>
                  </div>
                );
              }
              return (
                <button key={li.id} type="button" className="shop-flow__deal" disabled={alreadyOwn || isBuying}
                  aria-label={`${li.player.shortName}, de ${li.sellerName}, por ${li.price} créditos${alreadyOwn ? ' — você já tem esse jogador' : ''}`}
                  onClick={() => setDeal({ kind: 'buy', player: li.player, stats, price: li.price, sellerName: li.sellerName, listingId: li.id })}>
                  <PlayerCard player={li.player} effectiveStats={stats} compact lite />
                  <span className="shop-flow__deal-meta">{li.sellerName}</span>
                  <span className="shop-flow__deal-tag" data-tone={alreadyOwn ? 'muted' : 'brand'}>
                    {isBuying ? 'Comprando…' : alreadyOwn ? 'Já possui' : <>Comprar · <CoinIcon />{li.price}</>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  const tradesPanel = (
    <div className="space-y-4">
      <p className="shop-flow__lead">Convide alguém da sala. Se a pessoa aceitar, a negociação abre para os dois escolherem os jogadores.</p>
      {mySession ? (
        <Panel className="text-center">
          {mySession.status === 'invite' && mySession.hostId === meId ? (
            <>
              <Hourglass size={26} strokeWidth={2.2} className="mx-auto mb-1" aria-hidden="true" />
              <p className="text-sm text-[var(--ui-text-soft)]">Aguardando <b className="text-[var(--ui-text)]">{mySession.guestName}</b> aceitar o convite…</p>
            </>
          ) : mySession.status === 'invite' ? (
            <>
              <Mail size={26} strokeWidth={2.2} className="mx-auto mb-1" aria-hidden="true" />
              <p className="text-sm text-[var(--ui-text-soft)]"><b className="text-[var(--ui-text)]">{mySession.hostName}</b> te convidou para trocar. Responda no convite aberto.</p>
            </>
          ) : (
            <>
              <Repeat size={26} strokeWidth={2.2} className="mx-auto mb-1" aria-hidden="true" />
              <p className="text-sm text-[var(--ui-text-soft)]">Negociando com <b className="text-[var(--ui-text)]">{mySession.hostId === meId ? mySession.guestName : mySession.hostName}</b>.</p>
            </>
          )}
          <Button intent="secondary" className="mt-3" onClick={() => tradeLeaveOnline(mySession.id)}>
            {mySession.status === 'invite' && mySession.hostId === meId ? 'Cancelar convite' : 'Sair da negociação'}
          </Button>
        </Panel>
      ) : (
        <section aria-label="Convidar para trocar">
          <h3 className="ui-section-label mb-2">Convidar para trocar</h3>
          {tradeOpponents.length === 0 ? (
            <EmptyState title="Ninguém disponível agora" description="Só aparecem adversários com reservas e fora de outra negociação." />
          ) : (
            <div className="flex flex-wrap gap-2">
              {tradeOpponents.map(p => (
                <Button key={p.id} intent="secondary" onClick={() => tradeInviteOnline(p.id)}><Handshake size={16} aria-hidden="true" /> {p.name}</Button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );

  return (
    <div className="ui-stack">
      {online ? (
        <Tabs value={subTab} onValueChange={value => setSubTab(value as MarketView)}>
          <TabList className="ui-tabs--equal" aria-label="Mercado">
            <Tab value="sell"><Coins {...INLINE_ICON} />Vender</Tab>
            <Tab value="listings"><Handshake {...INLINE_ICON} />Anunciar</Tab>
            <Tab value="trades"><Repeat {...INLINE_ICON} />Trocar</Tab>
          </TabList>
        </Tabs>
      ) : null}

      {view === 'sell' && sellPanel}
      {view === 'listings' && online && listingsPanel}
      {view === 'trades' && online && tradesPanel}

      {deal ? <MarketDealModal deal={deal} points={state.points} onClose={() => setDeal(null)} onConfirm={confirmDeal} /> : null}
      {sellReview && selected.length === 1 ? (
        <MarketDealModal deal={{ kind: 'sell', player: selected[0], stats: ownStats[selected[0].id], value: selectedTotal }} points={state.points} onClose={() => setSellReview(false)} onConfirm={sellSelected} />
      ) : null}
      {sellReview && selected.length > 1 ? <MarketBatchSellModal players={selected} stats={ownStats} points={state.points} onClose={() => setSellReview(false)} onConfirm={sellSelected} /> : null}
    </div>
  );
}
