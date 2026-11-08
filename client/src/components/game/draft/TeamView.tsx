// "Meu time" during a draft: the pitch with the real cards (not numbers), the bench and the coach. A card that is
// only being considered is shown in the slot it would take, ringed and tagged "NOVO", so you see how the XI
// would look before you confirm. Also used to look at another player's team in an online room.
import type { ReactNode } from 'react';
import { Armchair } from 'lucide-react';
import { COACHES, type Coach, type Formation, type Player } from '@shared/game/gameData';
import FormationField from '../FormationField';
import PlayerCard from '../PlayerCard';
import { coachColor } from '../coachStyle';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const BENCH_SLOTS = 2;
const BENCH_SCALE = 0.5;

export interface Candidate {
  player: Player;
  /** The starting slot it would take, or null when it goes to the bench. */
  slot: number | null;
}

interface TeamViewProps {
  formation: Formation;
  drafted: readonly (Player | null | undefined)[];
  candidate?: Candidate | null;
  coachId?: string | null;
  /** Shown above the pitch (a heading, a summary). */
  header?: ReactNode;
  className?: string;
}

/** The coach, as a slim banner in his own colour: portrait, name, philosophy and signature ability. */
function CoachBanner({ coach, filled, total }: { coach: Coach; filled: number; total: number }) {
  const color = coachColor(coach.id);
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-xl border py-2 pl-2 pr-3" style={{ borderColor: color + '66', background: 'linear-gradient(90deg, ' + color + '30 0%, transparent 75%), var(--ui-surface-1)' }}>
      {coach.photoUrl ? (
        <img src={coach.photoUrl} alt="" className="size-11 shrink-0 rounded-lg object-cover object-top" style={{ border: '2px solid ' + color }} />
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0 rounded-lg" style={{ background: color + '33', border: '2px solid ' + color }} />
      )}
      <div className="min-w-0 flex-1" style={GAME}>
        <div className="text-[10px] font-bold tracking-wide-caps text-[var(--ui-text-faint)]">TÉCNICO · {coach.philosophy.toUpperCase()}</div>
        <div className="truncate font-display text-xl uppercase leading-tight tracking-display text-[var(--ui-text)]">{coach.name}</div>
        <div className="truncate text-[11px] font-bold" style={{ color }}>{coach.specialAbilityName}</div>
      </div>
      <span className="shrink-0 rounded-md bg-[var(--ui-surface-3)] px-2 py-1 text-xs font-bold tabular-nums text-[var(--ui-text-muted)]" style={GAME}>{filled}/{total}</span>
    </div>
  );
}

export default function TeamView({ formation, drafted, candidate = null, coachId, header, className }: TeamViewProps) {
  const starters = formation.positions.length;
  const field: (Player | undefined)[] = formation.positions.map((_, index) => drafted[index] ?? undefined);
  if (candidate && candidate.slot !== null) field[candidate.slot] = candidate.player;
  const bench = Array.from({ length: BENCH_SLOTS }, (_, index) => drafted[starters + index] ?? undefined);
  const benchGhost = candidate && candidate.slot === null ? bench.findIndex(card => !card) : -1;
  const coach = coachId ? COACHES.find(item => item.id === coachId) : undefined;
  const filled = drafted.filter(Boolean).length;

  return (
    <div className={cn('flex flex-col gap-3 px-4', className)}>
      {header}
      {coach ? <CoachBanner coach={coach} filled={filled} total={starters + BENCH_SLOTS} /> : null}
      <div className="mx-auto w-full max-w-[440px]">
        <FormationField formation={formation} players={field} showAlbumLevel disableEntryAnimation ghostIndex={candidate?.slot ?? null} />
      </div>

      <section aria-label="Banco de reservas">
        <div className="mb-2 flex items-center gap-1.5 text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={GAME}>
          <Armchair size={12} aria-hidden="true" />BANCO · {bench.filter(Boolean).length}/{BENCH_SLOTS}
        </div>
        <div className="flex gap-3">
          {bench.map((card, index) => (
            <div key={index} className="relative">
              {card ? (
                <PlayerCard player={card} lite showAlbumLevel scale={BENCH_SCALE} />
              ) : index === benchGhost && candidate ? (
                <>
                  <PlayerCard player={candidate.player} lite showAlbumLevel scale={BENCH_SCALE} />
                  <span aria-hidden="true" className="absolute inset-0 rounded-xl motion-safe:animate-pulse" style={{ boxShadow: '0 0 0 2px var(--ui-brand-strong), 0 0 16px rgba(232,200,74,.85)' }} />
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-[var(--ui-brand-strong)] px-1.5 py-0.5 text-[9px] font-black leading-none text-[#0B0B14]" style={GAME}>NOVO</span>
                </>
              ) : (
                <div className="flex items-center justify-center rounded-xl border border-dashed border-[var(--ui-line)] bg-[var(--ui-surface-1)] text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={{ ...GAME, width: 200 * BENCH_SCALE, height: 290 * BENCH_SCALE }}>RESERVA</div>
              )}
            </div>
          ))}
        </div>
      </section>

    </div>
  );
}
