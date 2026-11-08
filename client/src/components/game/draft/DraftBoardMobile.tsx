// The draft on a phone. A status strip (a thumbnail of your pitch, the round, the open slots, the clock) sits
// over three views: Opções (the six cards, side by side), Meu time (the pitch with your real cards and the
// candidate as a ghost in the slot it would take) and, online, Mesa (rivals and the pick feed). A dock at the
// foot holds the card in hand and the confirm button. Online, when it is not your turn, Opções turns into a
// waiting panel and the order of picks shows on top.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { POS_PT, type Formation, type Player } from '@shared/game/gameData';
import { draftSlotIndex } from '@shared/game/gameEngine';
import PlayerCard from '../PlayerCard';
import PickDock, { PickBar, LandingChip, type DraftLanding } from './PickDock';
import DraftTabs, { type DraftTab, type DraftTabSpec } from './DraftTabs';
import TeamView from './TeamView';
import TurnStrip from './TurnStrip';
import WaitingHero from './WaitingHero';
import DraftTable from './DraftTable';
import PickReveal from './PickReveal';
import type { DraftOnline, DraftPick } from './draftTypes';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const GAP = 8;
// Album frames (★4 and ★5 have crowns and tips) reach about 20px past a card, top and bottom: the rows are
// spaced so one row's frames never cover the position chip of the row above.
const ROW_GAP = 22;

