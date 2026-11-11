// VENDA DE RESERVAS — each sold card leaves, and a coin with its value flies to the balance, which adds it when the coin lands.
// Plays after a sale in Mercado (the sale is already settled). Up to 4 cards are drawn; the value of any beyond that rides on the last coin.
import { PLAYERS, type Player } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import CoinIcon from '../game/CoinIcon';
import { BalancePill, DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, lerp, seg } from './motionMath';
import type { Cue } from './useTimeline';

const MAX_CARDS = 4;
const START = 400;
const STEP = 520;
const FLY = 600;
const drawn = (count: number) => Math.min(MAX_CARDS, Math.max(1, count));
export const sellDuration = (count: number) => START + STEP * (drawn(count) - 1) + FLY + 1400;
export const sellCues = (count: number): Cue[] => Array.from({ length: drawn(count) }, (_, i) => ({ at: START + i * STEP + FLY, sound: 'coin' as const }));

const SAMPLE = [...PLAYERS].filter(p => p.overall >= 72 && p.overall <= 78).slice(0, 3);

export default function SellCards({ t, cards = SAMPLE, values = [40, 60, 40], balanceFrom = 135 }: { t: number; cards?: Player[]; values?: number[]; balanceFrom?: number }) {
  const shown = cards.slice(0, MAX_CARDS);
  // Every coin carries its card's value, the last one also carries what the cards not drawn were worth.
  const coins = shown.map((_, i) => (i === shown.length - 1 ? values.slice(i).reduce((sum, v) => sum + v, 0) : values[i]));
  const total = values.reduce((sum, v) => sum + v, 0);
  const landTime = (i: number) => START + i * STEP + FLY;
  // The balance adds each coin as it lands, so the number never runs ahead of what has arrived.
  const landed = coins.reduce((sum, v, i) => sum + v * easeOut(seg(t, landTime(i) - 120, landTime(i) + 220)), 0);
  const cardWidth = shown.length > 3 ? 78 : 92;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', right: 16, top: 14 }}>
        <BalancePill value={balanceFrom + Math.round(landed)} color={landed > 0 ? 'var(--ui-success)' : 'var(--ui-brand-strong)'} scale={0.8} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '30%', display: 'flex', justifyContent: 'center', gap: 10 }}>
        {shown.map((player, i) => {
          const begin = START + i * STEP;
          const melt = easeInOut(seg(t, begin, begin + FLY));
          const enter = easeOut(seg(t, i * 90, i * 90 + 380));
          return (
            <div key={player.id} style={{ position: 'relative', width: cardWidth, height: cardWidth * 1.52, opacity: enter * (1 - melt), transform: `translateY(${lerp(14, 0, enter) - melt * 40}px) scale(${lerp(1, 0.55, melt)})`, filter: `saturate(${1 - melt * 0.6})` }}>
              <PlayerCard player={player} scale={cardWidth / 184} lite />
            </div>
          );
        })}
      </div>
      {shown.map((player, i) => {
        const begin = START + i * STEP;
        const p = seg(t, begin, begin + FLY);
        if (p <= 0 || p >= 1) return null;
        const startX = 50 + (i - (shown.length - 1) / 2) * (shown.length > 3 ? 21 : 27);
        const e = easeInOut(p);
        return (
          <div key={`coin-${player.id}`} style={{ position: 'absolute', left: `${lerp(startX, 82, e)}%`, top: `${lerp(44, 10, e) - Math.sin(Math.PI * e) * 10}%`, transform: `translate(-50%, -50%) scale(${lerp(1.1, 0.7, e)})`, display: 'inline-flex', alignItems: 'center', gap: 4, ...DISPLAY, fontSize: 18, color: 'var(--ui-brand-strong)' }}>
            <CoinIcon size={18} className="mr-0" />+{coins[i]}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '70%', textAlign: 'center', opacity: easeOut(seg(t, landTime(shown.length - 1) + 300, landTime(shown.length - 1) + 700)), ...GAME }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>{cards.length} {cards.length === 1 ? 'reserva vendida' : 'reservas vendidas'}</div>
        <div className="tabular-nums" style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-brand-strong)' }}>+{total} créditos</div>
      </div>
    </div>
  );
}
