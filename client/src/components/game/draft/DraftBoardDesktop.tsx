// The draft on a PC (1280px and up): the same parts as the phone board, laid out for the width. A status strip
// (round, open slots, the clock) over the six cards in two rows of three, and the card in hand with where it
// would play and its hidden attributes under them. A fixed rail on the right holds "Meu time" (the pitch with the
// candidate as a ghost in its slot) and, online, "Mesa". Keys: 1 to 6 pick a card, Enter confirms, Esc puts it back.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Eye, Snowflake } from 'lucide-react';
import { POS_PT, type Formation, type Player } from '@shared/game/gameData';
import { draftSlotIndex, getDraftCardStats } from '@shared/game/gameEngine';
import { activePlayerTraits, getTraitInfo, traitEffectLabel, traitLabel } from '@shared/game/traits';
import { Button, PageContainer, SplitLayout } from '../../../design-system';
import { useMediaQuery } from '../../../lib/useMediaQuery';
import { cn } from '../../../lib/utils';
import PlayerCard from '../PlayerCard';
import SecondaryBadges from '../SecondaryBadges';
import { albumFrameReachPx } from '../AlbumLevelFrame';
import PlaystyleIcon from '../PlaystyleIcon';
import { LandingChip, type DraftLanding } from './PickDock';
import DraftTabs, { type DraftTab, type DraftTabSpec } from './DraftTabs';
import TeamView from './TeamView';
import TurnStrip from './TurnStrip';
import WaitingHero from './WaitingHero';
import DraftTable from './DraftTable';
import PickReveal from './PickReveal';
import { turnsUntilMine, type DraftOnline, type DraftPick } from './draftTypes';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
// Height of the key hint (1 to 6) that sits above each card's frame.
const KEY_HINT = 22;

interface DraftBoardDesktopProps {
  round: number;
  totalRounds: number;
  formation: Formation;
  /** One entry per slot (the starting XI first, then the bench). */
  drafted: readonly (Player | null | undefined)[];
  options: readonly Player[];
  neededPositions: readonly string[];
  selectedId: string | null;
  onSelect: (playerId: string | null) => void;
  onConfirm: (playerId: string) => void;
  /** Swaps two of the cards already drafted (drag on the PC, hold and tap on the phone). */
  onSwap?: (indexA: number, indexB: number) => void;
  /** The turn's clock (DraftTimer). */
  timer: ReactNode;
  coachId?: string | null;
  online?: DraftOnline;
  reveal?: DraftPick | null;
}

