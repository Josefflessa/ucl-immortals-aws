// "Meu time" during a draft: the pitch with the real cards (not numbers), the bench and the coach. A card that is
// only being considered is shown in the slot it would take, ringed and tagged "NOVO", so you see how the XI
// would look before you confirm. Also used to look at another player's team in an online room.
import { useState, type DragEvent, type ReactNode } from 'react';
import { Armchair } from 'lucide-react';
import { COACHES, type Coach, type Formation, type Player } from '@shared/game/gameData';
import { getChemistryLinks } from '@shared/game/gameEngine';
import FormationField from '../FormationField';
import PlayerCard from '../PlayerCard';
import { albumFrameReachPx } from '../AlbumLevelFrame';
import { coachColor } from '../coachStyle';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const BENCH_SCALE = 0.5;
// The album frames reach past the cards: the bench leaves room for the largest one so it never lands on the heading or a neighbour.
const BENCH_REACH = albumFrameReachPx(200 * BENCH_SCALE, 324 * BENCH_SCALE);

export interface Candidate {
  player: Player;
  /** The starting slot it would take, or null when it goes to the bench. */
  slot: number | null;
}

interface TeamViewProps {
  formation: Formation;
  drafted: readonly (Player | null | undefined)[];
  candidate?: Candidate | null;
  /** Lets the owner rearrange the cards already drafted. Leave out to look at someone else's team. */
  onSwap?: (indexA: number, indexB: number) => void;
  coachId?: string | null;
  /** Shown above the pitch (a heading, a summary). */
  header?: ReactNode;
  className?: string;
  /** Widest the pitch may be, in px (the phone uses 440, the PC rail a little less). */
  fieldWidth?: number;
  showChemLines?: boolean;
}

/** The coach, as a slim banner in his own colour: portrait, name, philosophy and signature ability. */
function CoachBanner({ coach }: { coach: Coach }) {
  const color = coachColor(coach.id);
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-xl border py-2 pl-2 pr-3" style={{ borderColor: color + '66', background: 'linear-gradient(90deg, ' + color + '30 0%, transparent 75%), var(--ui-surface-1)' }}>
      {coach.photoUrl ? (
        <img src={coach.photoUrl} alt="" className="size-11 shrink-0 rounded-lg object-cover object-top" style={{ border: '2px solid ' + color }} />
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0 rounded-lg" style={{ background: color + '33', border: '2px solid ' + color }} />
      )}
      <div className="min-w-0 flex-1" style={GAME}>
        <div className="text-[10px] font-bold tracking-wide-caps text-[var(--ui-text-faint)] xl:text-xs">TÉCNICO · {coach.philosophy.toUpperCase()}</div>
        <div className="truncate font-display text-xl uppercase leading-tight tracking-display text-[var(--ui-text)]">{coach.name}</div>
        <div className="truncate text-[11px] font-bold xl:text-sm" style={{ color }}>{coach.specialAbilityName}</div>
      </div>
    </div>
  );
}

