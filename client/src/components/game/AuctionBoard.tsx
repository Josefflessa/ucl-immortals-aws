import { useEffect, useState } from 'react';
import { Clock, Gavel, Minus, Plus, SkipForward } from 'lucide-react';
import { POS_PT } from '@shared/game/gameData';
import { getFormation } from '@shared/game/formationVariants';
import { AUCTION_LOT_SECONDS, AUCTION_MIN_INCREMENT, auctionMaxBidFor, canBidOnLot, nextRequiredBid, openSlotsOf, type AuctionState } from '@shared/game/auction';
import PlayerCard from './PlayerCard';
import { useHiddenCardInfo } from './hiddenCardInfo';
import { useChemistryOff } from '../../hooks/useChemistryOff';
import PlayerAvatar from './PlayerAvatar';
import TeamView from './draft/TeamView';
import SecondaryBadges from './SecondaryBadges';
import Crest from './Crest';
import CoinIcon from './CoinIcon';
import CompetitionExitControl from './CompetitionExitControl';
import DraftTabs, { type DraftTab } from './draft/DraftTabs';
import { AppShell, Button, FixedActionBar, ObjIcon, PageContainer, Panel, PanelHeader, PanelTitle, TopBar } from '../../design-system';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { playSound } from '../../audio/uiSound';
import { serverNow } from '../../lib/realtimeSocket';

const SECTOR_ROLES: ReadonlyArray<[string, readonly string[]]> = [
  ['GOL', ['GK']],
  ['DEF', ['CB', 'LB', 'RB', 'LWB', 'RWB']],
  ['MEI', ['CDM', 'CM', 'CAM', 'LM', 'RM']],
  ['ATA', ['ST', 'CF', 'LW', 'RW']],
];

