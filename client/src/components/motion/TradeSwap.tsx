// TROCA CONCLUÍDA — two cards cross paths and land on the other side.
// When it would play: when both players accept a swap (online). The cards have already changed owners on the server.
import { PLAYERS } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import { DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, lerp, seg } from './motionMath';

export const TRADE_DURATION = 3000;
const sorted = [...PLAYERS].filter(p => p.overall >= 80 && p.overall <= 86);
const MINE = sorted[3] ?? PLAYERS[0];
const THEIRS = sorted[9] ?? PLAYERS[1];
const GO = 700;
const END = 1700;

export default function TradeSwap({ t }: { t: number }) {
  const e = easeInOut(seg(t, GO, END));
  const enter = easeOut(seg(t, 0, 420));
  const label = easeOut(seg(t, END, END + 500));
  const place = (side: 1 | -1) => ({
    x: lerp(side === 1 ? 26 : 74, side === 1 ? 74 : 26, e),
    arc: Math.sin(Math.PI * e) * 34 * side,
    scale: 1,
  });
  const card = (player: typeof MINE, pos: ReturnType<typeof place>, front: boolean) => (
    <div style={{ position: 'absolute', left: `${pos.x}%`, top: '44%', width: 130, height: 200, marginLeft: -65, marginTop: -100, zIndex: front ? 2 : 1, opacity: enter, transform: `translateY(${(1 - enter) * 16 + pos.arc}px) scale(${pos.scale * 0.94})` }}>
      <PlayerCard player={player} scale={0.64} lite />
    </div>
  );
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {card(MINE, place(1), e < 0.5)}
      {card(THEIRS, place(-1), e >= 0.5)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '74%', textAlign: 'center', opacity: label, transform: `translateY(${(1 - label) * 8}px)`, ...GAME }}>
        <div style={{ ...DISPLAY, fontSize: 28, letterSpacing: '.1em', color: '#fff' }}>TROCA FEITA</div>
        <div style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-text-muted)' }}>{THEIRS.shortName} chegou ao seu banco</div>
      </div>
    </div>
  );
}
