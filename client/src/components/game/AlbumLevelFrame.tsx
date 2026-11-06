// UCL Immortals — the album level of a player's card (★2–★5): the metalwork that grows OUTSIDE
// the shield (public/cards/album-level-N.webp, cut from the approved sheet with only what lies
// beyond the original border). The card keeps its own border and interior untouched.
//
// Coloured like the card's ring (rarity, special trait, Única, dual): the artwork is a mask
// filled with the ring's metal gradient, and its own shading is laid back over it, so a Bronze
// card's frame stays bronze at every level.
import type { CSSProperties } from 'react';
import { useMainEventItemOwned } from '../../contexts/AlbumContext';
import { ringGradient } from './CardShield';

export type AlbumLevel = 1 | 2 | 3 | 4 | 5;

/** Where the shield sits in each cut (fractions of the shield): the layer is placed so the
 *  shield in the artwork lands exactly on the card. Measured by the cutting script. */
export const ALBUM_LEVEL_FRAME_PLACEMENT: Record<2 | 3 | 4 | 5, { left: number; top: number; width: number; height: number }> = {
  2: { left: 0.0208, top: 0.0177, width: 1.0415, height: 1.0453 },
  3: { left: 0.0243, top: 0.0904, width: 1.0456, height: 1.1526 },
  4: { left: 0.0816, top: 0.0905, width: 1.1571, height: 1.1549 },
  5: { left: 0.079, top: 0.1185, width: 1.155, height: 1.1847 },
};

export type FramePlacement = (typeof ALBUM_LEVEL_FRAME_PLACEMENT)[2];

/** A themed edition of the frame for one card: same silhouette and line weight, its own artwork
 *  (cut from a sheet by scripts/cut-album-frame-sheet.mjs, which prints the placements). The metal
 *  still takes the card's ring colour; an optional `-glow` layer keeps its own colour on top. */
interface AlbumLevelFrameVariant {
  dir: string;
  placement: Record<2 | 3 | 4 | 5, FramePlacement>;
  glowLevels: readonly number[];
}

/** Encaixe da moldura da Bola de Ouro (Kane) em cada nível. Editável em #molduras-kane (salva aqui). */
export const KANE_GALA_PLACEMENT: Record<2 | 3 | 4 | 5, FramePlacement> = {
  2: { left: 0.0095, top: 0.031, width: 1.013, height: 1.0765 },
  3: { left: 0.014, top: 0.042, width: 1.017, height: 1.095 },
  4: { left: 0.048, top: 0.0785, width: 1.095, height: 1.1115 },
  5: { left: 0.0595, top: 0.0965, width: 1.1175, height: 1.136 },
};

const ALBUM_LEVEL_FRAME_VARIANTS: Record<string, AlbumLevelFrameVariant> = {
  // Halloween: pumpkin crest (lit from inside), bat wings, webs and thorns, a spider at the tip.
  halloween: {
    dir: '/cards/halloween/album-frame',
    placement: {
      2: { left: 0.0292, top: 0.0622, width: 1.0582, height: 1.1203 },
      3: { left: 0.0329, top: 0.1156, width: 1.0627, height: 1.201 },
      4: { left: 0.0909, top: 0.124, width: 1.1757, height: 1.2118 },
      5: { left: 0.0878, top: 0.1575, width: 1.1756, height: 1.2403 },
    },
    glowLevels: [3, 4, 5],
  },
  gala: {
    dir: '/cards/kane-gala',
    placement: KANE_GALA_PLACEMENT,
    glowLevels: [],
  },
};

/** Cards whose album frame is a themed edition. */
const ALBUM_FRAME_VARIANT_BY_CARD: Record<string, keyof typeof ALBUM_LEVEL_FRAME_VARIANTS> = {
  suarez_halloween_unico: 'halloween',
  kane_ballon_dor_2026_unico: 'gala',
};