/** The card in hand: where it would play, the attributes the card does not show and its playstyles. */
function SelectedPanel({ player, landing, onConfirm, onClear }: { player: Player; landing: DraftLanding; onConfirm: () => void; onClear: () => void }) {
  // Playstyles retired from the ruleset can still sit in old saved or online drafts.
  const traits = activePlayerTraits(player.traits).filter(trait => getTraitInfo(trait));
  const hidden = getDraftCardStats(player);
  return (
    <section aria-label="Carta escolhida" className="mx-auto mt-2 flex w-full max-w-[860px] flex-wrap items-start gap-x-6 gap-y-3 rounded-xl border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] p-4" style={GAME}>
      <div className="min-w-[220px] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-2xl uppercase leading-none tracking-display text-[var(--ui-text)]">{player.shortName}</span>
          <LandingChip landing={landing} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--ui-text-muted)]">
          <span className="inline-flex items-center gap-1.5" title="Visão influencia a criação de jogadas e pode ativar a habilidade do Guardiola.">
            <Eye size={14} strokeWidth={2.5} aria-hidden="true" />Visão <b className="text-[var(--ui-text)]">{hidden.vision}</b>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Compostura é a frieza nos momentos decisivos, nos pênaltis e na escolha do batedor.">
            <Snowflake size={14} strokeWidth={2.5} aria-hidden="true" />Compostura <b className="text-[var(--ui-text)]">{hidden.composure}</b>
          </span>
        </div>
        {traits.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-1">
            {traits.map(trait => {
              const info = getTraitInfo(trait);
              const rolled = trait === player.rolledTrait;
              return (
                <li key={trait} className="flex items-baseline gap-1.5 text-[13px]">
                  <PlaystyleIcon trait={trait} fallback={info?.icon} size={14} color="var(--ui-brand)" className="shrink-0 translate-y-0.5" />
                  <span className="shrink-0 font-black" style={{ color: rolled ? 'var(--ui-brand-strong)' : 'var(--ui-text)' }}>{rolled ? `${traitLabel(trait)} (sorteada)` : traitLabel(trait)}</span>
                  <span className="text-[var(--ui-text-muted)]">{traitEffectLabel(trait) || 'sem efeito direto'}</span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-2">
        <Button type="button" intent="primary" size="large" onClick={onConfirm}>CONFIRMAR ESCOLHA ✓</Button>
        <button type="button" onClick={onClear} className="min-h-9 rounded-lg px-3 text-[13px] font-bold text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]">Desmarcar (Esc)</button>
      </div>
    </section>
  );
}

export default function DraftBoardDesktop({ round, totalRounds, formation, drafted, options, neededPositions, selectedId, onSelect, onConfirm, onSwap, timer, coachId, online, reveal = null }: DraftBoardDesktopProps) {
  const [tab, setTab] = useState<DraftTab>('team');
  const [seenPicks, setSeenPicks] = useState(0);
  const wide = useMediaQuery('(min-width: 1536px)');
  // 1440x900 laptops: smaller cards so the 3x2 grid fits without scrolling the page.
  const short = useMediaQuery('(max-height: 960px)');
  // Campo do "Meu time": a largura sai da altura da janela (campo é 1,7x mais alto que largo), entre 400 e 600 px.
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const fieldWidth = Math.round(Math.min(600, Math.max(400, (viewportHeight - 130) / 1.7)));
  const cardScale = short ? 0.78 : wide ? 1 : 0.92;
  // The album frames reach past the card on every side: the grid leaves room for the largest one, so a frame never lands on a neighbour, the key hint, the status strip or the card panel.
  const reach = albumFrameReachPx(200 * cardScale, 324 * cardScale);
  const starters = formation.positions.length;
  const startersDone = drafted.filter(Boolean).length >= starters;
  const myTurn = !online || online.activeId === online.myId;
  const historyLength = online?.history.length ?? 0;
  const selected = myTurn ? options.find(player => player.id === selectedId) ?? null : null;

  useEffect(() => { if (tab === 'table') setSeenPicks(historyLength); }, [tab, historyLength]);

  // Keyboard: 1 to 6 pick (the same number again confirms, like a second click), Enter confirms, Esc puts the card back.
  // Never while a dialog or a field has the focus. A focused button keeps its own Enter, but the numbers and Esc still work
  // (after "Novas opções" the focus stays on that button, and the shortcuts used to stop).
  useEffect(() => {
    if (!myTurn || reveal) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < options.length) {
        const id = options[index].id;
        if (id === selectedId) onConfirm(id); else onSelect(id);
        event.preventDefault();
      }
      else if (event.key === 'Enter' && selectedId && !target?.closest('button, a')) { onConfirm(selectedId); event.preventDefault(); }
      else if (event.key === 'Escape' && selectedId) { onSelect(null); event.preventDefault(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [myTurn, reveal, options, selectedId, onSelect, onConfirm]);

  const index = selected ? draftSlotIndex(formation.id, [...drafted] as (Player | null)[], selected) : -1;
  const landing: DraftLanding = !selected || index < 0 ? null : index >= starters ? { kind: 'bench' } : { kind: 'slot', label: POS_PT[formation.positions[index].role] ?? formation.positions[index].role };
  const slot = selected && index >= 0 && index < starters ? index : null;

  const activeSeat = online?.seats.find(seat => seat.id === online.activeId);
  const turnsUntilMe = online ? turnsUntilMine(online.order, online.myId) : 0;
  const lastEntry = online && online.history.length ? online.history[online.history.length - 1] : null;
  const lastSeat = lastEntry ? online?.seats.find(seat => seat.id === lastEntry.seatId) : undefined;

  const tabs: DraftTabSpec[] = [
    { id: 'team', label: online ? 'Time' : 'Meu time', badge: `${drafted.filter(Boolean).length}/${totalRounds}` },
    ...(online ? [{ id: 'table' as const, label: 'Mesa', attention: historyLength > seenPicks }] : []),
  ];

  const rail = (
    <div className="flex flex-col gap-3">
      {online ? <DraftTabs tabs={tabs} value={tab} onChange={setTab} className="mx-0" /> : null}
      {tab === 'team' || !online ? (
        <TeamView formation={formation} drafted={drafted} onSwap={onSwap} coachId={coachId} className="px-0" fieldWidth={fieldWidth} candidate={selected ? { player: selected, slot } : null} />
      ) : (
        <DraftTable online={online} />
      )}
    </div>
  );

  return (
    <PageContainer className="flex flex-1 flex-col gap-3 py-4 xl:max-w-(--ui-page-wide)" style={{ '--ui-rail-w': `${fieldWidth + 40}px` } as CSSProperties}>
      {online ? <TurnStrip seats={online.seats} order={online.order} myId={online.myId} /> : null}
      <SplitLayout aside={rail}>
        <section aria-label="Situação do draft" className="mb-4 flex items-center gap-4 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3">
          <div className="font-display leading-none tabular-nums">
            <span className="text-[40px] text-[var(--ui-text)]">{round}</span>
            <span className="text-lg text-[var(--ui-text-faint)]">/{totalRounds}</span>
          </div>
          <div className="min-w-0 flex-1" style={GAME}>
            <div className="mb-1 text-xs font-bold tracking-wide-caps text-[var(--ui-text-faint)]">{startersDone ? 'BANCO' : 'POSIÇÕES RESTANTES'}</div>
            <div className="flex flex-wrap gap-1.5">
              {startersDone ? (
                <span className="text-sm text-[var(--ui-text-muted)]">Escolha para o banco.</span>
              ) : neededPositions.map((position, i) => (
                <span key={`${position}-${i}`} className="rounded px-2 py-1 font-display text-sm font-black leading-none text-[var(--ui-brand)]" style={{ background: '#C9A84C22', border: '1px solid #C9A84C44' }}>
                  {POS_PT[position] ?? position}
                </span>
              ))}
            </div>
          </div>
          {myTurn && !reveal ? timer : null}
        </section>

        {reveal && online ? (
          <div className="mx-auto max-w-[460px]"><PickReveal pick={reveal} seat={online.seats.find(seat => seat.id === reveal.seatId)} mine={reveal.seatId === online.myId} /></div>
        ) : myTurn || !online || !activeSeat ? (
          <>
            <div role="group" aria-label="Opções de jogadores" className="grid grid-cols-3 justify-items-center px-2" style={{ columnGap: reach.left + reach.right + 16, rowGap: reach.top + reach.bottom + KEY_HINT + 12, paddingTop: reach.top + KEY_HINT + 12, paddingBottom: reach.bottom + 16 }}>
              {options.map((player, i) => (
                <div key={`${round}-${player.id}`} className={cn('relative flex flex-col items-center gap-1 transition-[transform,opacity] duration-200', selectedId === player.id ? '-translate-y-1' : selectedId ? 'opacity-70' : '')}>
                  <PlayerCard
                    player={player}
                    lite
                    showAlbumLevel
                    scale={cardScale}
                    selected={selectedId === player.id}
                    onClick={() => (selectedId === player.id ? onConfirm(player.id) : onSelect(player.id))}
                  />
                  <SecondaryBadges player={player} scale={cardScale} />
                  <kbd aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 rounded border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] px-1.5 text-[11px] font-bold leading-5 text-[var(--ui-text-faint)]" style={{ ...GAME, top: -(reach.top + KEY_HINT) }}>{i + 1}</kbd>
                </div>
              ))}
            </div>
            {selected ? (
              <SelectedPanel player={selected} landing={landing} onConfirm={() => onConfirm(selected.id)} onClear={() => onSelect(null)} />
            ) : (
              <p className="text-center text-sm text-[var(--ui-text-muted)]" style={GAME}>Clique em uma carta para ver onde ela joga. Clique de novo para confirmar. Teclas de 1 a 6: a mesma tecla de novo, ou Enter, confirma.</p>
            )}
          </>
        ) : (
          <div className="mx-auto max-w-[620px]"><WaitingHero active={activeSeat} turnsUntilMe={turnsUntilMe} timer={timer} lastPick={lastEntry && lastSeat ? { pick: lastEntry, seat: lastSeat } : null} /></div>
        )}
      </SplitLayout>
    </PageContainer>
  );
}
