// Prancheta: the chosen formation as a pitch where every outfield player can be dragged anywhere inside his own area.
// The role comes from the zone he is dropped in (shared/game/formationVariants.ts), so the pitch itself says what each
// place means: zone names on the left rail, the area as a dashed ellipse, a live label while holding. Players cannot overlap
// and the team keeps 3 defenders and 1 forward. The adjusted shape is a normal formation id, so the impact meters of the
// selector update by themselves. Keyboard: arrows nudge the focused player, Delete returns him, Escape leaves.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { FORMATIONS, POS_PT, type Player } from '@shared/game/gameData';
import { OOP_STAT_MULT, SECONDARY_STAT_MULT, positionFit } from '@shared/game/gameEngine';
import { MIN_BACKLINE, clampToReach, forbiddenBox, nearestValidSpot, MIN_FORWARDS, PITCH_BOUNDS, REACH, WIDE_LEFT, WIDE_RIGHT, ZONE_EDGES, ZONE_NAMES, baseFormationId, buildFormationId, formationMoves, getFormation, roleAt, tryMove, zoneOf, type MoveProblem } from '@shared/game/formationVariants';
import { Button } from '../../../design-system';
import PlayerPortrait from '../PlayerPortrait';
import { cn } from '../../../lib/utils';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const KEEPER_DRAWN_Y = 100; // where the goalkeeper token sits on the Prancheta pitch (see the token below)
const TAP_DISTANCE = 5; // px: a movement shorter than this is a tap (select), not a drag
const top = (y: number) => 5 + y * 0.88;
const pct = (multiplier: number) => Math.round((1 - multiplier) * 100);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const ROLE_NAME: Record<string, string> = {
  GK: 'Goleiro', CB: 'Zagueiro', LB: 'Lateral esquerdo', RB: 'Lateral direito', CDM: 'Volante', CM: 'Meio-campista',
  CAM: 'Meia ofensivo', LM: 'Meia esquerdo', RM: 'Meia direito', LW: 'Ponta esquerdo', RW: 'Ponta direito', ST: 'Centroavante',
};
const PROBLEM_TEXT: Record<MoveProblem, string> = {
  bounds: 'Limite do campo',
  area: 'Limite da área deste jogador',
  overlap: 'Muito perto de outro jogador',
  backline: `Ficaria com menos de ${MIN_BACKLINE} defensores`,
  forward: 'Ficaria sem atacante: o time precisa de 1',
};
type Fit = 'native' | 'secondary' | 'off';
const FIT_TEXT: Record<Fit, string> = {
  native: 'Posição natural',
  secondary: `Posição secundária, −${pct(SECONDARY_STAT_MULT)}% nos atributos`,
  off: `Fora de posição, −${pct(OOP_STAT_MULT)}% nos atributos`,
};
// Flat solid colours (the project's flat language: no glow, no translucency on the pieces).
const FIT_PLATE: Record<Fit, { background: string; color: string }> = {
  native: { background: '#1b1b2c', color: '#F5F5FA' },
  secondary: { background: '#E8B04A', color: '#1A1408' },
  off: { background: '#E5483A', color: '#FFFFFF' },
};

/** The player's face filling its round frame: the whole head, no zoom (the photos have the head near the top). */
function Face({ player }: { player: Player }) {
  return (
    <PlayerPortrait
      playerId={player.id}
      photoUrl={player.photoUrl}
      alt=""
      lowRes
      loading="lazy"
      className="size-full object-cover"
      style={{ objectPosition: 'center 12%' }}
      fallback={<span className="grid size-full place-items-center text-xs font-black text-white">{player.shortName.slice(0, 1)}</span>}
    />
  );
}

interface Props {
  value: string;
  onChange: (formationId: string) => void;
  /** The player in each slot of the formation (index 0 is the goalkeeper), to show who loses what when a role changes. */
  lineup?: ReadonlyArray<Player | null | undefined>;
}
interface Drag { slot: number; startX: number; startY: number; x: number; y: number; moved: boolean; wasSelected: boolean }