/** Artwork and placement of a card's album frame at a level (2–5). */
export function albumFrameArt(level: 2 | 3 | 4 | 5, cardId?: string, galaFrameSetOwned = false): { url: string; glow: string | null; placement: FramePlacement } {
  const galaOwned = cardId === 'kane_ballon_dor_2026_unico' && galaFrameSetOwned;
  const variant = cardId && (cardId !== 'kane_ballon_dor_2026_unico' || galaOwned)
    ? ALBUM_LEVEL_FRAME_VARIANTS[ALBUM_FRAME_VARIANT_BY_CARD[cardId]]
    : undefined;
  if (!variant) return { url: `/cards/album-level-${level}.webp`, glow: null, placement: ALBUM_LEVEL_FRAME_PLACEMENT[level] };
  return {
    url: `${variant.dir}/album-level-${level}.webp`,
    glow: variant.glowLevels.includes(level) ? `${variant.dir}/album-level-${level}-glow.webp` : null,
    placement: variant.placement[level],
  };
}

/** How far the frame reaches past each side of the card (fractions of the card), so a layout can leave room for it. */
export function albumFrameOverflow(level: number | undefined, cardId?: string, galaFrameSetOwned = false): { left: number; top: number; right: number; bottom: number } {
  if (!level || level < 2) return { left: 0, top: 0, right: 0, bottom: 0 };
  const p = albumFrameArt(Math.min(5, Math.floor(level)) as 2 | 3 | 4 | 5, cardId, galaFrameSetOwned).placement;
  return { left: p.left, top: p.top, right: p.width - 1 - p.left, bottom: p.height - 1 - p.top };
}

/** A card with two special traits shows the second one on the right half (ring and frame alike). */
export const DUAL_RIGHT_HALF = 'inset(0 0 0 50%)';

export default function AlbumLevelFrame({ level, color, secondColor, cardId, compact = false }: {
  level?: AlbumLevel;
  color: string;
  /** Second special trait's colour: paints the right half (the frame is symmetric, so 50% is the card's centre). */
  secondColor?: string;
  /** The card, for the cards that have a themed edition of the frame. */
  cardId?: string;
  /** The small card (grids, the pitch): its fine lines are thickened a touch so they still read. */
  compact?: boolean;
}) {
  const ownsGalaFrameSet = useMainEventItemOwned('kane-card-frame-set');
  const galaFrameSetOwned = cardId === 'kane_ballon_dor_2026_unico' && ownsGalaFrameSet;
  if (!level || level < 2) return null;
  const galaOverlay = galaFrameSetOwned;
  const { url, glow, placement: p } = albumFrameArt(level as 2 | 3 | 4 | 5, cardId, galaFrameSetOwned);
  const box: CSSProperties = {
    position: 'absolute',
    left: `${-p.left * 100}%`,
    top: `${-p.top * 100}%`,
    width: `${p.width * 100}%`,
    height: `${p.height * 100}%`,
    pointerEvents: 'none',
    zIndex: galaOverlay ? 8 : 0,
  };
  if (galaOverlay) return <div aria-hidden="true" style={box}><img src={url} alt="" draggable={false} loading="eager" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }} /></div>;
  const mask: CSSProperties = {
    WebkitMaskImage: `url(${url})`,
    maskImage: `url(${url})`,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
  };
  return (
    <div aria-hidden="true" style={box}>
      {/* The metal, in the card's colour. */}
      <div key={`metal-${url}`} style={{ position: 'absolute', inset: 0, ...mask, background: ringGradient(color), filter: compact ? `drop-shadow(0 0 0.6px ${color}) drop-shadow(0 0 0.4px ${color})` : undefined }} />
      {secondColor && (
        <div key={`metal2-${url}`} style={{ position: 'absolute', inset: 0, clipPath: DUAL_RIGHT_HALF }}>
          <div style={{ position: 'absolute', inset: 0, ...mask, background: ringGradient(secondColor), filter: compact ? `drop-shadow(0 0 0.6px ${secondColor}) drop-shadow(0 0 0.4px ${secondColor})` : undefined }} />
        </div>
      )}
      {/* Its relief (bevels, highlights) from the artwork itself, laid over the colour. */}
      <img
        key={`relief-${url}`}
        src={url}
        alt=""
        draggable={false}
        loading="eager"
        fetchPriority="high"
        decoding="sync"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', filter: 'grayscale(1) contrast(1.15)', mixBlendMode: 'overlay', opacity: 0.85 }}
      />
      {/* A themed edition's own light (e.g. the carved pumpkin), in its own colour. */}
      {glow && <img key={`glow-${glow}`} src={glow} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }} />}
    </div>
  );
}
