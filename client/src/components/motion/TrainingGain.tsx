// TREINO — an attribute goes up (Finalização 80 → 83) with a glow on the number and the bar, over the real card.
// When it would play: after "Treinar jogador" confirms. Training again keeps the modal open, so the beats repeat.
import { PLAYERS } from '@shared/game/gameData';
import PlayerCard, { type PlayerCardStats } from '../game/PlayerCard';
import { DISPLAY, Flash, GAME } from './MotionParts';
import { easeOut, lerp, pulse, seg } from './motionMath';

const GAINS = [3, 2, 2];
const START = 450;
const STEP = 1250;
export const trainingDuration = (hits: number) => START + STEP * hits + 500;

const player = PLAYERS.find(p => p.shooting >= 80 && p.shooting <= 84 && p.overall >= 86) ?? PLAYERS[0];
const GOLD = 'var(--ui-brand-strong)';

export default function TrainingGain({ t, hits }: { t: number; hits: number }) {
  const gains = GAINS.slice(0, hits);
  const base = player.shooting;
  let value = base;
  let glow = 0;
  let lastHit = -1;
  gains.forEach((gain, k) => {
    const start = START + k * STEP;
    value += gain * easeOut(seg(t, start, start + 520));
    glow = Math.max(glow, pulse(t, start + 250, start + 1050));
    if (t >= start) lastHit = k;
  });
  const shown = Math.round(value);
  const stats: PlayerCardStats = { overall: player.overall, pace: player.pace, shooting: shown, passing: player.passing, dribbling: player.dribbling, defending: player.defending, physical: player.physical };
  const total = gains.reduce((sum, g) => sum + g, 0);
  const prev = lastHit < 0 ? base : base + gains.slice(0, lastHit).reduce((sum, g) => sum + g, 0);
  const hitStart = START + Math.max(0, lastHit) * STEP;
  const chip = lastHit < 0 ? 0 : seg(t, hitStart, hitStart + 250) * (1 - seg(t, hitStart + 800, hitStart + 1200));
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      <Flash p={glow * 0.22} color="var(--ui-brand-strong)" y="40%" />
      <div style={{ filter: `drop-shadow(0 0 ${22 * glow}px rgba(232,200,74,${0.7 * glow}))` }}>
        <PlayerCard player={player} effectiveStats={stats} scale={0.78} showAlbumLevel lite />
      </div>
      <div style={{ width: '78%', ...GAME }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.14em', color: 'var(--ui-text-muted)' }}>FINALIZAÇÃO</span>
          <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8 }}>
            <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 800, color: 'var(--ui-success)', opacity: chip, transform: `translateY(${(1 - chip) * 6}px)` }}>+{lastHit < 0 ? 0 : gains[lastHit]}</span>
            <span className="tabular-nums" style={{ ...DISPLAY, fontSize: 30, lineHeight: 1, color: GOLD, textShadow: `0 0 ${14 * glow}px ${GOLD}`, transform: `scale(${1 + 0.16 * glow})`, display: 'inline-block' }}>{shown}</span>
          </span>
        </div>
        <div style={{ position: 'relative', height: 10, borderRadius: 999, background: 'var(--ui-surface-3)', overflow: 'hidden', boxShadow: `0 0 ${16 * glow}px rgba(232,200,74,${0.6 * glow})` }}>
          <div style={{ position: 'absolute', inset: 0, width: `${lerp(0, 100, Math.min(1, value / 99))}%`, background: 'linear-gradient(90deg, #A9822B, var(--ui-brand-strong))', borderRadius: 999 }} />
          {lastHit >= 0 && (
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${Math.min(100, prev / 99 * 100)}%`, width: `${Math.max(0, Math.min(100, value / 99 * 100) - Math.min(100, prev / 99 * 100))}%`, background: 'linear-gradient(90deg, #fff8, #fff)', opacity: 0.35 + 0.65 * glow, borderRadius: 999 }} />
          )}
        </div>
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ui-text-muted)', opacity: seg(t, trainingDuration(hits) - 700, trainingDuration(hits) - 300) }}>
          {player.shortName} · +{total} em Finalização
        </div>
      </div>
    </div>
  );
}
