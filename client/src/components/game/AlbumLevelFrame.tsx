// UCL Immortals — the album level of a player's card (★2–★5): the metalwork that grows OUTSIDE
// the shield (public/cards/album-level-N.webp, cut from the approved sheet with only what lies
// beyond the original border). The card keeps its own border and interior untouched.
//
// The level frames are drawn with their own artwork, fixed in colour (gold, or the themed edition's
// own colours). Only the card's own ring (★1, always there) takes the rarity, trait and Única colours.
import type { CSSProperties, ReactNode } from 'react';
import { useCardFrameSetOwned } from '../../contexts/AlbumContext';
import { cardFrameSetFor } from '@shared/game/cardFrameSets';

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
 *  (cut from a sheet by scripts/cut-album-frame-sheet.mjs, which prints the placements). An optional
 *  `-glow` layer keeps its own colour on top. */
interface AlbumLevelFrameVariant {
  dir: string;
  placement: Record<2 | 3 | 4 | 5, FramePlacement>;
  glowLevels: readonly number[];
}

/** Encaixe da moldura da Bola de Ouro (Kane) em cada nível. Editável em #molduras-kane (salva aqui). */
export const KANE_GALA_PLACEMENT: Record<2 | 3 | 4 | 5, FramePlacement> = {
  2: { left: 0.0341, top: 0.0286, width: 1.0682, height: 1.0552 },
  3: { left: 0.0312, top: 0.071, width: 1.0568, height: 1.119 },
  4: { left: 0.0829, top: 0.0753, width: 1.1629, height: 1.1313 },
  5: { left: 0.0857, top: 0.1186, width: 1.1686, height: 1.1719 },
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
  // Temporada 0 (Gênese): filetes de ouro e azul-aço, estrela, disco solar, órbitas e constelações.
  genese: {
    dir: '/cards/genese/album-frame',
    placement: {
      2: { left: 0.0293, top: 0.0555, width: 1.0583, height: 1.0983 },
      3: { left: 0.0329, top: 0.1014, width: 1.0627, height: 1.1435 },
      4: { left: 0.0909, top: 0.1039, width: 1.1728, height: 1.1601 },
      5: { left: 0.0789, top: 0.1086, width: 1.1576, height: 1.1651 },
    },
    glowLevels: [],
  },
  // Temporada 1 (Valhalla): ferro escuro e ouro, serpente, elmo, corvos, dragões de proa e runas.
  valhalla: {
    dir: '/cards/valhalla/album-frame',
    placement: {
      2: { left: 0.0293, top: 0.064, width: 1.0612, height: 1.1584 },
      3: { left: 0.0356, top: 0.0793, width: 1.0681, height: 1.1698 },
      4: { left: 0.0677, top: 0.0819, width: 1.1294, height: 1.1749 },
      5: { left: 0.0553, top: 0.0853, width: 1.1104, height: 1.1878 },
    },
    glowLevels: [],
  },
  // Panteão do Olimpo: filetes de ouro, meandro grego, louros, raio alado, coroa e safiras.
  olimpo: {
    dir: '/cards/olimpo/album-frame',
    placement: {
      2: { left: 0.0294, top: 0.0269, width: 1.0614, height: 1.0657 },
      3: { left: 0.0359, top: 0.0166, width: 1.0657, height: 1.078 },
      4: { left: 0.048, top: 0.0954, width: 1.0928, height: 1.1649 },
      5: { left: 0.0957, top: 0.1416, width: 1.1914, height: 1.2072 },
    },
    glowLevels: [],
  },
  gala: {
    dir: '/cards/kane-gala',
    placement: KANE_GALA_PLACEMENT,
    // Sem camada de brilho: a extraída do desenho cobria a cruz e os detalhes dourados (ver docs).
    glowLevels: [],
  },
};

/** Cards whose album frame is a themed edition. */
const ALBUM_FRAME_VARIANT_BY_CARD: Record<string, keyof typeof ALBUM_LEVEL_FRAME_VARIANTS> = {
  suarez_halloween_unico: 'halloween',
  kane_ballon_dor_2026_unico: 'gala',
  // Únicas de temporada: quem tem a carta tem a moldura, sem compra de conjunto.
  lampard_unico: 'genese',
  haaland_valhalla_unico: 'valhalla',
  mbappe_olimpo_unico: 'olimpo',
  maradona_olimpo_unico: 'olimpo',
};

/** Artwork and placement of a card's album frame at a level (2–5). */
/** Encaixe de um conjunto de molduras pela pasta dele (a Loja mostra os níveis ★2 a ★5 sem ter a carta). */
export function framePlacementByDir(dir: string, level: 2 | 3 | 4 | 5): FramePlacement {
  return (Object.values(ALBUM_LEVEL_FRAME_VARIANTS).find(variant => variant.dir === dir) ?? { placement: ALBUM_LEVEL_FRAME_PLACEMENT }).placement[level];
}

