// The draft on a phone. A status strip (a thumbnail of your pitch, the round, the open slots, the clock) sits
// over three views: Opções (the six cards, side by side), Meu time (the pitch with your real cards and the
// candidate as a ghost in the slot it would take) and, online, Mesa (rivals and the pick feed). A dock at the
// foot holds the card in hand and the confirm button. Online, when it is not your turn, Opções turns into a
// waiting panel and the order of picks shows on top.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { POS_PT, type Formation, type Player } from '@shared/game/gameData';
import { draftSlotIndex } from '@shared/game/gameEngine';
import PlayerCard from '../PlayerCard';
import SecondaryBadges from '../SecondaryBadges';
import { albumFrameReachPx } from '../AlbumLevelFrame';
import { PickBar, type DraftLanding } from './PickDock';
import DraftTabs, { type DraftTab, type DraftTabSpec } from './DraftTabs';
import TeamView from './TeamView';
import TurnStrip from './TurnStrip';
import WaitingHero from './WaitingHero';
import DraftTable from './DraftTable';
import PickReveal from './PickReveal';
import { turnsUntilMine, type DraftOnline, type DraftPick } from './draftTypes';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const GAP = 12;
const SIDE_PAD = 12;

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
  /** Swaps two of the cards already drafted (hold a card, then tap another). */
  onSwap?: (indexA: number, indexB: number) => void;
  /** The turn's clock (DraftTimer). */
  timer: ReactNode;
  coachId?: string | null;
  /** Present in an online room. */
  online?: DraftOnline;
  /** The pick being shown to the table between turns (online); the next turn waits for it to end. */
  reveal?: DraftPick | null;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Reserve space inside each column for the outer frame and leave a little visual margin around it. */
const FRAME_SCALE = 0.88;
const CARD_W = 200;

export default function DraftBoardMobile({ round, totalRounds, formation, drafted, options, neededPositions, selectedId, onSelect, onConfirm, onSwap, timer, coachId, online, reveal = null }: DraftBoardMobileProps) {
  const [tab, setTab] = useState<DraftTab>('options');
  const [seenPicks, setSeenPicks] = useState(0);
  const [gridRef, gridWidth] = useSize<HTMLDivElement>();
  // Two columns by three rows, as wide as the screen allows (the page scrolls). A card's frame and glow bleed a few
  // pixels past its box, so the card is drawn a little smaller than its column and the bleed stays inside the gap.
  const scale = gridWidth.width > 0 ? Math.min(0.84, Math.max(0.5, ((gridWidth.width - 2 * SIDE_PAD - GAP) / 2 / CARD_W) * FRAME_SCALE)) : 0.76;
  // The album frames extend above and below the card: the rows leave room for the largest one, so a frame never lands on the tabs, the next row or the page end.
  const reach = albumFrameReachPx(200 * scale, 324 * scale);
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
  const turnsUntilMe = online ? turnsUntilMine(online.order, online.myId) : 0;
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
          ) : neededPositions.map((position, index) => (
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
            <div ref={gridRef} role="group" aria-label="Opções de jogadores" className="grid grid-cols-2 justify-items-center px-3" style={{ columnGap: `${GAP}px`, rowGap: `${reach.top + reach.bottom + 12}px`, paddingTop: reach.top + 8, paddingBottom: reach.bottom + 16 }}>
              {options.map(player => (
                <div key={`${round}-${player.id}`} className={cn('relative flex flex-col items-center gap-1 transition-[transform,opacity,filter] duration-200', selectedId === player.id ? '-translate-y-1 scale-[1.05]' : selectedId ? 'opacity-60 saturate-[.8]' : '')}>
                  <PlayerCard
                    player={player}
                    lite
                    showAlbumLevel
                    scale={scale}
                    selected={selectedId === player.id}
                    onClick={() => (selectedId === player.id ? onConfirm(player.id) : onSelect(player.id))}
                  />
                  <SecondaryBadges player={player} scale={scale} />
                </div>
              ))}
            </div>
          ) : (
            <WaitingHero active={activeSeat} turnsUntilMe={turnsUntilMe} timer={timer} lastPick={lastEntry && lastSeat ? { pick: lastEntry, seat: lastSeat } : null} />
          )
        ) : null}
        {tab === 'team' ? (
          <TeamView formation={formation} drafted={drafted} onSwap={onSwap} coachId={coachId} candidate={selected ? { player: selected, slot: selectedLanding.slot } : null} />
        ) : null}
        {tab === 'table' && online ? <DraftTable online={online} /> : null}
      </div>

      {/* No panel under the cards and no confirm chip: tapping the selected card again confirms. The slim bar is for the other views. */}
      {myTurn && !reveal && selected && tab !== 'options' ? (
        <div className="sticky bottom-0 z-(--ui-z-action-bar)">
          <PickBar player={selected} landing={selectedLanding.landing} onConfirm={() => onConfirm(selected.id)} onClear={() => onSelect(null)} />
        </div>
      ) : null}
    </div>
  );
}
