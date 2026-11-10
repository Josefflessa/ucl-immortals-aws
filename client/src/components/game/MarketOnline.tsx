// UCL Immortals — the two online-only screens of the market: the classifieds of the room (buy what others list,
// manage your own listings, list a reserve) and the swaps (who you can invite, and where your own invite stands).
// Presentation only: the parent sends the actions and the server decides them.
import { Handshake, Hourglass, Mail, Repeat, Users } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import type { MarketListing, TradeSession } from '@shared/game/market';
import { Badge, Button, EmptyState } from '../../design-system';
import type { GameState } from '../../contexts/game/state';
import CoinIcon from './CoinIcon';
import Crest from './Crest';
import PlayerCard, { type PlayerCardStats } from './PlayerCard';
import { getCardIntrinsicStats } from '@shared/game/gameEngine';
import './shopFlow.css';

/** A section title with how many things are in it. */
function SectionHead({ title, count }: { title: string; count?: number }) {
  return (
    <div className="shop-flow__section-head">
      <h3 className="ui-section-label">{title}</h3>
      {count != null ? <Badge>{count}</Badge> : null}
    </div>
  );
}

export function ListingsPanel({ state, bench, ownStats, meId, pendingPurchaseIds, onList, onBuy, onCancel }: {
  state: GameState;
  /** My reserves (the ones I can list). */
  bench: Player[];
  ownStats: Record<string, PlayerCardStats | undefined>;
  meId: string | undefined;
  pendingPurchaseIds: ReadonlySet<string>;
  onList: (player: Player) => void;
  onBuy: (listing: MarketListing, stats: PlayerCardStats) => void;
  onCancel: (listingId: string) => void;
}) {
  const team = state.playerTeam;
  const mine = state.onlineMarket.filter(listing => listing.sellerId === meId);
  const others = state.onlineMarket.filter(listing => listing.sellerId !== meId);
  return (
    <div className="space-y-7">
      <section aria-label="À venda na sala">
        <SectionHead title="À venda na sala" count={others.length} />
        {others.length === 0 ? (
          <EmptyState title="Nenhum jogador à venda" />
        ) : (
          <div className="shop-flow__cards">
            {others.map(listing => {
              const alreadyOwn = !!team?.players.some(player => player.id === listing.player.id);
              const buying = pendingPurchaseIds.has(listing.id);
              const short = state.points < listing.price;
              // A listed card shows what it carries with it, not the seller's team bonuses.
              const stats = getCardIntrinsicStats(listing.player, { isKnockout: state.phase === 'knockout' });
              return (
                <button key={listing.id} type="button" className="shop-flow__deal" disabled={alreadyOwn || buying}
                  aria-label={`${listing.player.shortName}, de ${listing.sellerName}, por ${listing.price} créditos${alreadyOwn ? ', você já tem esse jogador' : short ? `, faltam ${listing.price - state.points}` : ''}`}
                  onClick={() => onBuy(listing, stats)}>
                  <PlayerCard player={listing.player} effectiveStats={stats} compact lite />
                  <span className="shop-flow__deal-meta">{listing.sellerName}</span>
                  <span className="shop-flow__deal-tag" data-tone={alreadyOwn || short ? 'muted' : 'brand'}>
                    {buying ? 'Comprando…' : alreadyOwn ? 'Já possui' : <><CoinIcon />{listing.price}</>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {mine.length > 0 ? (
        <section aria-label="Seus anúncios">
          <SectionHead title="Seus anúncios" count={mine.length} />
          <div className="shop-flow__cards">
            {mine.map(listing => (
              <div key={listing.id} className="shop-flow__deal">
                <PlayerCard player={listing.player} effectiveStats={getCardIntrinsicStats(listing.player, { isKnockout: state.phase === 'knockout' })} compact lite />
                <span className="shop-flow__deal-tag" data-tone="brand"><CoinIcon />{listing.price}</span>
                <Button intent="ghost" size="small" onClick={() => onCancel(listing.id)}>Cancelar</Button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="Anunciar um jogador">
        <SectionHead title="Anunciar um jogador" count={bench.length} />
        {bench.length === 0 ? (
          <EmptyState title="Sem reservas para anunciar" />
        ) : (
          <div className="shop-flow__cards">
            {bench.map(player => (
              <button key={player.id} type="button" className="shop-flow__deal" aria-label={`Anunciar ${player.shortName}`} onClick={() => onList(player)}>
                <PlayerCard player={player} effectiveStats={ownStats[player.id]} compact lite showAlbumLevel />
                <span className="shop-flow__deal-tag">Anunciar</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

type Reason = 'busy' | 'bench';
const REASON_TEXT: Record<Reason, string> = { busy: 'Em negociação', bench: 'Sem reservas' };

/** Where my own invite or negotiation stands. */
function SessionCard({ session, meId, onLeave }: { session: TradeSession; meId: string | undefined; onLeave: (id: string) => void }) {
  const iAmHost = session.hostId === meId;
  const other = iAmHost ? session.guestName : session.hostName;
  const waiting = session.status === 'invite' && iAmHost;
  const received = session.status === 'invite' && !iAmHost;
  const Icon = waiting ? Hourglass : received ? Mail : Repeat;
  const title = waiting ? 'Convite enviado' : received ? 'Convite recebido' : 'Negociando';
  return (
    <div className="shop-flow__trade-state" role="status">
      <span className="shop-flow__trade-icon" aria-hidden="true"><Icon size={22} /></span>
      <div className="min-w-0 flex-1">
        <div className="shop-flow__trade-title">{title}</div>
        <div className="shop-flow__trade-sub">{waiting ? 'Aguardando ' : received ? 'De ' : 'Com '}<b>{other}</b></div>
      </div>
      {received ? null : (
        <Button intent="secondary" onClick={() => onLeave(session.id)}>{waiting ? 'Cancelar' : 'Sair'}</Button>
      )}
    </div>
  );
}

export function TradesPanel({ state, meId, onInvite, onLeave }: {
  state: GameState;
  meId: string | undefined;
  onInvite: (playerId: string) => void;
  onLeave: (sessionId: string) => void;
}) {
  const mySession = state.onlineTradeSessions.find(session => session.hostId === meId || session.guestId === meId) ?? null;
  const busyIds = new Set(state.onlineTradeSessions.flatMap(session => [session.hostId, session.guestId]));
  // Someone who left the room is not in the list at all; the others show why they cannot be invited right now.
  const others = state.onlinePlayers.filter(player => player.id !== meId && player.team && player.connected);
  const reasonOf = (player: (typeof others)[number]): Reason | null => {
    if (busyIds.has(player.id)) return 'busy';
    if ((player.team?.players.length ?? 0) <= 11) return 'bench';
    return null;
  };
  return (
    <div className="space-y-7">
      {mySession ? <SessionCard session={mySession} meId={meId} onLeave={onLeave} /> : null}
      <section aria-label="Jogadores da sala">
        <SectionHead title="Jogadores da sala" count={others.length} />
        {others.length === 0 ? (
          <EmptyState icon={<Users size={22} aria-hidden="true" />} title="Ninguém mais na sala" />
        ) : (
          <ul className="space-y-2">
            {others.map(player => {
              const reserves = Math.max(0, (player.team?.players.length ?? 0) - 11);
              const reason = reasonOf(player);
              const canInvite = !mySession && !reason;
              return (
                <li key={player.id} className="shop-flow__trade-row" data-off={reason ? '' : undefined}>
                  <Crest crestId={player.crestId} name={player.team?.name ?? player.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="shop-flow__trade-title">{player.name}</div>
                    <div className="shop-flow__trade-sub">{reserves} {reserves === 1 ? 'reserva' : 'reservas'}</div>
                  </div>
                  {reason ? (
                    <Badge tone={reason === 'busy' ? 'info' : 'default'}>{REASON_TEXT[reason]}</Badge>
                  ) : (
                    <Button intent="secondary" disabled={!canInvite} onClick={() => onInvite(player.id)}>
                      <Handshake size={16} aria-hidden="true" />Convidar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