export function albumFrameArt(level: 2 | 3 | 4 | 5, cardId?: string, galaFrameSetOwned = false): { url: string; glow: string | null; placement: FramePlacement } {
  // Carta de moldura vendida (Kane, Mbappé, Maradona): só mostra a temática com o conjunto comprado.
  const variant = cardId && (!cardFrameSetFor(cardId) || galaFrameSetOwned)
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

export default function AlbumLevelFrame({ level, cardId, galaFrameSetOwned: galaFrameSetOwnedOverride }: {
  level?: AlbumLevel;
  /** The card, for the cards that have a themed edition of the frame. */
  cardId?: string;
  /** The owning profile's purchase, when rendering a card for somebody else. */
  galaFrameSetOwned?: boolean;
}) {
  const viewerOwnsFrameSet = useCardFrameSetOwned()(cardId);
  const galaFrameSetOwned = Boolean(cardFrameSetFor(cardId)) && (galaFrameSetOwnedOverride ?? viewerOwnsFrameSet);
  if (!level || level < 2) return null;
  const { url, glow, placement: p } = albumFrameArt(level as 2 | 3 | 4 | 5, cardId, galaFrameSetOwned);
  const box: CSSProperties = {
    position: 'absolute',
    left: `${-p.left * 100}%`,
    top: `${-p.top * 100}%`,
    width: `${p.width * 100}%`,
    height: `${p.height * 100}%`,
    pointerEvents: 'none',
    // Acima da arte da carta, mas abaixo do OVR, nome e atributos (zIndex 5+ em PlayerCard), para o
    // ornamento de topo nunca cobrir o número.
    zIndex: 4,
  };
  return (
    <div aria-hidden="true" style={box}>
      <img src={url} alt="" draggable={false} loading="eager" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }} />
      {glow && <img src={glow} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }} />}
    </div>
  );
}

/** The most any frame reaches past the card, on each side (fractions of the card), over every level and edition. */
export const ALBUM_FRAME_MAX_REACH = [ALBUM_LEVEL_FRAME_PLACEMENT, ...Object.values(ALBUM_LEVEL_FRAME_VARIANTS).map(v => v.placement)]
  .flatMap(set => Object.values(set))
  .reduce((max, p) => ({
    left: Math.max(max.left, p.left),
    top: Math.max(max.top, p.top),
    right: Math.max(max.right, p.width - 1 - p.left),
    bottom: Math.max(max.bottom, p.height - 1 - p.top),
  }), { left: 0, top: 0, right: 0, bottom: 0 });

/** The most any frame reaches past a card of `width` × `height` px (already scaled), in whole px: the room a layout leaves around it. */
export function albumFrameReachPx(width: number, height: number): { top: number; right: number; bottom: number; left: number } {
  const r = ALBUM_FRAME_MAX_REACH;
  return { top: Math.ceil(r.top * height), right: Math.ceil(r.right * width), bottom: Math.ceil(r.bottom * height), left: Math.ceil(r.left * width) };
}

/** Room around a card of `width` × `height` px (already scaled), in the layout's own pixels.
 *  - `reserve` (grids, rows): every card gets the same room, the largest any frame needs, and the
 *    layout cancels it out with negative margins. Card bodies stay where they were and line up in a
 *    row whatever their level; the frame can still reach into the gap between neighbours.
 *  - `pad` (a card alone beside text, in a modal step): the same room, kept as real padding.
 *  - `room` (a card on its own, e.g. the zoom modal): the card's own frame gets its room as real
 *    padding, so a scroll area or modal never cuts it. Without a level (or below ★2) it adds nothing. */
export function AlbumFrameSpace({ mode = 'reserve', level, cardId, galaFrameSetOwned: galaFrameSetOwnedOverride, width, height, children }: {
  mode?: 'reserve' | 'room' | 'pad';
  level?: AlbumLevel;
  cardId?: string;
  galaFrameSetOwned?: boolean;
  width: number;
  height: number;
  children: ReactNode;
}) {
  const viewerOwnsFrameSet = useCardFrameSetOwned()(cardId);
  const px = (r: { left: number; top: number; right: number; bottom: number }) =>
    `${Math.ceil(r.top * height)}px ${Math.ceil(r.right * width)}px ${Math.ceil(r.bottom * height)}px ${Math.ceil(r.left * width)}px`;
  // `pad`: the same room as `reserve` but kept as real space (no negative margin), the size never depends on the level.
  if (mode === 'pad') return <div style={{ width: 'fit-content', padding: px(ALBUM_FRAME_MAX_REACH) }}>{children}</div>;
  if (mode === 'reserve') {
    const r = ALBUM_FRAME_MAX_REACH;
    const neg = `${-Math.ceil(r.top * height)}px ${-Math.ceil(r.right * width)}px ${-Math.ceil(r.bottom * height)}px ${-Math.ceil(r.left * width)}px`;
    return <div style={{ width: 'fit-content', padding: px(r), margin: neg }}>{children}</div>;
  }
  if (!level || level < 2) return <>{children}</>;
  const reach = albumFrameOverflow(level, cardId, Boolean(cardFrameSetFor(cardId)) && (galaFrameSetOwnedOverride ?? viewerOwnsFrameSet));
  return <div style={{ width: 'fit-content', padding: px(reach) }}>{children}</div>;
}
