// Dev-only (#proposta-draft): the phone draft board (DraftBoardMobile) running a real local draft with the
// game's own rules (options, open positions, where each card lands), outside any campaign. "Solo" is one player,
// "Online" simulates a room of four (three bots picking in turn) to review the order strip, the waiting panel
// and the table. For review before it replaces the phone layout of DraftPage. Open it at a phone width.
import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { FORMATIONS, COACHES, type Player } from '@shared/game/gameData';
import { draftSlotIndex, generateDraftOptions, getDraftCardStats, getNeededPositions } from '@shared/game/gameEngine';
import DraftBoardMobile from '../../components/game/draft/DraftBoardMobile';
import DraftTimer from '../../components/game/draft/DraftTimer';
import { REVEAL_SECONDS } from '../../components/game/draft/PickReveal';
import type { DraftOnline, DraftPick, DraftSeat } from '../../components/game/draft/draftTypes';
import { AppShell, Button, Progress, TopBar } from '../../design-system';

const TOTAL = 13;
const VETOES = 4;
const BOT_DELAY = 2600;
const ME = 'me';
type Slots = (Player | null)[];

const SEAT_DEFS = [
  { id: 'rafa', name: 'Rafa', formationId: '4-4-2' },
  { id: 'bia', name: 'Bia', formationId: '3-5-2' },
  { id: ME, name: 'Você', formationId: '4-3-3' },
  { id: 'caio', name: 'Caio', formationId: '4-2-3-1' },
];

function formationOf(id: string) {
  return FORMATIONS.find(item => item.id === id) ?? FORMATIONS[0];
}

function place(formationId: string, drafted: Slots, player: Player): Slots {
  const index = draftSlotIndex(formationId, drafted, player);
  if (index < 0) return drafted;
  const next = [...drafted];
  next[index] = player;
  return next;
}

function idsOf(all: Record<string, Slots>) {
  return Object.values(all).flat().filter((p): p is Player => !!p).map(p => p.id);
}

function optionsFor(formationId: string, drafted: Slots, taken: string[]) {
  const needed = getNeededPositions(formationId, drafted);
  // Dev review: a few cards come with album frames (★2 to ★5), as an account with a developed album gets in a real draft.
  const LEVELS: (0 | 2 | 3 | 4 | 5)[] = [5, 0, 4, 3, 5, 2];
  const options = generateDraftOptions(needed, taken).map((player, index) => (LEVELS[index] ? { ...player, competitionAlbumLevel: LEVELS[index] } : player));
  return { needed, options };
}

const bestOf = (options: Player[]) => options.reduce((best, player) => (player.overall > best.overall ? player : best), options[0]);

interface Room {
  drafted: Record<string, Slots>;
  history: DraftPick[];
  /** Absolute turn counter: seat = n % seats, round = floor(n / seats) + 1. */
  turn: number;
  options: Player[];
  needed: string[];
  vetoes: number;
  timerKey: number;
  /** Online: the pick being shown to the table. Set in the same update as the pick, so there is no frame in between. */
  reveal: DraftPick | null;
}

function startRoom(online: boolean): Room {
  const seats = online ? SEAT_DEFS : SEAT_DEFS.filter(seat => seat.id === ME);
  const drafted: Record<string, Slots> = Object.fromEntries(seats.map(seat => [seat.id, Array.from({ length: TOTAL }, () => null)]));
  const history: DraftPick[] = [];
  // Four rounds already played, so the pitches are not empty.
  for (let n = 0; n < seats.length * 4; n += 1) {
    const seat = seats[n % seats.length];
    const { options } = optionsFor(seat.formationId, drafted[seat.id], idsOf(drafted));
    const player = bestOf(options);
    drafted[seat.id] = place(seat.formationId, drafted[seat.id], player);
    history.push({ round: Math.floor(n / seats.length) + 1, seatId: seat.id, playerId: player.id, playerName: player.shortName, position: player.position, overall: getDraftCardStats(player).overall });
  }
  const turn = seats.length * 4;
  const mine = SEAT_DEFS.find(seat => seat.id === ME)!;
  return { drafted, history, turn, vetoes: VETOES, timerKey: 0, reveal: null, ...optionsFor(mine.formationId, drafted[ME], idsOf(drafted)) };
}

