// UCL Immortals — Sala de negociação de troca (mercado online): abre pros dois lados assim que
// o convite é aceito. Cada lado escolhe um ou mais jogadores do PRÓPRIO banco + créditos
// opcionais, vendo a oferta do outro em tempo real, até os dois marcarem "Pronto".
import { memo } from 'react';
import { useGame } from '../../contexts/GameContext';
import PlayerCard, { type PlayerCardStats } from './PlayerCard';
import { Badge, Button, EmptyState, Field, GameModal, Input, StatusBanner } from '../../design-system';
import type { Player } from '@shared/game/gameData';
import { getCardIntrinsicStats } from '@shared/game/gameEngine';
import { teamEffectiveStats } from '../../lib/squadEffectiveStats';
import CoinIcon from './CoinIcon';
import { Repeat } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';
import { ShopActions, ShopTop } from './ShopFlowParts';

// Room updates clone the authoritative state. Keep unchanged trade cards from
// recalculating when only the other side's offer or ready flag changes.
const TradePlayerCard = memo(function TradePlayerCard({ player, effectiveStats, selected, onToggle }: {
  player: Player;
  /** Own reserves show their Meu Time values; the other side's cards stay as base cards. */
  effectiveStats?: PlayerCardStats;
  selected?: boolean;
  onToggle?: (playerId: string) => void;
}) {
  return (
    <PlayerCard
      player={player}
      effectiveStats={effectiveStats}
      compact
      lite
      selected={selected}
      onClick={onToggle ? () => onToggle(player.id) : undefined}
    />
  );
}, (previous, next) => previous.player.id === next.player.id && previous.selected === next.selected
  && previous.effectiveStats?.overall === next.effectiveStats?.overall);

export default function TradeNegotiationModal() {
  const { state, tradeSelectOnline, tradeReadyOnline, tradeLeaveOnline } = useGame();
  const team = state.playerTeam;
  const meId = state.mode === 'online' && team
    ? state.onlinePlayers.find(p => p.team?.id === team.id)?.id
    : undefined;
  const session = state.onlineTradeSessions.find(t => t.status === 'negotiating' && (t.hostId === meId || t.guestId === meId)) ?? null;
  if (!session || !team || !meId) return null;

  const isHost = session.hostId === meId;
  const mySide = isHost ? session.host : session.guest;
  const theirSide = isHost ? session.guest : session.host;
  const myPlayerIds = mySide.playerIds;
  const theirPlayerIds = theirSide.playerIds;
  const theirName = isHost ? session.guestName : session.hostName;
  const theirRoomPlayer = state.onlinePlayers.find(p => p.id === (isHost ? session.guestId : session.hostId));
  const theirBench = theirRoomPlayer?.team?.players.slice(11) ?? [];
  const theirCards = theirBench.filter(p => theirPlayerIds.includes(p.id));

  const bench = team.players.slice(11);
  const ownStats = teamEffectiveStats(team, state.phase === 'knockout', state.points);
  const sameOfferSize = theirPlayerIds.length === 0 || theirPlayerIds.length === myPlayerIds.length;
  const togglePlayer = (playerId: string) => {
    const nextPlayerIds = myPlayerIds.includes(playerId)
      ? myPlayerIds.filter(id => id !== playerId)
      : [...myPlayerIds, playerId];
    tradeSelectOnline(session.id, nextPlayerIds, mySide.creditsDelta);
  };

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) tradeLeaveOnline(session.id); }}
      size="wide"
      className="flex max-h-[90vh] flex-col"
      title={<span className="inline-flex items-center gap-2"><Repeat {...INLINE_ICON} />Negociando com {theirName}</span>}
      stickyTop={<ShopTop points={state.points} />}
      footer={
        <ShopActions>
          <Button intent="ghost" onClick={() => tradeLeaveOnline(session.id)}>Sair</Button>
          <Button
            intent={mySide.ready ? 'secondary' : 'primary'}
            size="large"
            disabled={!myPlayerIds.length || !sameOfferSize}
            onClick={() => tradeReadyOnline(session.id)}
          >
            {mySide.ready ? 'Você está pronto' : 'Marcar pronto'}
          </Button>
        </ShopActions>
      }
    >
      <div className="shop-flow grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* MEU LADO */}
        <section aria-label="Sua oferta">
          <div className="shop-flow__side-head">
            <h3 className="ui-section-label">Sua oferta · {myPlayerIds.length}</h3>
            {mySide.ready ? <Badge tone="success">Pronto</Badge> : null}
          </div>
          <p className="shop-flow__note mb-2">Toque nas reservas para oferecer. As duas ofertas precisam ter o mesmo número de jogadores.</p>
          {bench.length === 0 ? (
            <EmptyState title="Sem reservas para oferecer" />
          ) : (
            <div className="shop-flow__cards">
              {bench.map(p => (
                <TradePlayerCard
                  key={p.id}
                  player={p}
                  effectiveStats={ownStats[p.id]}
                  selected={myPlayerIds.includes(p.id)}
                  onToggle={togglePlayer}
                />
              ))}
            </div>
          )}
          <Field label="Créditos extras (opcional)" htmlFor="trade-credits" className="mt-3">
            <Input
              id="trade-credits"
              type="number"
              inputMode="numeric"
              min={0}
              value={mySide.creditsDelta}
              onChange={e => tradeSelectOnline(session.id, myPlayerIds, Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
              placeholder="0"
            />
          </Field>
        </section>

        {/* LADO DO OUTRO */}
        <section aria-label={`Oferta de ${theirName}`}>
          <div className="shop-flow__side-head">
            <h3 className="ui-section-label">Oferta de {theirName} · {theirPlayerIds.length}</h3>
            {theirSide.ready ? <Badge tone="success">Pronto</Badge> : null}
          </div>
          {theirCards.length > 0 ? (
            <div className="shop-flow__cards">
              {/* The other side's cards show what travels with them, not their team bonuses. */}
              {theirCards.map(player => <TradePlayerCard key={player.id} player={player} effectiveStats={getCardIntrinsicStats(player, { isKnockout: state.phase === 'knockout' })} />)}
            </div>
          ) : (
            <EmptyState title="Ainda escolhendo…" />
          )}
          {theirSide.creditsDelta > 0 && (
            <p className="mt-3 text-center text-sm text-[var(--ui-text-soft)]">
              + <b className="text-[var(--ui-brand)]"><CoinIcon />{theirSide.creditsDelta}</b> extra
            </p>
          )}
          {!sameOfferSize ? (
            <StatusBanner tone="warning" className="mt-3">As duas ofertas precisam ter o mesmo número de jogadores.</StatusBanner>
          ) : null}
        </section>
      </div>
    </GameModal>
  );
}
