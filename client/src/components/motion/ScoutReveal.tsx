// CAÇA-TALENTOS — the four options arrive face down and each one is revealed on a tap (a flip with a glow by rarity).
// When it would play: after Caça-Talentos is paid, instead of showing the four players at once.
import { Star } from 'lucide-react';
import { PLAYERS } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import { DISPLAY, GAME } from './MotionParts';
import { easeOut, easeOutBack, lerp, pulse, seg } from './motionMath';

/** Times (ms on the timeline) at which the auto variant flips each card. */
export const SCOUT_AUTO_TAPS = [1500, 2100, 2700, 3300];

const picks = [...PLAYERS].filter(p => p.overall >= 80).sort((a, b) => b.overall - a.overall);
const OPTIONS = [picks[Math.floor(picks.length * 0.02)], picks[Math.floor(picks.length * 0.2)], picks[Math.floor(picks.length * 0.45)], picks[Math.floor(picks.length * 0.7)]].filter(Boolean);
const glowOf = (overall: number) => (overall >= 90 ? 'rgba(232,200,74,.9)' : overall >= 85 ? 'rgba(192,198,214,.8)' : 'rgba(180,130,80,.7)');

export default function ScoutReveal({ t, taps, onTap }: { t: number; taps: (number | null)[]; onTap?: (index: number) => void }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '14px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignContent: 'center', justifyItems: 'center' }}>
      {OPTIONS.map((player, i) => {
        const arrive = easeOutBack(seg(t, i * 130, i * 130 + 520));
        const tap = taps[i];
        const flip = tap === null ? 0 : easeOut(seg(t, tap, tap + 520));
        const revealed = flip > 0.5;
        const glow = tap === null ? 0 : pulse(t, tap + 150, tap + 950);
        const angle = lerp(180, 0, flip);
        return (
          <div key={player.id} data-tap onClick={event => { event.stopPropagation(); if (taps[i] === null) onTap?.(i); }} role="button" tabIndex={0} aria-label={revealed ? `${player.shortName}, ${player.overall}` : `Carta ${i + 1}, virada. Toque para revelar`}
            onKeyDown={event => { if ((event.key === 'Enter' || event.key === ' ') && taps[i] === null) { event.preventDefault(); event.stopPropagation(); onTap?.(i); } }}
            style={{ position: 'relative', width: 130, height: 220, perspective: 700, opacity: seg(t, i * 130, i * 130 + 200), transform: `translateY(${(1 - arrive) * -60}px) rotate(${(1 - arrive) * (i % 2 ? 6 : -6)}deg)`, filter: `drop-shadow(0 0 ${26 * glow}px ${glowOf(player.overall)})` }}>
            <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg)` }}>
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 14, border: '2px solid var(--ui-brand-line)', background: 'radial-gradient(90% 70% at 50% 35%, rgba(201,168,76,.22), transparent 70%), linear-gradient(160deg, #1b1b2e, #0b0b14)', display: 'grid', placeItems: 'center', ...GAME }}>
                <div style={{ textAlign: 'center' }}>
                  <Star size={34} color="#E8C84A" fill="rgba(232,200,74,.3)" aria-hidden="true" />
                  <div style={{ ...DISPLAY, marginTop: 8, fontSize: 18, letterSpacing: '.08em', color: 'var(--ui-brand-strong)' }}>TOQUE</div>
                </div>
              </div>
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
                {revealed || flip > 0 ? <PlayerCard player={player} scale={0.54} showAlbumLevel lite /> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
