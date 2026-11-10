// VENDA DE RESERVAS — each marked card dissolves into coins that fly to the balance, which counts up.
// When it would play: after "Vender" in Mercado confirms a sale of one or more reserves (the sale itself is already settled).
import { PLAYERS } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import CoinIcon from '../game/CoinIcon';
import { BalancePill, DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, lerp, seg } from './motionMath';

const CARDS = [...PLAYERS].filter(p => p.overall >= 72 && p.overall <= 78).slice(0, 3);
const VALUES = [40, 60, 40];
const START = 400;
const STEP = 520;
const FLY = 600;
export const SELL_DURATION = START + STEP * (CARDS.length - 1) + FLY + 1400;

export default function SellCards({ t }: { t: number }) {
  // Each coin adds its value to the balance as it lands, so the number never runs ahead of what has arrived.
  const landed = VALUES.reduce((sum, v, i) => sum + v * easeOut(seg(t, START + i * STEP + FLY - 120, START + i * STEP + FLY + 220)), 0);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', right: 16, top: 14 }}>
        <BalancePill value={135 + Math.round(landed)} color={landed > 0 ? 'var(--ui-success)' : 'var(--ui-brand-strong)'} scale={0.8} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '30%', display: 'flex', justifyContent: 'center', gap: 10 }}>
        {CARDS.map((player, i) => {
          const begin = START + i * STEP;
          const melt = easeInOut(seg(t, begin, begin + FLY));
          const enter = easeOut(seg(t, i * 90, i * 90 + 380));
          return (
            <div key={player.id} style={{ position: 'relative', width: 92, height: 140, opacity: enter * (1 - melt), transform: `translateY(${lerp(14, 0, enter) - melt * 40}px) scale(${lerp(1, 0.55, melt)})`, filter: `saturate(${1 - melt * 0.6})` }}>
              <PlayerCard player={player} scale={0.5} lite />
            </div>
          );
        })}
      </div>
      {CARDS.map((player, i) => {
        const begin = START + i * STEP;
        const p = seg(t, begin, begin + FLY);
        if (p <= 0 || p >= 1) return null;
        const startX = 50 + (i - 1) * 27;
        const e = easeInOut(p);
        return (
          <div key={`coin-${player.id}`} style={{ position: 'absolute', left: `${lerp(startX, 82, e)}%`, top: `${lerp(44, 10, e) - Math.sin(Math.PI * e) * 10}%`, transform: `translate(-50%, -50%) scale(${lerp(1.1, 0.7, e)})`, display: 'inline-flex', alignItems: 'center', gap: 4, ...DISPLAY, fontSize: 18, color: 'var(--ui-brand-strong)' }}>
            <CoinIcon size={18} className="mr-0" />+{VALUES[i]}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '70%', textAlign: 'center', opacity: easeOut(seg(t, START + FLY + 300, START + FLY + 700)), ...GAME }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>{CARDS.length} reservas vendidas</div>
        <div className="tabular-nums" style={{ marginTop: 6, fontSize: 14, fontWeight: 700, color: 'var(--ui-brand-strong)' }}>+{Math.round(landed)} créditos</div>
      </div>
    </div>
  );
}