export default function FormationTuner({ value, onChange, lineup }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [announce, setAnnounce] = useState('');
  const pitch = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  // A tap anywhere outside the Prancheta lets go of the selected player too.
  useEffect(() => {
    if (selected === null) return;
    const away = (event: Event) => { if (!root.current?.contains(event.target as Node)) setSelected(null); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [selected]);
  const base = FORMATIONS.find(f => f.id === baseFormationId(value));
  const formation = getFormation(value);
  if (!base || !formation) return null;

  const moves = formationMoves(value);
  const movedCount = Object.keys(moves).length;
  const occupant = (slot: number) => lineup?.[slot] ?? undefined;
  const fitOf = (slot: number, role: string): Fit | null => {
    const player = occupant(slot);
    return player ? positionFit(player, role) : null;
  };

  const toField = (event: PointerEvent): { x: number; y: number; px: number; py: number } => {
    const rect = pitch.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: 50, y: 50, px: 0, py: 0 };
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    return { x: (px / rect.width) * 100, y: ((py / rect.height) * 100 - 5) / 0.88, px, py };
  };

  const resetSlot = (slot: number) => {
    const next = { ...moves };
    delete next[slot];
    onChange(buildFormationId(base.id, next));
  };
  const say = (slot: number, role: string, problem?: MoveProblem) => {
    const player = occupant(slot);
    const fit = fitOf(slot, role);
    setAnnounce(problem ? PROBLEM_TEXT[problem] : `${player?.shortName ?? 'Jogador'} joga de ${ROLE_NAME[role] ?? role}${fit && fit !== 'native' ? `, ${FIT_TEXT[fit]}` : ''}`);
  };

  const onPointerDown = (slot: number) => (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toField(event);
    setDrag({ slot, startX: point.px, startY: point.py, x: point.x, y: point.y, moved: false, wasSelected: selected === slot });
    setSelected(slot);
  };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    // A mouse released outside the window never sends its pointerup: without a button pressed the drag is over.
    if (event.pointerType === 'mouse' && event.buttons === 0) { setDrag(null); return; }
    const point = toField(event);
    setDrag({ ...drag, x: point.x, y: point.y, moved: drag.moved || Math.hypot(point.px - drag.startX, point.py - drag.startY) > TAP_DISTANCE });
  };
  const onPointerUp = () => {
    if (!drag) return;
    const { slot, moved, x, y, wasSelected } = drag;
    setDrag(null);
    if (!moved) { if (wasSelected) setSelected(null); return; } // a tap selects, and a tap on the selected player lets go
    const spot = nearestValidSpot(value, slot, x, y) ?? clampToReach(base.positions[slot], x, y);
    const result = tryMove(value, slot, spot.x, spot.y);
    if (result.ok) { if (result.id !== value) onChange(result.id); say(slot, result.role); } else say(slot, result.role, result.problem);
  };
  const onKeyDown = (slot: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 6 : 2;
    const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (delta[event.key]) {
      event.preventDefault();
      const current = formation.positions[slot];
      const result = tryMove(value, slot, current.x + delta[event.key][0], current.y + delta[event.key][1]);
      if (result.ok) { if (result.id !== value) onChange(result.id); say(slot, result.role); } else say(slot, result.role, result.problem);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      if (moves[slot]) resetSlot(slot);
    } else if (event.key === 'Escape') setSelected(null);
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(selected === slot ? null : slot); }
  };

  // What the held player would become if dropped now.
  const holding = drag?.moved ? drag : null;
  // Pulled past a limit or onto a player who is too close, he stops at the nearest spot that is allowed (so you reach the
  // furthest point the rules permit, instead of the move being refused).
  const heldSpot = holding ? nearestValidSpot(value, holding.slot, holding.x, holding.y) ?? clampToReach(base.positions[holding.slot], holding.x, holding.y) : null;
  const preview = holding && heldSpot ? tryMove(value, holding.slot, heldSpot.x, heldSpot.y) : null;
  const zoneNow = heldSpot ? zoneOf(heldSpot.y) : null;
  const focus = holding?.slot ?? selected;
  const focusOrigin = focus === null ? null : base.positions[focus];

  const bands = ZONE_NAMES.map((name, index) => {
    const from = index === 0 ? 0 : ZONE_EDGES[index - 1];
    const to = index === ZONE_EDGES.length ? 100 : ZONE_EDGES[index];
    return { name, index, topPct: top(from), heightPct: top(to) - top(from) };
  });

  // The name plate sits under the token, or above it when another player is right below (e.g. a centre-back above the keeper).
  const plateAbove = (slot: number) => formation.positions.some((other, index) => index !== slot && Math.abs(other.x - formation.positions[slot].x) < 16 && other.y - formation.positions[slot].y > 6 && other.y - formation.positions[slot].y < 20);

  const selectedPlayer = selected === null ? undefined : occupant(selected);
  const selectedRole = selected === null ? '' : formation.positions[selected].role;
  const selectedFit = selected === null ? null : fitOf(selected, selectedRole);

  return (
    <section ref={root} aria-label="Prancheta: ajustar posições" className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3" style={GAME}>
      {/* A fixed height: the reset button appears once someone is moved, and the pitch below must not shift. */}
      <div className="flex min-h-11 items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-black uppercase tracking-[0.12em] text-[var(--ui-text-soft)]">Prancheta</div>
          <div className="mt-0.5 text-xs text-[var(--ui-text-muted)]">
            {movedCount === 0 ? 'Posições padrão da formação' : `${movedCount} ${movedCount === 1 ? 'jogador movido' : 'jogadores movidos'}`}
          </div>
        </div>
        {movedCount > 0 ? <Button intent="ghost" size="small" onClick={() => { onChange(base.id); setSelected(null); }}>Voltar ao padrão</Button> : null}
      </div>

      <div className="mx-auto mt-3 flex w-full max-w-[26rem] gap-1.5">
      {/* Zone rail: what each band of the pitch means. The band under the held player is marked. */}
      <div aria-hidden="true" className="relative w-6 shrink-0">
        {bands.map(band => (
          <div key={band.name} className="absolute inset-x-0 grid place-items-center overflow-hidden rounded-sm" style={{ top: `calc(${band.topPct}% + 1px)`, height: `calc(${band.heightPct}% - 2px)`, background: zoneNow === band.index ? 'var(--ui-brand)' : '#14142a', color: zoneNow === band.index ? '#0a0a14' : '#9A9AAA', boxShadow: 'inset 0 0 0 1px #2a2a3a' }}>
            <span className="whitespace-nowrap text-[9px] font-black uppercase tracking-normal" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{band.name}</span>
          </div>
        ))}
      </div>
      <div
        ref={pitch}
        onPointerDown={event => { if (!(event.target as HTMLElement).closest('button')) setSelected(null); }}
        className="relative min-w-0 flex-1 select-none overflow-hidden rounded-lg border-2 border-[#0c3a1d]"
        style={{ aspectRatio: '1 / 1.62', background: 'repeating-linear-gradient(180deg, #17803f 0 11%, #1a8d45 11% 22%)' }}
      >
        {zoneNow !== null ? <div aria-hidden="true" className="pointer-events-none absolute inset-x-0" style={{ top: `${bands[zoneNow].topPct}%`, height: `${bands[zoneNow].heightPct}%`, background: '#22a052' }} /> : null}
        <svg aria-hidden="true" viewBox="0 0 100 162" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" stroke="#e8f5ec" strokeWidth="1.1" strokeOpacity="0.85">
          <rect x="3" y="3" width="94" height="156" />
          <path d="M3 81H97" />
          <circle cx="50" cy="81" r="10.5" />
          <rect x="26" y="3" width="48" height="25" />
          <rect x="38" y="3" width="24" height="10" />
          <rect x="26" y="134" width="48" height="25" />
          <rect x="38" y="149" width="24" height="10" />
        </svg>

        {holding ? [WIDE_LEFT, WIDE_RIGHT].map(x => (
          <span key={x} aria-hidden="true" className="pointer-events-none absolute inset-y-[5%] border-l border-dashed border-white/50" style={{ left: `${x}%` }} />
        )) : null}

        {/* While holding a player: where he cannot be dropped because another player is too close. */}
        {holding ? formation.positions.map((_, index) => {
          if (index === holding.slot) return null;
          const box = forbiddenBox(value, holding.slot, index);
          if (!box) return null;
          return <span key={index} aria-hidden="true" className="pointer-events-none absolute rounded-sm bg-[#E5483A]/25" style={{ left: `${box.x0}%`, width: `${box.x1 - box.x0}%`, top: `${top(box.y0)}%`, height: `${(box.y1 - box.y0) * 0.88}%` }} />;
        }) : null}

        {/* The edges a player cannot go past: the dashed area can run beyond them, so they are shaded while a player is in focus. */}
        {focus !== null ? (
          <>
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bg-[#0c3a1d]/45" style={{ top: 0, height: `${top(PITCH_BOUNDS.yMin)}%` }} />
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bg-[#0c3a1d]/45" style={{ top: `${top(PITCH_BOUNDS.yMax)}%`, bottom: 0 }} />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 bg-[#0c3a1d]/45" style={{ width: `${PITCH_BOUNDS.xMin}%` }} />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 bg-[#0c3a1d]/45" style={{ width: `${100 - PITCH_BOUNDS.xMax}%` }} />
          </>
        ) : null}

        {/* The area of the focused player and where he started. */}
        {focus !== null && focusOrigin ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full border-2 border-dashed border-white/80"
              style={{ left: `${focusOrigin.x - REACH.rx}%`, top: `${top(focusOrigin.y - REACH.ry)}%`, width: `${REACH.rx * 2}%`, height: `${REACH.ry * 2 * 0.88}%` }}
            />
            {moves[focus] || holding ? (
              <span aria-hidden="true" className="pointer-events-none absolute grid size-[2.625rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-dashed border-white/80 text-[8px] sm:size-12 font-black uppercase text-white" style={{ left: `${focusOrigin.x}%`, top: `${top(focusOrigin.y)}%` }}>
                padrão
              </span>
            ) : null}
          </>
        ) : null}

        {formation.positions.map((position, index) => {
          const isKeeper = index === 0;
          const player = occupant(index);
          const isHeld = holding?.slot === index;
          const shownX = isHeld && heldSpot ? heldSpot.x : position.x;
          // The keeper is drawn deeper than his game position: the card field puts him at 90 while a defender is drawn at
          // about 70, so measured in the defenders' own coordinates he sits near 98. Drawing him there keeps the tokens apart.
          const shownY = isKeeper ? KEEPER_DRAWN_Y : isHeld && heldSpot ? heldSpot.y : position.y;
          const role = isHeld ? roleAt(shownX, shownY) : position.role;
          const bad = isHeld && preview && !preview.ok;
          const fit = fitOf(index, role);
          const isSelected = selected === index;
          const moved = moves[index] !== undefined;
          return (
            <button
              key={index}
              type="button"
              disabled={isKeeper}
              aria-pressed={isSelected}
              aria-label={`${player ? `${player.shortName}, ` : ''}${ROLE_NAME[position.role] ?? position.role}${moved ? ', movido do lugar padrão' : ''}${fit && fit !== 'native' ? `, ${FIT_TEXT[fit]}` : ''}${isKeeper ? ', goleiro fixo' : '. Arraste ou use as setas para mover'}`}
              onPointerDown={isKeeper ? undefined : onPointerDown(index)}
              onPointerMove={isKeeper ? undefined : onPointerMove}
              onPointerUp={isKeeper ? undefined : onPointerUp}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={isKeeper ? undefined : onKeyDown(index)}
              className={cn(
                'absolute -translate-x-1/2 -translate-y-1/2 touch-none outline-offset-2',
                isKeeper ? 'cursor-default' : isHeld ? 'z-30 cursor-grabbing' : 'cursor-grab',
                !isHeld && 'z-10 transition-[left,top] duration-150',
              )}
              style={{ left: `${shownX}%`, top: `${top(shownY)}%` }}
            >
              <span
                className="relative grid size-[2.625rem] place-items-center rounded-full border-[3px] text-xs font-black sm:size-12 sm:text-sm"
                style={{
                  background: isHeld ? '#0a0a14' : '#14142a',
                  color: '#F5F5FA',
                  borderColor: bad ? '#E5483A' : isSelected || isHeld ? 'var(--ui-brand)' : fit === 'off' ? '#E5483A' : fit === 'secondary' ? '#E8B04A' : '#F5F5FA',
                  transform: isHeld ? 'scale(1.1)' : undefined,
                }}
              >
                {player ? (
                  <>
                    <span className="absolute inset-0 overflow-hidden rounded-full bg-[#10101d]"><Face player={player} /></span>
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-sm border border-[#0a0a14] bg-[#0a0a14] px-1 text-[10px] font-black leading-[14px] text-white">{POS_PT[role] ?? role}</span>
                  </>
                ) : (POS_PT[role] ?? role)}
                {moved && !isHeld ? <span aria-hidden="true" className="absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-[#0a0a14] bg-[var(--ui-brand)]" /> : null}
              </span>
              {player && isSelected && !isHeld ? (
                <span className={cn('pointer-events-none absolute left-1/2 w-max max-w-[9rem] -translate-x-1/2 whitespace-normal break-words rounded-sm px-1.5 py-px text-center text-[10px] font-black leading-[13px]', plateAbove(index) ? 'bottom-full mb-1' : 'top-full mt-2')} style={FIT_PLATE[fit ?? 'native']}>
                  {player.shortName}{fit && fit !== 'native' ? ` −${pct(fit === 'secondary' ? SECONDARY_STAT_MULT : OOP_STAT_MULT)}%` : ''}
                </span>
              ) : null}
              {isHeld ? (
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-sm px-1.5 py-0.5 text-[10px] font-black leading-tight" style={bad ? { background: '#E5483A', color: '#FFFFFF' } : { background: '#F5F5FA', color: '#0a0a14' }}>
                  {bad && preview && !preview.ok ? PROBLEM_TEXT[preview.problem] : `${ROLE_NAME[role] ?? role}`}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      </div>

      <div className="mt-3 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] p-3" aria-live="polite">
        {selected !== null ? (
          <>
            <div className="flex items-center gap-3">
              <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-[var(--ui-brand)] bg-[#14142a] text-sm font-black text-white">
                {selectedPlayer ? <Face player={selectedPlayer} /> : (POS_PT[selectedRole] ?? selectedRole)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="break-words text-sm font-black leading-tight text-[var(--ui-text)]">{selectedPlayer ? selectedPlayer.shortName : ROLE_NAME[selectedRole] ?? selectedRole}</div>
                <div className="text-xs leading-snug text-[var(--ui-text-muted)]">Joga de {(ROLE_NAME[selectedRole] ?? selectedRole).toLowerCase()} ({POS_PT[selectedRole] ?? selectedRole})</div>
              </div>
              {moves[selected] ? <Button intent="ghost" size="small" onClick={() => resetSlot(selected)}>Voltar ao lugar</Button> : null}
            </div>
            {selectedFit ? <div className="mt-2 rounded-sm px-2 py-1 text-xs font-black leading-snug" style={FIT_PLATE[selectedFit]}>{FIT_TEXT[selectedFit]}</div> : null}
          </>
        ) : (
          <p className="text-xs leading-snug text-[var(--ui-text-muted)]">
            Arraste um jogador para mudar a função dele: <b className="text-[var(--ui-text)]">onde você solta define a posição</b>. A área tracejada é até onde ele vai.
            {movedCount > 0 ? ' O ponto dourado marca quem saiu do lugar padrão.' : ''}
            {lineup ? ' Contorno amarelo é posição secundária e vermelho é fora de posição.' : ''}
          </p>
        )}
      </div>
      <p className="sr-only" role="status">{announce}</p>
    </section>
  );
}