/** The reserves as half-size cards, with an open slot for each seat still to fill (and the card being considered). */
export function BenchSection({ bench, candidate = null, ghost = -1, className, startIndex = 11, armed = null, onSelect, onDropSlot }: {
  bench: readonly (Player | undefined)[];
  candidate?: Candidate | null;
  ghost?: number;
  className?: string;
  startIndex?: number;
  armed?: number | null;
  onSelect?: (slotIndex: number) => void;
  onDropSlot?: (fromIndex: number, toIndex: number) => void;
}) {
  const canDrag = Boolean(onDropSlot);
  const readSource = (e: DragEvent<HTMLDivElement>) => {
    const n = Number(e.dataTransfer.getData('application/x-ucl-player-index') || e.dataTransfer.getData('text/plain'));
    return Number.isInteger(n) && n >= 0 ? n : null;
  };
  return (
    <section aria-label="Banco de reservas" hidden={bench.length === 0} className={className}>
      <div className="mb-2 flex items-center gap-1.5 text-micro font-bold tracking-wide-caps xl:text-xs text-[var(--ui-text-faint)]" style={GAME}>
        <Armchair size={12} aria-hidden="true" />BANCO · {bench.filter(Boolean).length}/{bench.length}
      </div>
      <div className="flex flex-wrap" style={{ gap: BENCH_REACH.left + BENCH_REACH.right + 8, paddingTop: BENCH_REACH.top, paddingBottom: BENCH_REACH.bottom }}>
        {bench.map((card, index) => {
          const slot = startIndex + index;
          const selected = armed === slot;
          const interactive = Boolean(onSelect && (card || armed !== null));
          return (
            <div
              key={index}
              draggable={canDrag && Boolean(card)}
              onDragStart={canDrag && card ? e => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(slot));
                e.dataTransfer.setData('application/x-ucl-player-index', String(slot));
              } : undefined}
              onDragOver={canDrag ? e => {
                if (!e.dataTransfer.types.includes('application/x-ucl-player-index')) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
              } : undefined}
              onDrop={canDrag ? e => {
                e.preventDefault();
                const from = readSource(e);
                if (from !== null && from !== slot) onDropSlot!(from, slot);
              } : undefined}
              onClick={interactive ? () => onSelect!(slot) : undefined}
              className={cn('relative rounded-xl', interactive && 'cursor-pointer', selected && 'ring-2 ring-[var(--ui-brand-strong)] ring-offset-2 ring-offset-[var(--ui-surface-1)]')}
            >
              {card ? (
                <PlayerCard player={card} lite showAlbumLevel scale={BENCH_SCALE} />
              ) : index === ghost && candidate ? (
                <>
                  <PlayerCard player={candidate.player} lite showAlbumLevel scale={BENCH_SCALE} />
                  <span aria-hidden="true" className="absolute inset-0 rounded-xl motion-safe:animate-pulse" style={{ boxShadow: '0 0 0 2px var(--ui-brand-strong), 0 0 16px rgba(232,200,74,.85)' }} />
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-[var(--ui-brand-strong)] px-1.5 py-0.5 text-[9px] font-black leading-none text-[#0B0B14]" style={GAME}>NOVO</span>
                </>
              ) : (
                <div className="flex items-center justify-center rounded-xl border border-dashed border-[var(--ui-line)] bg-[var(--ui-surface-1)] text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)] xl:text-xs" style={{ ...GAME, width: 200 * BENCH_SCALE, height: 324 * BENCH_SCALE }}>RESERVA</div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function TeamView({ formation, drafted, candidate = null, onSwap, coachId, header, className, fieldWidth = 440, showChemLines = false }: TeamViewProps) {
  // Phone: hold a card to pick it up, then tap another to swap (tap the same one to cancel). The PC drags.
  const [armed, setArmed] = useState<number | null>(null);
  const starters = formation.positions.length;
  // The card being considered sits in a slot that is still empty, so it is never the one that moves.
  // A real card may trade places with another one or go to an open position.
  const swap = onSwap ? (a: number, b: number) => { if (drafted[a]) onSwap(a, b); } : undefined;
  const field: (Player | undefined)[] = formation.positions.map((_, index) => drafted[index] ?? undefined);
  if (candidate && candidate.slot !== null) field[candidate.slot] = candidate.player;
  const benchSlots = Math.max(0, drafted.length - starters);
  const bench = Array.from({ length: benchSlots }, (_, index) => drafted[starters + index] ?? undefined);
  const benchGhost = candidate && candidate.slot === null ? bench.findIndex(card => !card) : -1;
  const coach = coachId ? COACHES.find(item => item.id === coachId) : undefined;
  const chemLinks = showChemLines ? getChemistryLinks(field.filter((p): p is Player => Boolean(p))) : undefined;
  const handleBenchSelect = swap ? (slot: number) => {
    if (armed !== null) {
      if (armed !== slot) swap(armed, slot);
      setArmed(null);
    } else if (drafted[slot]) {
      setArmed(slot);
    }
  } : undefined;

  return (
    <div className={cn('flex flex-col gap-3 px-4', className)}>
      {header}
      {coach ? <CoachBanner coach={coach} /> : null}
      <div className="mx-auto w-full" style={{ maxWidth: fieldWidth }}>
        <FormationField
          formation={formation}
          players={field}
          showAlbumLevel
          showChemLines={showChemLines}
          chemLinks={chemLinks}
          ghostIndex={candidate?.slot ?? null}
          onPlayerDrop={swap}
          allowEmptyDrop
          onEmptyClick={swap ? index => {
            if (armed !== null) swap(armed, index);
            setArmed(null);
          } : undefined}
          onPlayerLongPress={swap ? index => { if (drafted[index]) setArmed(index); } : undefined}
          positionGuidePlayer={armed !== null ? drafted[armed] ?? null : null}
          selectedPlayerIndex={armed !== null && armed < starters ? armed : null}
          onPlayerClick={swap ? (_, index) => {
            if (armed !== null && armed !== index) swap(armed, index);
            setArmed(null);
          } : undefined}
        />
      </div>
      {armed !== null ? <p className="text-center text-xs font-bold text-[var(--ui-brand-strong)]" style={GAME}>Toque em outro jogador ou vaga para trocar de lugar</p> : null}

      <BenchSection bench={bench} candidate={candidate} ghost={benchGhost} startIndex={starters} armed={armed} onSelect={handleBenchSelect} onDropSlot={swap} />

    </div>
  );
}