function SaleRow({ sale, state, viewerId }: { sale: AuctionState['history'][number]; state: AuctionState; viewerId: string }) {
  const hidden = useHiddenCardInfo();
  const buyer = sale.winnerId ? state.participants.find(p => p.id === sale.winnerId) : null;
  return (
    <div className="flex items-center justify-between gap-2 px-3.5 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <PlayerAvatar playerId={sale.card.id} photoUrl={sale.card.photoUrl} rarity={sale.card.rarity} size={32} rounded="rounded-md" />
        <div className="min-w-0">
          <div className="truncate text-body-sm font-bold text-[var(--ui-text)]">{sale.card.shortName}</div>
          <div className="text-[11px] font-semibold text-[var(--ui-text-muted)]">{[hidden.has('position') ? '?' : POS_PT[sale.card.position] ?? sale.card.position, hidden.has('overall') ? '' : sale.card.overall].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
      {buyer ? (
        <span className="inline-flex shrink-0 items-center gap-2 text-body-sm font-semibold text-[var(--ui-text-soft)] tabular-nums">
          <Crest crestId={buyer.crestId} name={buyer.name} size={26} />
          {buyer.id === viewerId ? 'Você' : buyer.name}
          <span className="inline-flex items-center gap-1 font-bold text-[var(--ui-brand-strong)]"><CoinIcon size={14} />{sale.price}</span>
        </span>
      ) : <span className="shrink-0 text-caption text-[var(--ui-text-faint)]">Sem lance</span>}
    </div>
  );
}

export default function AuctionBoard({ state, viewerId, onBid, onPass, onSwap, onContinue }: {
  state: AuctionState;
  viewerId: string;
  onBid: (amount: number) => void;
  onPass: () => void;
  onSwap?: (indexA: number, indexB: number) => void;
  onContinue?: () => void;
}) {
  const [now, setNow] = useState(() => serverNow());
  const [sideTab, setSideTab] = useState<DraftTab>('team');
  /** Elenco mostrado na aba lateral: o seu ou o de um rival tocado na faixa do topo. */
  const [viewId, setViewId] = useState(viewerId);
  const phone = useMediaQuery('(max-width: 639px)');
  const chemOff = useChemistryOff();
  const hidden = useHiddenCardInfo();
  /** Valor escolhido no seletor; 0 = o lance mínimo. Volta ao mínimo a cada lote. */
  const [picked, setPicked] = useState(0);
  const lot = state.lot;
  useEffect(() => setPicked(0), [lot?.index]);

  useEffect(() => {
    if (!lot || state.finished) return undefined;
    const id = window.setInterval(() => setNow(serverNow()), 100);
    return () => window.clearInterval(id);
  }, [lot?.index, lot?.endsAt, state.finished]);

  const me = state.participants.find(p => p.id === viewerId);
  const viewed = state.participants.find(p => p.id === viewId) ?? me;
  const viewedFormation = viewed ? getFormation(viewed.formationId) : undefined;
  const maxBid = me ? auctionMaxBidFor(me) : 0;
  const required = lot ? nextRequiredBid(lot) : 0;
  const canBid = Boolean(me && lot && canBidOnLot(me, lot));
  const isLeading = lot?.leaderId === viewerId;
  const hasPassed = Boolean(lot?.passedIds.includes(viewerId));
  const isFull = Boolean(me && openSlotsOf(me) <= 0);
  const leader = lot?.leaderId ? state.participants.find(p => p.id === lot.leaderId) : null;
  const remainingMs = lot ? Math.max(0, lot.endsAt - now) : 0;
  const lotMs = (state.lotSeconds ?? AUCTION_LOT_SECONDS) * 1000;
  /** Começo do lote seguinte a um arremate: o relógio fica parado no cheio e a faixa anuncia quem levou o anterior. */
  const revealing = remainingMs > lotMs;
  const remainingSec = Math.ceil(Math.min(remainingMs, lotMs) / 1000);
  const timerColor = remainingSec <= 3 ? 'var(--ui-danger)' : remainingSec <= 6 ? 'var(--ui-warning)' : 'var(--ui-brand)';
  const sales = [...state.history].reverse();
  const upcomingSectors = state.showRemaining !== false && state.remainingRoles && !hidden.has('position')
    ? SECTOR_ROLES.map(([label, roles]) => [label, roles.reduce((sum, r) => sum + (state.remainingRoles![r] ?? 0), 0)] as const).filter(([, n]) => n > 0)
    : [];

  const bid = Math.max(required, Math.min(picked, maxBid));
  const warning = Boolean(lot) && remainingSec > 0 && remainingSec <= 3 && !isLeading && !hasPassed && !isFull;
  // Tique nos últimos 3 segundos, só para quem ainda pode agir.
  useEffect(() => { if (warning) playSound('tap'); }, [warning, remainingSec]);
  const lastSale = sales[0];
  const wonLast = Boolean(lastSale && lastSale.winnerId === viewerId);
  useEffect(() => { if (wonLast) playSound('claim'); }, [wonLast, lastSale?.lotIndex]);

  const bidInfo = lot ? (
    <>
      <div className="flex items-center justify-center gap-2 text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-soft)]">
        {leader ? <><Crest crestId={leader.crestId} name={leader.name} size={28} /> {leader.id === viewerId ? 'Você' : leader.name}</> : 'Lance mínimo'}
      </div>
      <div className="inline-flex items-center justify-center gap-2 font-display text-3xl leading-none tabular-nums text-[var(--ui-brand-strong)] sm:mt-1.5 sm:text-5xl">
        <CoinIcon size={28} />{leader ? lot.currentBid : lot.minBid}
      </div>
    </>
  ) : null;
  const actions = (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <Button type="button" intent="secondary" aria-label="Diminuir o lance" disabled={!canBid || bid <= required} onClick={() => setPicked(Math.max(required, bid - AUCTION_MIN_INCREMENT))} className="px-3"><Minus size={18} aria-hidden="true" /></Button>
        <Button type="button" intent="primary" size={phone ? undefined : 'large'} disabled={!canBid} onClick={() => onBid(bid)} className="min-w-0 flex-1">
          <Gavel size={17} aria-hidden="true" />
          {isFull ? 'Elenco completo' : isLeading ? 'Você está levando' : hasPassed ? 'Você passou' : maxBid < required ? 'Sem saldo seguro' : `Dar lance · ${bid}`}
        </Button>
        <Button type="button" intent="secondary" aria-label="Aumentar o lance" disabled={!canBid || bid + AUCTION_MIN_INCREMENT > maxBid} onClick={() => setPicked(bid + AUCTION_MIN_INCREMENT)} className="px-3"><Plus size={18} aria-hidden="true" /></Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[25, 50].map(inc => {
          const target = (lot?.leaderId ? lot.currentBid : lot?.minBid ?? 0) + inc;
          return <Button key={inc} type="button" intent="secondary" size="small" disabled={!canBid || target > maxBid} onClick={() => onBid(target)}>+{inc}</Button>;
        })}
        <Button type="button" intent="ghost" size="small" disabled={isLeading || hasPassed || isFull} onClick={onPass} className="border border-[var(--ui-line-subtle)]">
          <SkipForward size={15} aria-hidden="true" /> Passar
        </Button>
      </div>
      {me && !isFull && maxBid < me.budget ? (
        <p className="hidden items-center justify-center gap-1 text-caption text-[var(--ui-text-faint)] tabular-nums sm:flex">
          Máximo seguro: <CoinIcon size={13} />{maxBid}
        </p>
      ) : null}
    </div>
  );

  return (
    <AppShell>
      <TopBar
        title=""
        className="relative"
        right={(
          <div className="ml-auto flex items-center">
            {me ? <span className="absolute left-1/2 top-1/2 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 font-display text-3xl leading-none tabular-nums text-[var(--ui-brand-strong)]"><CoinIcon size={26} />{me.budget}</span> : null}
            <CompetitionExitControl />
          </div>
        )}
      />

      <PageContainer wide className={`space-y-4 py-4${phone && lot ? ' pb-40' : ''}`}>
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
                const shown = viewed?.id === p.id;
                return (
                  <button
                    type="button"
                    key={p.id}
                    aria-pressed={shown}
                    onClick={() => { setViewId(p.id); setSideTab('team'); }}
                    className={`flex flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${leading ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : passed ? 'border-[var(--ui-danger)]/40 bg-[var(--ui-danger)]/10' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]'}${shown ? ' ring-2 ring-[var(--ui-brand)]/60' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <Crest crestId={p.crestId} name={p.name} size={30} />
                      <div className="min-w-0 truncate text-label font-bold text-[var(--ui-text)]" title={p.name}>{p.name}</div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className={`inline-flex items-center gap-1.5 text-caption font-bold tabular-nums ${leading ? 'text-[var(--ui-brand-strong)]' : passed ? 'text-[var(--ui-danger)]' : 'text-[var(--ui-text-muted)]'}`}>
                        {p.id === viewerId ? <span className="shrink-0 rounded bg-[var(--ui-surface-3)] px-1 text-[10px] font-bold uppercase text-[var(--ui-text-soft)]">Você</span> : null}{leading ? <><Gavel size={12} aria-hidden="true" /> Levando</> : passed ? <><SkipForward size={12} aria-hidden="true" /> Passou</> : done ? 'Fechou' : `${state.squadSize - openSlotsOf(p)}/${state.squadSize}`}
                      </div>
                      <strong className="inline-flex shrink-0 items-center gap-1 font-display text-xl leading-none tabular-nums text-[var(--ui-text)]">
                        <CoinIcon size={14} />{p.budget}
                      </strong>
                    </div>
                  </button>
                );
              })}
            </div>

            {sales[0] ? (
              <div className={`overflow-hidden rounded-xl border transition-colors ${revealing ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]'}`} aria-live="polite">
                <div className="px-3.5 pt-2 text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">{revealing ? (sales[0].winnerId ? 'Vendido!' : 'Ninguém quis') : 'Último arremate'}</div>
                <SaleRow sale={sales[0]} state={state} viewerId={viewerId} />
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
              {/* Active lot stage */}
              <Panel className="overflow-hidden">
                <PanelHeader className="px-5 py-3">
                  <PanelTitle className="flex items-center gap-2">
                    <ObjIcon name="leilao" size={20} /> Lote #{lot.index}{state.maxLots ? <span className="font-semibold text-[var(--ui-text-muted)]"> de {state.maxLots}</span> : null}
                  </PanelTitle>
                  <span role="timer" className={`inline-flex items-center gap-1.5 font-display text-2xl leading-none tabular-nums${warning ? ' animate-pulse' : ''}`} style={{ color: timerColor }}>
                    <Clock size={16} aria-hidden="true" />{remainingSec}
                  </span>
                </PanelHeader>
                <div className="h-1.5 w-full bg-[var(--ui-surface-3)]" aria-hidden="true">
                  <div className="h-full transition-[width] duration-100 ease-linear" style={{ width: `${Math.min(100, (remainingMs / lotMs) * 100)}%`, background: timerColor }} />
                </div>

                <div className="flex flex-col items-center gap-6 p-5 sm:flex-row sm:justify-center sm:gap-8">
                  <div className="relative shrink-0">
                    <PlayerCard player={lot.card} lite scale={phone ? 0.85 : 1} />
                    <SecondaryBadges player={lot.card} />
                  </div>

                  <div className="w-full max-w-xs space-y-4">
                    {phone ? null : <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-4 text-center">{bidInfo}</div>}

                    {phone ? null : actions}
                  </div>
                </div>
                {upcomingSectors.length > 0 ? (
                  <div className="border-t border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-4 py-2 text-center text-caption font-semibold text-[var(--ui-text-muted)] tabular-nums">
                    Ainda vêm: {upcomingSectors.map(([label, n]) => `${label} ${n}`).join(' · ')}
                  </div>
                ) : null}
              </Panel>

              {/* Side panel: Seu elenco | Últimos arremates */}
              <Panel className="overflow-hidden">
                <div className="border-b border-[var(--ui-line-subtle)] p-2">
                  <DraftTabs className="" tabs={[{ id: 'team', label: !viewed || viewed.id === viewerId ? 'Seu elenco' : viewed.name, badge: viewed ? `${state.squadSize - openSlotsOf(viewed)}/${state.squadSize}` : '0' }, { id: 'table', label: 'Arremates', badge: state.history.length }]} value={sideTab} onChange={setSideTab} />
                </div>

                {sideTab === 'team' && viewed && viewedFormation ? (
                  <div className="p-3">
                    <TeamView
                      key={viewed.id}
                      formation={viewedFormation}
                      drafted={viewed.squad}
                      onSwap={viewed.id === viewerId ? onSwap : undefined}
                      showChemLines={!chemOff}
                      className="px-0"
                    />
                  </div>
                ) : sales.length > 0 ? (
                  <div className="max-h-[28rem] divide-y divide-[var(--ui-line-subtle)] overflow-y-auto">
                    {sales.map(sale => <SaleRow key={sale.lotIndex} sale={sale} state={state} viewerId={viewerId} />)}
                  </div>
                ) : (
                  <p className="p-4 text-center text-caption text-[var(--ui-text-faint)]">Nenhum lote encerrado ainda.</p>
                )}
              </Panel>
            </div>
          </>
        ) : null}
      </PageContainer>
      {/* No celular os lances ficam presos embaixo, sempre à mão enquanto o relógio corre. */}
      {phone && lot && !state.finished ? <FixedActionBar className="pt-2" contentClassName="flex-col gap-2"><div className="flex items-center justify-between gap-3 px-1 [&>div:first-child]:mt-0">{bidInfo}</div>{actions}</FixedActionBar> : null}
    </AppShell>
  );
}