interface DraftBoardMobileProps {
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
  /** The turn's clock (DraftTimer). */
  timer: ReactNode;
  coachId?: string | null;
  /** Present in an online room. */
  online?: DraftOnline;
  /** The pick being shown to the table between turns (online); the next turn waits for it to end. */
  reveal?: DraftPick | null;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = () => setWidth(element.clientWidth);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export default function DraftBoardMobile({ round, totalRounds, formation, drafted, options, neededPositions, selectedId, onSelect, onConfirm, timer, coachId, online, reveal = null }: DraftBoardMobileProps) {
  const [tab, setTab] = useState<DraftTab>('options');
  const [seenPicks, setSeenPicks] = useState(0);
  const [gridRef, gridWidth] = useWidth<HTMLDivElement>();
  // The cards fill the three columns but never touch: a card's frame and glow bleed a few pixels past its box,
  // so the card is drawn a little smaller than the column and the bleed stays inside the gap.
  const scale = gridWidth > 0 ? Math.min(0.6, Math.max(0.4, ((gridWidth - 2 * GAP) / 3 / 200) * 0.92)) : 0.5;
  const starters = formation.positions.length;
  const startersDone = drafted.filter(Boolean).length >= starters;
  const myTurn = !online || online.activeId === online.myId;
  const historyLength = online?.history.length ?? 0;


  useEffect(() => { if (tab === 'table') setSeenPicks(historyLength); }, [tab, historyLength]);

  const landingOf = (player: Player): { landing: DraftLanding; slot: number | null } => {
    const index = draftSlotIndex(formation.id, [...drafted] as (Player | null)[], player);
    if (index < 0) return { landing: null, slot: null };
    if (index >= starters) return { landing: { kind: 'bench' }, slot: null };
    return { landing: { kind: 'slot', label: POS_PT[formation.positions[index].role] ?? formation.positions[index].role }, slot: index };
  };

  const selected = myTurn ? options.find(player => player.id === selectedId) ?? null : null;
  const selectedLanding = selected ? landingOf(selected) : { landing: null, slot: null };

  const tabs: DraftTabSpec[] = [
    { id: 'options', label: 'Opções', attention: myTurn && !selected && tab !== 'options' },
    { id: 'team', label: online ? 'Time' : 'Meu time', badge: `${drafted.filter(Boolean).length}/${totalRounds}` },
    ...(online ? [{ id: 'table' as const, label: 'Mesa', attention: historyLength > seenPicks }] : []),
  ];

  const activeSeat = online?.seats.find(seat => seat.id === online.activeId);
  const turnsUntilMe = online ? Math.max(0, online.order.findIndex(turn => turn.seatId === online.myId) - 1) : 0;
  const lastEntry = online && online.history.length ? online.history[online.history.length - 1] : null;
  const lastSeat = lastEntry ? online?.seats.find(seat => seat.id === lastEntry.seatId) : undefined;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col">
      {online ? <TurnStrip seats={online.seats} order={online.order} myId={online.myId} /> : null}

      <section aria-label="Situação do draft" className="flex items-center gap-3 px-4 py-2">
        <div className="font-display leading-none tabular-nums">
          <span className="text-[30px] text-[var(--ui-text)]">{round}</span>
          <span className="text-base text-[var(--ui-text-faint)]">/{totalRounds}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap gap-1">
          {startersDone ? (
            <span className="text-xs text-[var(--ui-text-muted)]" style={GAME}>Escolha para o banco.</span>
          ) : neededPositions.slice(0, 7).map((position, index) => (
            <span key={`${position}-${index}`} className="rounded px-1.5 py-0.5 font-display text-xs font-black leading-none text-[var(--ui-brand)]" style={{ background: '#C9A84C22', border: '1px solid #C9A84C44' }}>
              {POS_PT[position] ?? position}
            </span>
          ))}
        </div>
        {myTurn && !reveal ? timer : null}
      </section>

      <DraftTabs tabs={tabs} value={tab} onChange={setTab} />

      <div className="flex-1 pt-3 pb-3">
        {tab === 'options' && reveal && online ? (
          <PickReveal pick={reveal} seat={online.seats.find(seat => seat.id === reveal.seatId)} mine={reveal.seatId === online.myId} />
        ) : null}
        {tab === 'options' && !reveal ? (
          myTurn || !online || !activeSeat ? (
            <div ref={gridRef} role="group" aria-label="Opções de jogadores" className="grid grid-cols-3 justify-items-center px-2 pt-6" style={{ columnGap: `${GAP}px`, rowGap: `${ROW_GAP}px` }}>
              {options.map(player => (
                <div key={`${round}-${player.id}`} className={cn('flex flex-col items-center gap-1 transition-[transform,opacity,filter] duration-200', selectedId === player.id ? '-translate-y-1 scale-[1.05]' : selectedId ? 'opacity-60 saturate-[.8]' : '')}>
                  <PlayerCard
                    player={player}
                    lite
                    showAlbumLevel
                    scale={scale}
                    selected={selectedId === player.id}
                    onClick={() => (selectedId === player.id ? onConfirm(player.id) : onSelect(player.id))}
                  />
                  <span className="mt-2.5 flex min-h-[16px] items-center"><LandingChip landing={landingOf(player).landing} /></span>
                </div>
              ))}
            </div>
          ) : (
            <WaitingHero active={activeSeat} turnsUntilMe={turnsUntilMe} timer={timer} lastPick={lastEntry && lastSeat ? { pick: lastEntry, seat: lastSeat } : null} />
          )
        ) : null}
        {tab === 'team' ? (
          <TeamView formation={formation} drafted={drafted} coachId={coachId} candidate={selected ? { player: selected, slot: selectedLanding.slot } : null} />
        ) : null}
        {tab === 'table' && online ? <DraftTable online={online} /> : null}
      </div>

      {/* Nothing is docked until a card is selected: no empty panel taking room from the cards. */}
      {myTurn && !reveal && selected ? (
        <div className="sticky bottom-0 z-(--ui-z-action-bar)">
          {tab === 'options' ? (
            <PickDock player={selected} landing={selectedLanding.landing} onConfirm={() => onConfirm(selected.id)} onClear={() => onSelect(null)} />
          ) : (
            <PickBar player={selected} landing={selectedLanding.landing} onConfirm={() => onConfirm(selected.id)} onClear={() => onSelect(null)} />
          )}
        </div>
      ) : null}
    </div>
  );
}
