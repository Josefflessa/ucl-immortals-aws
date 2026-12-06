// Online: for a few seconds after every pick, the pick is shown to the whole table before the next turn starts,
// so nobody misses what was taken (the clock of the next player starts when it ends).
import { useEffect, useState } from 'react';
import { DRAFT_REVEAL_SECONDS } from '@shared/const';
import Crest from '../Crest';
import PlayerCard from '../PlayerCard';
import { AlbumFrameSpace, type AlbumLevel } from '../AlbumLevelFrame';
import { cardById } from './cardLookup';
import { cardOfPick, type DraftPick, type DraftSeat } from './draftTypes';

export const REVEAL_SECONDS = DRAFT_REVEAL_SECONDS;
const GAME = { fontFamily: 'var(--font-game), sans-serif' };

export default function PickReveal({ pick, seat, mine }: { pick: DraftPick; seat?: DraftSeat; mine: boolean }) {
  // The card as the picker has it (their Album level), never the viewer's own level for the same player.
  const card = cardOfPick(seat, pick.playerId) ?? cardById(pick.playerId);
  const level = (card?.competitionAlbumLevel ?? 0) as 0 | AlbumLevel;
  const [left, setLeft] = useState(REVEAL_SECONDS);
  useEffect(() => {
    setLeft(REVEAL_SECONDS);
    const interval = window.setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(interval);
  }, [pick.playerId]);

  return (
    <section aria-live="polite" className="mx-4 flex flex-col items-center gap-3 rounded-2xl border border-[var(--ui-brand-line)] px-4 pb-4 pt-3" style={{ background: 'radial-gradient(120% 80% at 50% 0%, rgba(201,168,76,.16) 0%, transparent 65%), var(--ui-surface-1)' }}>
      <div className="flex items-center gap-2" style={GAME}>
        <Crest crestId={seat?.crestId} name={seat?.name} size={24} />
        <span className="text-sm font-black text-[var(--ui-text)]">{mine ? 'Você pegou' : `${seat?.name ?? 'Jogador'} pegou`}</span>
      </div>
      {card ? (
        <AlbumFrameSpace mode="room" level={level > 0 ? level as AlbumLevel : undefined} cardId={card.id} width={200 * 0.95} height={324 * 0.95}>
          <PlayerCard player={card} lite scale={0.95} />
        </AlbumFrameSpace>
      ) : <div className="font-display text-3xl text-[var(--ui-text)]">{pick.playerName}</div>}
      <div className="text-center" style={GAME}>
        <div className="font-display text-2xl uppercase leading-none tracking-display text-[var(--ui-text)]">{pick.playerName}</div>
      </div>
      <div className="w-full" style={GAME}>
        <div className="mb-1 flex justify-between text-[11px] font-bold text-[var(--ui-text-faint)]"><span>PRÓXIMA VEZ</span><span className="tabular-nums">{left}s</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ui-line-subtle)]">
          <div key={pick.playerId} className="h-full rounded-full bg-[var(--ui-brand)]" style={{ animation: `pick-reveal-bar ${REVEAL_SECONDS}s linear forwards` }} />
        </div>
      </div>
      <style>{'@keyframes pick-reveal-bar { from { width: 100% } to { width: 0% } }'}</style>
    </section>
  );
}
