// UCL Immortals — Aba "Mercado", com três sub-abas:
//  • VENDER   — vende reservas PRA BANCA por valor fixo (sellValue). Solo e online.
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
import { Button, EmptyState, Panel, Tab, TabList, Tabs } from '../../design-system';
import CoinIcon from './CoinIcon';
import MarketDealModal, { type MarketDeal } from './MarketDealModal';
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
    if (deal.kind === 'sell') {
      if (online) marketSellOnline(deal.player.id); else dispatch({ type: 'SELL_PLAYER', playerId: deal.player.id });
    } else if (deal.kind === 'buy' && deal.listingId) {
      marketBuyOnline(deal.listingId);
    } else if (deal.kind === 'list') {
      marketListOnline(deal.player.id, Math.max(deal.minPrice, price ?? deal.minPrice));
    }
  };

  const sellPanel = bench.length === 0 ? (
    <EmptyState title="Sem reservas para vender" description={`Suas contratações e as reservas do draft aparecem aqui. Para vender um titular, mova-o para o banco em ${names.clubName}.`} />
  ) : (
    <>
      {isPhone ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
          <div className="min-w-0">
            <div className="text-[15px] font-black text-[var(--ui-text)]">{bench.length} {bench.length === 1 ? 'reserva' : 'reservas'} no banco</div>
            <div className="mt-0.5 text-[12px] leading-snug text-[var(--ui-text-muted)]">A banca paga um valor fixo por raridade. Para vender um titular, passe-o antes para o banco, na tela {names.clubName}.</div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[11px] font-bold text-[var(--ui-text-faint)]">Valem juntas</div>
            <div className="text-base font-black text-[var(--ui-brand-strong)]"><CoinIcon />{bench.reduce((sum, p) => sum + sellValue(p.rarity), 0)}</div>
          </div>
        </div>
      ) : (
        <p className="shop-flow__lead">A banca paga um valor fixo por raridade. Para vender um titular, passe-o antes para o banco, na aba {names.clubName}.</p>
      )}
      <div className={isPhone ? 'mt-4 grid grid-cols-2 justify-items-center gap-x-3 gap-y-5' : 'shop-flow__cards'}>
        {bench.map(p => (
          <button key={p.id} type="button" className="shop-flow__deal" aria-label={`Vender ${p.shortName} por ${sellValue(p.rarity)} créditos`}
            onClick={() => setDeal({ kind: 'sell', player: p, stats: ownStats[p.id], value: sellValue(p.rarity) })}>
            <PlayerCard player={p} effectiveStats={ownStats[p.id]} compact lite showAlbumLevel />
            <span className="shop-flow__deal-tag" data-tone="danger">Vender <CoinIcon />{sellValue(p.rarity)}</span>
          </button>
        ))}
      </div>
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
    </div>
  );
}
