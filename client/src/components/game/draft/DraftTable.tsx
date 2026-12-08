// The "Mesa" tab of an online draft: every rival's team taking shape (tap one to open it) and the full pick
// feed, newest first and grouped by round, so you can see who took what and in which order.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { POS_PT, FORMATIONS } from '@shared/game/gameData';
import { GameModal } from '../../../design-system';
import Crest from '../Crest';
import PlayerAvatar from '../PlayerAvatar';
import MiniPitch from './MiniPitch';
import TeamView from './TeamView';
import { cardById } from './cardLookup';
import type { DraftOnline, DraftSeat } from './draftTypes';
import { cn } from '../../../lib/utils';
import { useHiddenCardInfo } from '../hiddenCardInfo';
import { getFormation } from '@shared/game/formationVariants';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const TOTAL = 13;

/** Width of an element, kept up to date, so the mini pitch always fits its tile (the screen can be narrow). */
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

function SeatTile({ seat, mine, active, onOpen }: { seat: DraftSeat; mine: boolean; active: boolean; onOpen: () => void }) {
  const formation = getFormation(seat.formationId);
  const count = seat.drafted.filter(Boolean).length;
  const [boxRef, boxWidth] = useWidth<HTMLDivElement>();
  const pitchWidth = boxWidth > 0 ? Math.max(90, Math.min(146, boxWidth)) : 120;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ver o time de ${seat.name}`}
      className={cn('flex min-w-0 flex-col items-center gap-2 rounded-xl border p-2.5 text-left transition-colors', mine ? 'border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]', active && 'ring-2 ring-[var(--ui-brand)]')}
    >
      <div className="flex w-full items-center gap-1.5" style={GAME}>
        <Crest crestId={seat.crestId} name={seat.name} size={22} />
        <span className="min-w-0 flex-1 truncate text-sm font-black text-[var(--ui-text)]">{mine ? 'Você' : seat.name}</span>
        {!seat.connected ? <span className="text-[10px] font-bold text-[var(--ui-text-faint)]">OFF</span> : null}
      </div>
      <div ref={boxRef} className="flex w-full justify-center">
        {formation ? <MiniPitch formation={formation} players={seat.drafted} width={pitchWidth} /> : null}
      </div>
      <div className="flex w-full items-center justify-between text-xs" style={GAME}>
        <span className="rounded bg-[var(--ui-surface-3)] px-1.5 py-0.5 font-bold text-[var(--ui-text-soft)]">{formation?.name ?? seat.formationId}</span>
        <span className="font-bold tabular-nums text-[var(--ui-text-muted)]">{count}/{TOTAL}</span>
      </div>
    </button>
  );
}

export default function DraftTable({ online }: { online: DraftOnline }) {
  const hidden = useHiddenCardInfo();
  const [openId, setOpenId] = useState<string | null>(null);
  // Which player's picks to list (all by default), and which older rounds the user opened.
  const [filterId, setFilterId] = useState<string | null>(null);
  const [openRounds, setOpenRounds] = useState<ReadonlySet<number>>(new Set());
  const seatOf = (id: string) => online.seats.find(seat => seat.id === id);
  const opened = openId ? seatOf(openId) : undefined;
  const openedFormation = opened ? getFormation(opened.formationId) : undefined;

  const rounds: { round: number; picks: typeof online.history[number][] }[] = [];
  for (const pick of [...online.history].reverse().filter(item => !filterId || item.seatId === filterId)) {
    const group = rounds[rounds.length - 1];
    if (group && group.round === pick.round) group.picks.push(pick);
    else rounds.push({ round: pick.round, picks: [pick] });
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <section aria-label="Times da sala" className="grid grid-cols-2 gap-2.5">
        {online.seats.map(seat => (
          <SeatTile key={seat.id} seat={seat} mine={seat.id === online.myId} active={seat.id === online.activeId} onOpen={() => setOpenId(seat.id)} />
        ))}
      </section>

      <section aria-label="Histórico de escolhas">
        <h3 className="mb-2 text-micro font-bold tracking-wide-caps text-[var(--ui-text-faint)]" style={GAME}>ESCOLHAS</h3>
        <div role="group" aria-label="Filtrar por jogador" className="mb-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[{ id: null as string | null, name: 'Todos' }, ...online.seats.map(seat => ({ id: seat.id as string | null, name: seat.id === online.myId ? 'Você' : seat.name }))].map(item => (
            <button key={item.id ?? 'all'} type="button" aria-pressed={filterId === item.id} onClick={() => setFilterId(item.id)} className={cn('min-h-8 shrink-0 rounded-full border px-3 text-xs font-bold', filterId === item.id ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)]')} style={GAME}>{item.name}</button>
          ))}
        </div>
        {rounds.length === 0 ? <p className="py-4 text-center text-sm text-[var(--ui-text-muted)]" style={GAME}>Ninguém escolheu ainda.</p> : null}
        <div className="flex flex-col gap-2">
          {rounds.map((group, groupIndex) => {
            // The newest round is always open; older ones fold into a line until tapped. A single player's list stays open.
            const open = groupIndex === 0 || Boolean(filterId) || openRounds.has(group.round);
            const foldable = groupIndex > 0 && !filterId;
            const toggle = () => setOpenRounds(current => { const next = new Set(current); if (next.has(group.round)) next.delete(group.round); else next.add(group.round); return next; });
            return (
              <div key={group.round} className="overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
                <button type="button" onClick={toggle} disabled={!foldable} aria-expanded={open} className={cn('flex w-full items-center gap-2 text-left text-xs font-black text-[var(--ui-text-faint)] disabled:cursor-default', 'min-h-11 px-3', foldable && 'text-[var(--ui-text-muted)] active:bg-[var(--ui-surface-2)]')} style={GAME}>
                  <span>RODADA {group.round}</span>
                  <span className="flex-1" />
                  {!open ? <span className="font-bold tabular-nums">{group.picks.map(pick => (hidden.has('overall') ? '?' : pick.overall)).join(' · ')}</span> : null}
                  {foldable ? <ChevronDown size={16} aria-hidden="true" className={cn('transition-transform', open && 'rotate-180')} /> : null}
                </button>
                {open ? (
                  <ul className="flex flex-col gap-1 px-2 pb-2">
                    {group.picks.map(pick => {
                      const seat = seatOf(pick.seatId);
                      const card = cardById(pick.playerId);
                      const mine = pick.seatId === online.myId;
                      return (
                        <li key={`${pick.round}-${pick.playerId}`} className={cn('flex items-center gap-2 rounded-lg border px-2 py-1', mine ? 'border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)]' : 'border-transparent bg-[var(--ui-surface-2)]')} style={GAME}>
                          <Crest crestId={seat?.crestId} name={seat?.name} size={18} />
                          <PlayerAvatar playerId={pick.playerId} photoUrl={card?.photoUrl} rarity={card?.rarity} size={30} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-black leading-tight text-[var(--ui-text)]">{pick.playerName}</div>
                            <div className="truncate text-[11px] leading-tight text-[var(--ui-text-muted)]">{mine ? 'Você' : seat?.name}{` · ${hidden.has('position') ? '?' : POS_PT[pick.position] ?? pick.position}`}</div>
                          </div>
                          <span className="font-display text-xl leading-none tabular-nums text-[var(--ui-text)]">{hidden.has('overall') ? '?' : pick.overall}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <GameModal open={Boolean(opened && openedFormation)} onOpenChange={open => !open && setOpenId(null)} title={opened ? `Time de ${opened.name}` : ''}>
        {opened && openedFormation ? <TeamView formation={openedFormation} drafted={opened.drafted} className="px-0" /> : null}
      </GameModal>
    </div>
  );
}
