import { useEffect, useState } from 'react';
import { Clock, Gavel, SkipForward } from 'lucide-react';
import { POS_PT, type Player } from '@shared/game/gameData';
import { getChemistryLinks } from '@shared/game/gameEngine';
import { getFormation } from '@shared/game/formationVariants';
import { AUCTION_LOT_SECONDS, auctionMaxBidFor, canBidOnLot, nextRequiredBid, openSlotsOf, type AuctionState } from '@shared/game/auction';
import PlayerCard from './PlayerCard';
import PlayerAvatar from './PlayerAvatar';
import FormationField from './FormationField';
import SecondaryBadges from './SecondaryBadges';
import Crest from './Crest';
import CoinIcon from './CoinIcon';
import CompetitionExitControl from './CompetitionExitControl';
import DraftTabs, { type DraftTab } from './draft/DraftTabs';
import { AppShell, Button, ObjIcon, PageContainer, Panel, PanelHeader, PanelTitle, TopBar } from '../../design-system';

export default function AuctionBoard({ state, viewerId, onBid, onPass, onContinue }: {
  state: AuctionState;
  viewerId: string;
  onBid: (amount: number) => void;
  onPass: () => void;
  onContinue?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [sideTab, setSideTab] = useState<DraftTab>('team');
  const lot = state.lot;

  useEffect(() => {
    if (!lot || state.finished) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [lot?.index, lot?.endsAt, state.finished]);

  const me = state.participants.find(p => p.id === viewerId);
  const myFormation = me ? getFormation(me.formationId) : undefined;
  const maxBid = me ? auctionMaxBidFor(me) : 0;
  const required = lot ? nextRequiredBid(lot) : 0;
  const canBid = Boolean(me && lot && canBidOnLot(me, lot));
  const isLeading = lot?.leaderId === viewerId;
  const hasPassed = Boolean(lot?.passedIds.includes(viewerId));
  const isFull = Boolean(me && openSlotsOf(me) <= 0);
  const leader = lot?.leaderId ? state.participants.find(p => p.id === lot.leaderId) : null;
  const remainingMs = lot ? Math.max(0, lot.endsAt - now) : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const timerColor = remainingSec <= 3 ? 'var(--ui-danger)' : remainingSec <= 6 ? 'var(--ui-warning)' : 'var(--ui-brand)';
  const recentSales = [...state.history].reverse().slice(0, 4);

  return (
    <AppShell>
      <TopBar
        title=""
        right={(
          <div className="ml-auto flex items-center gap-3">
            {me ? (
              <div className="flex items-center gap-3 text-body-sm font-bold tabular-nums">
                <span className="inline-flex items-center gap-1 text-[var(--ui-brand-strong)]"><CoinIcon size={16} />{me.budget}</span>
                <span className="text-[var(--ui-text-muted)]">{state.squadSize - openSlotsOf(me)}/{state.squadSize}</span>
              </div>
            ) : null}
            <CompetitionExitControl />
          </div>
        )}
      />

      <PageContainer wide className="space-y-4 py-4">
        {state.finished ? (
          <Panel className="mx-auto max-w-md space-y-4 p-6 text-center">
            <ObjIcon name="leilao" size={48} className="mx-auto" />
            <h2 className="font-display text-3xl uppercase text-[var(--ui-text)]">Leilão encerrado</h2>
            <p className="text-body-sm text-[var(--ui-text-muted)]">Todos os elencos foram montados.</p>
            {onContinue ? <Button type="button" intent="primary" size="large" block onClick={onContinue}>Ir para revisão do elenco</Button> : null}
          </Panel>
        ) : lot ? (
          <>
            {/* Top table strip (inspired by online draft turn rail) */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {state.participants.map(p => {
                const leading = lot.leaderId === p.id;
                const passed = lot.passedIds.includes(p.id);
                const done = openSlotsOf(p) <= 0;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${leading ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]'} ${passed && !leading ? 'opacity-50' : ''}`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Crest crestId={p.crestId} name={p.name} size={24} />
                      <div className="min-w-0">
                        <div className="truncate text-label font-bold text-[var(--ui-text)]">{p.id === viewerId ? 'Você' : p.name}</div>
                        <div className="text-caption text-[var(--ui-text-muted)] tabular-nums">
                          {done ? 'Fechou' : `${state.squadSize - openSlotsOf(p)}/${state.squadSize}`}
                        </div>
                      </div>
                    </div>
                    <strong className="inline-flex shrink-0 items-center gap-1 font-display text-xl leading-none tabular-nums text-[var(--ui-text)]">
                      <CoinIcon size={14} />{p.budget}
                    </strong>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
              {/* Active lot stage */}
              <Panel className="overflow-hidden">
                <PanelHeader className="px-5 py-3">
                  <PanelTitle className="flex items-center gap-2">
                    <ObjIcon name="leilao" size={20} /> Lote #{lot.index}
                  </PanelTitle>
                  <span className="inline-flex items-center gap-1.5 font-display text-2xl leading-none tabular-nums" style={{ color: timerColor }}>
                    <Clock size={16} aria-hidden="true" />{remainingSec}
                  </span>
                </PanelHeader>
                <div className="h-1.5 w-full bg-[var(--ui-surface-3)]" aria-hidden="true">
                  <div className="h-full transition-[width] duration-100 ease-linear" style={{ width: `${Math.min(100, (remainingMs / (AUCTION_LOT_SECONDS * 1000)) * 100)}%`, background: timerColor }} />
                </div>

                <div className="flex flex-col items-center gap-6 p-5 sm:flex-row sm:justify-center sm:gap-8">
                  <div className="relative shrink-0">
                    <PlayerCard player={lot.card} lite />
                    <SecondaryBadges player={lot.card} />
                  </div>

                  <div className="w-full max-w-xs space-y-4">
                    <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">
                        {leader ? <><Crest crestId={leader.crestId} name={leader.name} size={16} /> {leader.id === viewerId ? 'Você' : leader.name}</> : 'Lance mínimo'}
                      </div>
                      <div className="mt-1.5 inline-flex items-center justify-center gap-2 font-display text-5xl leading-none tabular-nums text-[var(--ui-brand-strong)]">
                        <CoinIcon size={28} />{leader ? lot.currentBid : lot.minBid}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Button type="button" intent="primary" size="large" block disabled={!canBid} onClick={() => onBid(required)}>
                        <Gavel size={17} aria-hidden="true" />
                        {isFull ? 'Elenco completo' : isLeading ? 'Você está levando' : hasPassed ? 'Você passou' : maxBid < required ? 'Sem saldo seguro' : `Dar lance · ${required}`}
                      </Button>
                      <div className="grid grid-cols-3 gap-2">
                        {[25, 50].map(inc => {
                          const target = (lot.leaderId ? lot.currentBid : lot.minBid) + inc;
                          return <Button key={inc} type="button" intent="secondary" disabled={!canBid || target > maxBid} onClick={() => onBid(target)}>+{inc}</Button>;
                        })}
                        <Button type="button" intent="ghost" disabled={isLeading || hasPassed || isFull} onClick={onPass} className="border border-[var(--ui-line-subtle)]">
                          <SkipForward size={15} aria-hidden="true" /> Passar
                        </Button>
                      </div>
                      {me && !isFull && maxBid < me.budget ? (
                        <p className="flex items-center justify-center gap-1 text-caption text-[var(--ui-text-faint)] tabular-nums">
                          Máximo seguro: <CoinIcon size={13} />{maxBid}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </Panel>

              {/* Side panel: Seu elenco | Últimos arremates */}
              <Panel className="overflow-hidden">
                <div className="border-b border-[var(--ui-line-subtle)] p-2">
                  <DraftTabs className="" tabs={[{ id: 'team', label: 'Seu elenco', badge: me ? `${state.squadSize - openSlotsOf(me)}/${state.squadSize}` : '0' }, { id: 'table', label: 'Arremates', badge: state.history.length }]} value={sideTab} onChange={setSideTab} />
                </div>

                {sideTab === 'team' && me && myFormation ? (
                  <div className="space-y-3 p-3">
                    <FormationField
                      formation={myFormation}
                      players={me.squad.slice(0, 11).map(p => p ?? undefined)}
                      showAlbumLevel
                      showChemLines
                      chemLinks={getChemistryLinks(me.squad.slice(0, 11).filter((p): p is Player => Boolean(p)))}
                    />
                    {me.squad.slice(11).some(Boolean) ? (
                      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--ui-line-subtle)] pt-2.5">
                        <span className="text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">Banco</span>
                        {me.squad.slice(11).filter((p): p is Player => Boolean(p)).map(pl => (
                          <span key={pl.id} className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-2 py-1 text-caption font-bold text-[var(--ui-text)]">
                            <PlayerAvatar playerId={pl.id} photoUrl={pl.photoUrl} rarity={pl.rarity} size={20} rounded="rounded-sm" />
                            {pl.shortName}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : recentSales.length > 0 ? (
                  <div className="divide-y divide-[var(--ui-line-subtle)]">
                    {recentSales.map(sale => {
                      const buyer = sale.winnerId ? state.participants.find(p => p.id === sale.winnerId) : null;
                      return (
                        <div key={sale.lotIndex} className="flex items-center justify-between gap-2 px-3.5 py-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PlayerAvatar playerId={sale.card.id} photoUrl={sale.card.photoUrl} rarity={sale.card.rarity} size={32} rounded="rounded-md" />
                            <div className="min-w-0">
                              <div className="truncate text-body-sm font-bold text-[var(--ui-text)]">{sale.card.shortName}</div>
                              <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">{POS_PT[sale.card.position] ?? sale.card.position} · {sale.card.overall}</div>
                            </div>
                          </div>
                          {buyer ? (
                            <span className="inline-flex shrink-0 items-center gap-1.5 text-caption text-[var(--ui-text-muted)] tabular-nums">
                              <Crest crestId={buyer.crestId} name={buyer.name} size={16} />
                              {buyer.id === viewerId ? 'Você' : buyer.name}
                              <span className="inline-flex items-center gap-0.5 font-bold text-[var(--ui-brand-strong)]"><CoinIcon size={12} />{sale.price}</span>
                            </span>
                          ) : <span className="shrink-0 text-caption text-[var(--ui-text-faint)]">Sem lance</span>}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="p-4 text-center text-caption text-[var(--ui-text-faint)]">Nenhum lote encerrado ainda.</p>
                )}
              </Panel>
            </div>
          </>
        ) : null}
      </PageContainer>
    </AppShell>
  );
}
