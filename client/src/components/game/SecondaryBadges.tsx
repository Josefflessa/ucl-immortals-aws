// Secondary positions on the right edge of a draft card, so the pick can be weighed at a glance.
// Each pill wears the card's own background and border, and sits half inside and half outside the card.
// The parent is `relative` and as big as the card (200 x 324 times `scale`).
import { POS_PT, displaySecondaries, type Player } from '@shared/game/gameData';
import { getCardTheme, UNIQUE_STYLE } from './PlayerCard';

// What the card body looks like at a glance (its textures are images, so the theme's dark base would not match).
const BODY: Record<string, { bg: string; text: string }> = {
  gold: { bg: 'linear-gradient(160deg,#EBCF7C,#B88D2E)', text: '#2a1d04' },
  silver: { bg: 'linear-gradient(160deg,#E4E7EF,#9096A8)', text: '#1a1d27' },
  bronze: { bg: 'linear-gradient(160deg,#D9915A,#8a4f22)', text: '#2a1406' },
  legendary: { bg: 'linear-gradient(160deg,#E2761F,#8a3406)', text: '#fff1e0' },
};

/** `compact`: for the small card (92 x 146), with smaller pills that still sit on its right edge. */
export default function SecondaryBadges({ player, scale = 1, compact = false }: { player: Player; scale?: number; compact?: boolean }) {
  const secondaries = displaySecondaries(player);
  if (secondaries.length === 0) return null;
  const theme = getCardTheme(player.rarity);
  const uniq = UNIQUE_STYLE[player.id]; // Única: the pill wears her own texture and ring
  const body = uniq ? { bg: `linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.45)), center / cover url(${uniq.texture}), #0c0a04`, text: '#fff8dc' } : BODY[player.rarity] ?? { bg: theme.bg, text: theme.statColor };
  const border = uniq?.ring ?? theme.border;
  return (
    <div className="pointer-events-none absolute flex flex-col items-center gap-1" style={{ right: 0, top: compact ? 30 : `${68 * scale}px`, transform: 'translateX(50%)' }} aria-label={`Posições secundárias: ${secondaries.map(pos => POS_PT[pos] ?? pos).join(', ')}`}>
      {secondaries.map(pos => (
        <span key={pos} className={compact ? 'rounded-full text-center text-[9px] font-black leading-none' : 'rounded-full text-center text-[11px] font-black leading-none'} style={{ minWidth: compact ? 26 : 35, padding: compact ? '3px 4px' : '4px 6px', background: body.bg, color: body.text, border: `1.5px solid ${border}`, textShadow: '0 1px 2px rgba(0,0,0,.7)', boxShadow: '0 2px 6px rgba(0,0,0,.55)', fontFamily: 'var(--font-game), sans-serif' }}>{POS_PT[pos] ?? pos}</span>
      ))}
    </div>
  );
}

/** For compact cards with no room for the pills: the same positions as a line of text under the card. */
export function SecondaryLine({ player }: { player: Player }) {
  const secondaries = displaySecondaries(player);
  if (secondaries.length === 0) return null;
  return (
    <span className="block text-center text-[11px] font-bold leading-tight text-[var(--ui-text-muted)]">
      2ª: {secondaries.map(pos => POS_PT[pos] ?? pos).join(' · ')}
    </span>
  );
}
