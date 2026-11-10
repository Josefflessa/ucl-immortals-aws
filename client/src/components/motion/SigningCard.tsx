// CONTRATAÇÃO — the card you chose rises to the center, a "CONTRATADO" title marks it, then it settles into a bench slot.
// When it would play: after picking a player (Caça-Talentos, pacote, recrutamento do fim da rodada). The server has already added the card.
import { PLAYERS } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import { DISPLAY, GAME } from './MotionParts';
import { easeInOut, easeOut, easeOutBack, lerp, seg } from './motionMath';

export const SIGNING_DURATION = 3300;
const player = [...PLAYERS].filter(p => p.overall >= 84 && p.overall <= 88)[2] ?? PLAYERS[0];
const IMPACT = 700;
const SETTLE = 1900;
const SLOTS = 5;

export default function SigningCard({ t }: { t: number }) {
  const rise = easeOutBack(seg(t, 0, IMPACT));
  const title = easeOut(seg(t, IMPACT, IMPACT + 420));
  const settle = easeInOut(seg(t, SETTLE, SETTLE + 800));
  // The card leaves the center (% of the stage) and lands on the third bench slot.
  const y = lerp(40, 82, settle);
  const scale = lerp(1, 0.2, settle);
  const landed = seg(t, SETTLE + 600, SETTLE + 900);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '6%', textAlign: 'center', opacity: title * (1 - settle), ...GAME }}>
        <span style={{ ...DISPLAY, fontSize: 30, letterSpacing: '.12em', color: 'var(--ui-brand-strong)' }}>CONTRATADO</span>
      </div>
      <div style={{ position: 'absolute', left: '50%', top: `${y}%`, width: 190, height: 290, marginLeft: -95, marginTop: -145, transform: `scale(${lerp(0.5, 1, rise) * scale})`, opacity: Math.min(1, rise * 1.5) }}>
        <PlayerCard player={player} scale={0.95} showAlbumLevel lite />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '82%', display: 'flex', justifyContent: 'center', gap: 8, transform: 'translateY(-50%)', opacity: easeOut(seg(t, SETTLE - 400, SETTLE)) }}>
        {Array.from({ length: SLOTS }, (_, i) => (
          <span key={i} style={{ width: 34, height: 48, borderRadius: 8, border: `1.5px ${i === 2 ? 'solid' : 'dashed'} ${i === 2 && landed > 0 ? 'var(--ui-brand-strong)' : 'var(--ui-line)'}`, background: i === 2 && settle > 0.95 ? 'var(--ui-brand-soft)' : 'var(--ui-surface-inset)' }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '92%', textAlign: 'center', fontSize: 12, fontWeight: 800, letterSpacing: '.1em', color: 'var(--ui-text-muted)', opacity: easeOut(seg(t, SETTLE + 500, SETTLE + 900)), ...GAME }}>NO BANCO</div>
    </div>
  );
}