export default function DraftProposalPage() {
  const [mode, setMode] = useState<'solo' | 'online'>('solo');
  const [room, setRoom] = useState(() => startRoom(false));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const seatDefs = mode === 'online' ? SEAT_DEFS : SEAT_DEFS.filter(seat => seat.id === ME);
  const me = SEAT_DEFS.find(seat => seat.id === ME)!;
  const round = Math.floor(room.turn / seatDefs.length) + 1;
  const activeDef = seatDefs[room.turn % seatDefs.length];
  const done = round > TOTAL;
  const myTurn = activeDef?.id === ME;
  const coachId = COACHES[0]?.id ?? null;

  const switchMode = (next: 'solo' | 'online') => {
    setMode(next);
    setRoom(startRoom(next === 'online'));
    setSelectedId(null);
  };

  const advance = (state: Room, seatId: string, player: Player): Room => {
    const def = SEAT_DEFS.find(seat => seat.id === seatId)!;
    const drafted = { ...state.drafted, [seatId]: place(def.formationId, state.drafted[seatId], player) };
    const made: DraftPick = { round: Math.floor(state.turn / seatDefs.length) + 1, seatId, playerId: player.id, playerName: player.shortName, position: player.position, overall: getDraftCardStats(player).overall };
    const history = [...state.history, made];
    const turn = state.turn + 1;
    const next = { ...state, drafted, history, turn, timerKey: state.timerKey + 1, reveal: mode === 'online' ? made : null };
    if (Math.floor(turn / seatDefs.length) + 1 > TOTAL) return { ...next, options: [], needed: [] };
    if (seatDefs[turn % seatDefs.length].id !== ME) return next;
    return { ...next, ...optionsFor(me.formationId, drafted[ME], idsOf(drafted)) };
  };

  const pick = (playerId: string) => {
    const player = room.options.find(option => option.id === playerId);
    if (!player || !myTurn || room.reveal) return;
    setSelectedId(null);
    setRoom(state => advance(state, ME, player));
  };

  // Every pick is shown to the table for a few seconds before the next turn (and its clock) starts.
  useEffect(() => {
    if (!room.reveal) return undefined;
    const timeout = window.setTimeout(() => setRoom(state => ({ ...state, reveal: null, timerKey: state.timerKey + 1 })), REVEAL_SECONDS * 1000);
    return () => window.clearTimeout(timeout);
  }, [room.reveal]);

  // The bots pick on their own turn, a moment after it starts (never while a pick is being shown).
  useEffect(() => {
    if (done || myTurn || room.reveal) return undefined;
    const timeout = window.setTimeout(() => {
      setRoom(state => {
        const def = seatDefs[state.turn % seatDefs.length];
        if (def.id === ME) return state;
        const { options } = optionsFor(def.formationId, state.drafted[def.id], idsOf(state.drafted));
        return advance(state, def.id, bestOf(options));
      });
    }, BOT_DELAY);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.turn, done, myTurn, mode, room.reveal]);

  const veto = () => {
    if (room.vetoes <= 0 || !myTurn) return;
    setSelectedId(null);
    setRoom(state => ({ ...state, vetoes: state.vetoes - 1, timerKey: state.timerKey + 1, ...optionsFor(me.formationId, state.drafted[ME], idsOf(state.drafted)) }));
  };

  const online: DraftOnline | undefined = useMemo(() => {
    if (mode !== 'online') return undefined;
    const seats: DraftSeat[] = SEAT_DEFS.map(def => ({ id: def.id, name: def.name, formationId: def.formationId, crestId: null, connected: true, drafted: room.drafted[def.id] ?? [] }));
    const order = Array.from({ length: 6 }, (_, index) => {
      const turn = room.turn + index;
      return { seatId: SEAT_DEFS[turn % SEAT_DEFS.length].id, round: Math.floor(turn / SEAT_DEFS.length) + 1 };
    }).filter(item => item.round <= TOTAL);
    return { seats, myId: ME, activeId: activeDef?.id ?? ME, order, history: room.history };
  }, [mode, room.drafted, room.turn, room.history, activeDef]);

  return (
    <AppShell className="flex flex-col">
      <TopBar
        title=""
        right={(
          <div className="ml-auto flex items-center gap-2">
            <div role="group" aria-label="Modo" className="flex rounded-lg border border-[var(--ui-line-subtle)] p-0.5 text-xs font-bold">
              {(['solo', 'online'] as const).map(item => (
                <button key={item} type="button" onClick={() => switchMode(item)} aria-pressed={mode === item} className={`rounded-md px-2.5 py-1.5 uppercase ${mode === item ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>{item}</button>
              ))}
            </div>
            <Button type="button" intent="primary" onClick={veto} disabled={room.vetoes <= 0 || done || !myTurn} className="min-h-9 px-3 text-xs">
              <RefreshCw size={14} aria-hidden="true" /> ({room.vetoes})
            </Button>
          </div>
        )}
      />
      <Progress value={((Math.min(round, TOTAL + 1) - 1) / TOTAL) * 100} max={100} tone="brand" className="h-1 rounded-none" aria-label={`Progresso do draft: escolha ${round} de ${TOTAL}`} />
      {done ? (
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="font-display text-3xl uppercase text-[var(--ui-brand-strong)]">Draft completo</p>
          <p className="text-sm text-[var(--ui-text-muted)]">Protótipo: no jogo, aqui o time vai para a revisão do elenco.</p>
          <Button type="button" intent="secondary" onClick={() => switchMode(mode)}>Recomeçar</Button>
        </div>
      ) : (
        <DraftBoardMobile
          round={round}
          totalRounds={TOTAL}
          formation={formationOf(me.formationId)}
          drafted={room.drafted[ME]}
          options={room.options}
          neededPositions={room.needed}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onConfirm={pick}
          coachId={coachId}
          online={online}
          reveal={room.reveal}
          timer={<DraftTimer round={round} timerKey={room.timerKey} onExpire={() => { if (myTurn && room.options.length) pick(room.options[0].id); }} />}
        />
      )}
    </AppShell>
  );
}
