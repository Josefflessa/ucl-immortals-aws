// UCL Immortals — looks of the goal screen skins (shared/game/goalSkins.ts has the catalog, same keys).
// A skin is only a skin: GoalCelebration keeps its skeleton, sizes, order, timings and information, and a skin changes the
// surface only: background scene, lettering, the plate of the team line, the chips, the base under each card, the milestone pill.
// Each scene is ONE static SVG (memoised, no filters, no blur, no animated gradients, no randomness). The real piece is drawn with
// the height of the screen (h, in the 420-wide units of the scene) so a tall phone gets a taller wall or more water.
import { memo, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { ASCENSAO_GODS, ascensaoKey, type AscensaoGod } from '@shared/game/ascensaoCatalog';

const W = 420;
/** Design height of the scenes: everything is drawn on a 420×560 grid and extended for a taller screen. */
const SH = 560;
const GOLD = '#D9B46A';

export interface GoalSkinStyle {
  /** Static scene drawn behind the column. h and w are the screen size in scene units: a phone is 420 wide and at least 560 tall, a PC screen is 560 tall and wider than 420. */
  scene?: ComponentType<{ h: number; w?: number }>;
  /** Page background under the scene. */
  base: string;
  /** Lettering of GOL / GOOOOOL! without the size: the size is the default one times titleScale. */
  title: CSSProperties;
  titleScale: number;
  /** Extra layer under the text (a carved cut), and a replacement of the plain text (to attach something to one letter). */
  titleBack?: (text: string) => ReactNode;
  titleRender?: (text: string) => ReactNode;
  /** Colours: scoring accent, the colour when the goal is the rival's, the assist chip. */
  accent: string;
  against: string;
  assist: string;
  /** Team line (crest and name). */
  team: CSSProperties;
  /** Chip over a card (GOL, GOL CONTRA, ASSISTÊNCIA), given its colour. */
  chip: (color: string) => CSSProperties;
  /** Base under a card, in the card's box. */
  slot: (accent: string) => ReactNode;
  /** Milestone pill (HAT-TRICK!). */
  pill: (accent: string) => CSSProperties;
  pillPrefix?: ReactNode;
}

/** A perched raven in profile, facing left: body and tail, folded wing, head with a heavy beak, eye, legs. */
function Raven({ size = 46, style, light = false }: { size?: number; style?: CSSProperties; light?: boolean }) {
  const body = light ? '#CFE3EA' : '#03070C';
  return (
    <svg aria-hidden="true" viewBox="-4 0 66 50" width={size} style={style}>
      <path d="M13 19 C 7 28 12 40 25 42 L42 42 L60 46 L58 40 L54 37 C 56 26 45 13 31 14 C 24 12 17 14 13 19 Z" fill={body} />
      <path d="M26 22 C 37 20 47 28 53 37 L38 39 C 30 37 26 31 26 22 Z" fill={light ? '#A9C3CE' : '#0C1722'} stroke={light ? '#7FA0AE' : '#24485C'} strokeWidth="1" />
      <circle cx="15" cy="14" r="7.5" fill={body} />
      <path d="M9 12 L-3 17 L10 19.5 Z" fill={body} />
      <path d="M10 9.5 C 13 6 19 6 21 9.5" fill="none" stroke="#24485C" strokeWidth="1" />
      <circle cx="13" cy="12.5" r="1.6" fill={light ? '#03070C' : '#CFE3EA'} />
      <path d="M29 42 L28 49 M35 42 L35 49" stroke={body} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
const font = (name: string): CSSProperties => ({ fontFamily: `'${name}', var(--font-display), serif` });

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗ';
const BLOCK_W = [74, 98, 60, 86, 78, 68, 92];

const ValhallaScene = memo(function ValhallaScene({ h, w = W }: { h: number; w?: number }) {
  const blocks: ReactNode[] = [];
  for (let row = 0; row < Math.ceil(h / 48); row += 1) {
    let x = -((row * 37) % 60);
    for (let i = 0; x < w; i += 1) {
      const bw = BLOCK_W[(row * 3 + i) % BLOCK_W.length];
      blocks.push(<rect key={`${row}-${i}`} x={x + 1} y={row * 48 + 1} width={bw - 2} height={46} rx={3} fill={['#12212B', '#102029', '#14252F'][(row + i) % 3]} />);
      x += bw;
    }
  }
  // On a wide screen the banners repeat along the beam, about one every 210 units, and none hangs behind the headline in the middle.
  const spans = Math.max(2, Math.round(w / 210));
  const inner = Array.from({ length: spans - 1 }, (_, i) => Math.round((w * (i + 1)) / spans)).filter(x => Math.abs(x - w / 2) > 190);
  const bannerXs = [34, ...inner, w - 34];
  const banner = (cx: number) => (
    <g key={cx}>
      <rect x={cx - 15} y={36} width={30} height={4} fill="#5C3D22" />
      <path d={`M${cx - 13} 40 L${cx + 13} 40 L${cx + 13} 138 L${cx} 124 L${cx - 13} 138 Z`} fill="#6E2A26" stroke={GOLD} strokeWidth={1.4} />
      <g fill="none" stroke={GOLD} strokeWidth={2} strokeLinejoin="round">
        <path d={`M${cx - 5} 66 L${cx + 5} 66 L${cx} 57 Z`} /><path d={`M${cx - 10} 82 L${cx} 82 L${cx - 5} 73 Z`} /><path d={`M${cx} 82 L${cx + 10} 82 L${cx + 5} 73 Z`} />
      </g>
    </g>
  );
  return (
    <svg aria-hidden="true" width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <pattern id="vh-knot" width="34" height="26" patternUnits="userSpaceOnUse">
          <path d="M0 6 C 9 -2 17 -2 17 6 S 25 14 34 6 M0 20 C 9 28 17 28 17 20 S 25 12 34 20" fill="none" stroke={GOLD} strokeWidth="2" opacity=".5" />
        </pattern>
        <radialGradient id="vh-vignette" cx="50%" cy="46%" r="70%"><stop offset="55%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity=".6" /></radialGradient>
      </defs>
      <rect width={w} height={h} fill="#0A141B" />
      {blocks}
      <rect x={0} y={34} width={w} height={22} fill="#0A141B" opacity=".7" />
      <text x={w / 2} y={51} textAnchor="middle" fill={GOLD} opacity=".3" fontSize={15} letterSpacing={9} style={font('Texturina')}>{RUNES.repeat(Math.max(1, Math.round(w / 420)))}</text>
      <rect x={0} y={0} width={w} height={32} fill="#2A1A0F" />
      <rect x={0} y={28} width={w} height={4} fill="#5C3D22" />
      <path d="M0 4 L34 4 C 46 0 52 8 46 14 L52 24 L36 20 L0 22 Z" fill="#3A2616" stroke={GOLD} strokeWidth="1.5" />
      <path d="M420 4 L386 4 C 374 0 368 8 374 14 L368 24 L384 20 L420 22 Z" transform={`translate(${w - 420} 0)`} fill="#3A2616" stroke={GOLD} strokeWidth="1.5" />
      <circle cx={40} cy={9} r={1.8} fill={GOLD} /><circle cx={w - 40} cy={9} r={1.8} fill={GOLD} />
      {[0, w - 34].map(x => (
        <g key={x}>
          <rect x={x} y={32} width={34} height={h - 32} fill="#18303C" />
          <rect x={x} y={32} width={34} height={h - 32} fill="url(#vh-knot)" />
          <rect x={x + (x === 0 ? 31 : 0)} y={32} width={3} height={h - 32} fill="#0A141B" />
        </g>
      ))}
      {bannerXs.map(banner)}
      <rect x={0} y={h - 24} width={w} height={24} fill="#070D12" />
      <rect x={0} y={h - 24} width={w} height={2} fill={GOLD} opacity=".35" />
      <rect width={w} height={h} fill="url(#vh-vignette)" />
    </svg>
  );
});
const valhallaSkin: GoalSkinStyle = {
  titleScale: 1,
  scene: ValhallaScene,
  base: '#0A141B',
  title: { ...font('Germania One'), fontWeight: 400, letterSpacing: '.02em', textShadow: '0 -1px 0 rgba(255,255,255,.14)' },
  titleBack: text => <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, color: '#000', opacity: 0.55, transform: 'translate(3px, 4px)' }}>{text}</span>,
  accent: GOLD, against: '#E58A7C', assist: '#93C5FD',
  team: { padding: '3px 12px', background: '#16262F', border: `1px solid ${GOLD}66`, borderRadius: 4 },
  chip: color => ({ color, background: '#16262F', border: `1px solid ${color}88`, borderRadius: 3 }),
  slot: () => <div aria-hidden="true" style={{ position: 'absolute', left: '-6%', right: '-6%', bottom: -7, height: 8, borderRadius: 3, background: '#3A2616', borderTop: '1px solid #5C3D22' }} />,
  pill: () => ({ background: '#16262F', color: GOLD, border: `1px solid ${GOLD}`, borderRadius: 4, boxShadow: 'inset 0 0 0 2px #0A141B', ...font('Germania One'), fontWeight: 400 }),
  pillPrefix: <span aria-hidden="true" style={font('Texturina')}>ᚠᚢᚦ</span>,
};

const PINES = [16, 40, 66, 104, 150, 262, 300, 338, 372, 400];
const miniRaven = (key: number) => <Raven key={key} size={20} light />;

const FjordScene = memo(function FjordScene({ h, w = W }: { h: number; w?: number }) {
  // The landscape stretches across a wide screen. The pines and the ripples keep their own size and repeat.
  const sx = w / W;
  const tiles = Math.ceil(sx);
  return (
    <svg aria-hidden="true" width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <linearGradient id="fj-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#070F1B" /><stop offset=".5" stopColor="#10263A" /><stop offset=".72" stopColor="#1B3F52" /></linearGradient>
        <linearGradient id="fj-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#12303F" /><stop offset="1" stopColor="#081822" /></linearGradient>
      </defs>
      <rect width={w} height={h} fill="url(#fj-sky)" />
      {Array.from({ length: Math.round(34 * sx) }, (_, i) => <circle key={i} cx={(i * 97 + 31) % (w - 10) + 5} cy={(i * 53 + 17) % 250 + 6} r={i % 5 === 0 ? 1.7 : 1} fill="#CFE3EA" opacity={0.3 + (i % 3) * 0.18} />)}
      <circle cx={w - 56} cy={52} r={18} fill="#E8EEF2" /><circle cx={w - 61} cy={47} r={3.5} fill="#C9D4DB" /><circle cx={w - 50} cy={59} r={2.6} fill="#C9D4DB" />
      <g transform={`scale(${sx} 1)`}>
      <path d="M0 150 C 90 104 160 190 250 138 S 380 116 420 148 L420 178 C 340 150 280 208 190 174 S 60 138 0 182 Z" fill="#2E9E8A" opacity=".17" />
      <path d="M0 176 C 80 140 150 214 240 168 S 370 150 420 176 L420 196 C 330 176 270 226 190 196 S 70 168 0 204 Z" fill="#7C5CC4" opacity=".12" />
      <path d="M40 126 C 120 96 190 150 270 120 S 360 104 400 122 L400 136 C 340 120 280 160 200 140 S 90 112 40 140 Z" fill="#8EE6C3" opacity=".08" />
      </g>
      {/* Everything from the ridges down follows the bottom of a taller screen. */}
      <g transform={`translate(0 ${h - SH})`}>
      <g transform={`scale(${sx} 1)`}>
      <path d="M0 372 L58 296 L108 346 L190 252 L272 338 L332 288 L420 362 L420 410 L0 410 Z" fill="#0F2233" />
      <path d="M190 252 L170 276 L184 272 L192 284 L204 270 L214 278 Z M58 296 L46 312 L56 308 L64 316 L72 306 Z M332 288 L318 306 L330 302 L338 312 L348 300 Z" fill="#CFE3EA" opacity=".85" />
      <path d="M0 392 L84 336 L156 382 L238 326 L326 380 L420 340 L420 424 L0 424 Z" fill="#0A1824" />
      </g>
      {Array.from({ length: tiles }, (_, k) => PINES.map((px, i) => {
        const x = px + k * W;
        if (x > w - 6) return null;
        const base = 392 + ((i * 7) % 12);
        const h = 26 + (i % 4) * 7;
        return <path key={`${k}-${px}`} d={`M${x} ${base - h} L${x + 9} ${base} L${x - 9} ${base} Z M${x} ${base - h * 0.62} L${x + 12} ${base + 2} L${x - 12} ${base + 2} Z`} fill="#06111A" />;
      }))}
      <rect x={0} y={410} width={w} height={SH - 410} fill="url(#fj-water)" />
      {[0, 1, 2, 3, 4].map(i => <rect key={i} x={w - 56 - 20 + i * 3} y={424 + i * 14} width={40 - i * 6} height={4} rx={2} fill="#E8EEF2" opacity={0.3 - i * 0.045} />)}
      {[438, 470, 504, 536].map((y, i) => <rect key={y} x={(i % 2 ? 20 : 90) * sx} y={y} width={(i % 2 ? 130 : 90) * sx} height={2} fill="#2C5468" opacity={0.6 - i * 0.1} />)}
      {/* Longship at anchor (side view): dragon prow and curled stern, clinker planks, shield rail, yard with the sail furled, stays and oars. */}
      <g transform={`translate(${w - 98} 526) scale(.42)`}>
        <g opacity=".55" fill="#2C5468"><rect x="30" y="76" width="140" height="3" rx="1.5" /><rect x="50" y="83" width="100" height="2.5" rx="1.2" /></g>
        <g stroke="#5C3D22" strokeWidth="2.6" strokeLinecap="round"><path d="M64 54 L54 82" /><path d="M96 54 L88 83" /><path d="M128 54 L122 83" /><path d="M158 54 L154 82" /></g>
        <g fill="#5C3D22"><rect x="48" y="80" width="12" height="4" rx="2" transform="rotate(-18 54 82)" /><rect x="82" y="81" width="12" height="4" rx="2" transform="rotate(-18 88 83)" /><rect x="116" y="81" width="12" height="4" rx="2" transform="rotate(-18 122 83)" /><rect x="148" y="80" width="12" height="4" rx="2" transform="rotate(-18 154 82)" /></g>
        <g stroke="#1A1008" strokeWidth="1.2" opacity=".85" fill="none"><path d="M100 2 L192 14" /><path d="M100 2 L10 24" /></g>
        <rect x="98" y="0" width="5" height="48" fill="#3A2616" />
        <rect x="58" y="9" width="84" height="4" rx="2" fill="#3A2616" />
        <rect x="62" y="13" width="76" height="9" rx="4.5" fill="#D6C7A1" stroke="#8B7B55" strokeWidth="1" />
        {[76, 100, 124].map(x => <rect key={x} x={x} y="12" width="4" height="11" fill="#6E2A26" />)}
        <path d="M16 48 L186 48 C 180 62 168 72 148 74 L52 74 C 34 72 22 62 16 48 Z" fill="#3A2616" stroke={GOLD} strokeWidth="2" strokeLinejoin="round" />
        <g stroke="#5C3D22" strokeWidth="1.6" opacity=".9"><path d="M24 56 L178 56" /><path d="M32 63 L170 63" /><path d="M44 69 L158 69" /></g>
        <path d="M16 48 C 6 42 3 30 11 20 C 10 30 16 38 26 46 Z" fill="#3A2616" stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M184 48 C 197 42 200 28 192 19 L194 11 C 198 8 205 11 205 16 L211 18 L204 22 C 206 31 202 42 190 50 Z" fill="#3A2616" stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="200" cy="15" r="1.6" fill={GOLD} />
        {Array.from({ length: 7 }, (_, i) => <g key={i}><circle cx={40 + i * 20} cy={56} r={7} fill={i % 2 ? '#D6C7A1' : '#6E2A26'} stroke="#1A1008" strokeWidth="1.4" /><circle cx={40 + i * 20} cy={56} r={2} fill={GOLD} /></g>)}
        <path d="M14 48 L188 48" stroke={GOLD} strokeWidth="2.4" />
      </g>
      <path d="M18 560 L22 520 L34 504 L52 512 L58 560 Z" fill="#050C13" />
      <text x={38} y={546} textAnchor="middle" fontSize={14} fill={GOLD} opacity=".55" style={font('Texturina')}>ᛟ</text>
      </g>
    </svg>
  );
});
const fjordSkin: GoalSkinStyle = {
  titleScale: 0.82,
  scene: FjordScene,
  base: '#070F1B',
  title: { ...font('Metal Mania'), fontWeight: 400, lineHeight: 0.95, letterSpacing: '.01em', whiteSpace: 'nowrap', textShadow: '0 4px 0 rgba(0,0,0,.55)' },
  // The raven stands on the stem of the last L, so it is tied to that letter and never floats.
  titleRender: text => {
    const k = text.lastIndexOf('L');
    return <>{text.slice(0, k)}<span style={{ position: 'relative', display: 'inline-block' }}>L<Raven size={40} style={{ position: 'absolute', left: -18, bottom: '92%' }} /></span>{text.slice(k + 1)}</>;
  },
  accent: '#CFE3EA', against: '#E58A7C', assist: '#93C5FD',
  team: { padding: '3px 12px', background: 'rgba(7,15,27,.72)', border: '1px solid #CFE3EA55', borderRadius: 999 },
  chip: color => ({ color, background: 'rgba(7,15,27,.8)', border: `1px solid ${color}77`, borderRadius: 999 }),
  slot: () => <div aria-hidden="true" style={{ position: 'absolute', left: '-8%', right: '-8%', bottom: -8, height: 4, borderRadius: 2, background: '#CFE3EA', opacity: 0.28 }} />,
  pill: () => ({ background: 'rgba(7,15,27,.8)', color: '#CFE3EA', border: '1px solid #CFE3EA88' }),
  pillPrefix: <>{[0, 1, 2].map(miniRaven)}</>,
};

// Trovão do Olimpo: o salão dos deuses sob a tempestade, arte ilustrada por IA e espelhada no eixo (uma vertical para o celular e uma larga
// para o PC, em client/public/goal-skins). O miolo é calmo e escuro, onde ficam o título e as cartas.
const CREAM = '#EFE4C6';
const OLY_GOLD = '#D8B25A';
export const OLYMPUS_GOAL_ART = { portrait: '/goal-skins/olimpo-trovao-portrait.webp', wide: '/goal-skins/olimpo-trovao-wide.webp' };
/** Cena de uma ilustração vertical (celular) e uma larga (PC). */
const artScene = (art: { portrait: string; wide: string }) => memo(function ArtScene({ h, w = W }: { h: number; w?: number }) {
  return <img src={w > h ? art.wide : art.portrait} alt="" aria-hidden="true" draggable={false} decoding="async" style={{ position: 'absolute', left: 0, top: '-4.5%', width: '100%', height: '104.5%', objectFit: 'cover', objectPosition: 'center top' }} />;
});
const OlympusScene = artScene(OLYMPUS_GOAL_ART);
const olympusSkin: GoalSkinStyle = {
  titleScale: 1,
  scene: OlympusScene,
  base: '#08122E',
  title: { fontFamily: 'var(--font-display), sans-serif', color: '#F6E7B8', textShadow: '0 3px 0 rgba(4,8,28,.85)' },
  titleBack: text => <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, color: OLY_GOLD, opacity: 0.35, transform: 'translate(0, 5px)' }}>{text}</span>,
  accent: OLY_GOLD, against: '#E58A7C', assist: '#93C5FD',
  team: { padding: '3px 12px', background: 'rgba(10,16,48,.82)', border: `1px solid ${OLY_GOLD}77`, borderRadius: 3 },
  chip: color => ({ color, background: 'rgba(10,16,48,.88)', border: `1px solid ${color}88`, borderRadius: 2 }),
  slot: () => <div aria-hidden="true" style={{ position: 'absolute', left: '-6%', right: '-6%', bottom: -7, height: 8, borderRadius: 2, background: CREAM, borderTop: `2px solid ${OLY_GOLD}`, opacity: 0.9 }} />,
  pill: () => ({ background: 'rgba(10,16,48,.9)', color: '#F6E7B8', border: `1px solid ${OLY_GOLD}`, borderRadius: 3, boxShadow: 'inset 0 0 0 2px #0A1030', fontFamily: "'Cinzel Decorative', var(--font-display), serif", fontWeight: 900 }),
  pillPrefix: <svg aria-hidden="true" viewBox="0 0 10 14" width="9" height="12" fill={OLY_GOLD}><path d="M6 0 L0 8 H4 L3 14 L10 5 H6 Z" /></svg>,
};

// Ascensão dos Deuses (nível II): a tela de gol de cada deus. Arte pintada no estilo das peças dele, o miolo calmo para o título e as cartas,
// e o GOL com a fonte e a textura do estilo de nome do deus (a textura entra pelo titleRender: o título recebe a cor de destaque por cima do estilo).
/** Escala do título por fonte: o GOOOOOL! de cada uma ocupa cerca de 300 px no celular (medido a 82 px: de 231 px no Prometeu a 530 no Zeus). */
const ASCENSAO_TITLE_SCALE: Record<string, number> = { zeus: 0.56, poseidon: 0.6, hades: 1.15, atena: 0.6, ares: 0.68, apolo: 0.67, artemis: 0.6, hermes: 0.75, afrodite: 0.68, hefesto: 0.64, demeter: 0.6, dionisio: 0.7, prometeu: 1.2 };
const ascensaoSkin = (god: AscensaoGod): GoalSkinStyle => ({
  titleScale: ASCENSAO_TITLE_SCALE[god.id],
  scene: artScene({ portrait: `/goal-skins/${ascensaoKey(god.id)}-portrait.webp`, wide: `/goal-skins/${ascensaoKey(god.id)}-wide.webp` }),
  base: '#070B16',
  title: { fontFamily: god.font, fontWeight: god.id === 'zeus' ? 900 : 400 },
  titleBack: text => <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, color: '#05070F', WebkitTextStroke: '0.16em #05070F', transform: 'translateY(0.05em)' }}>{text}</span>,
  titleRender: text => <span style={{ color: 'transparent', WebkitBackgroundClip: 'text', backgroundClip: 'text', backgroundImage: `url(/name-styles/ascensao/${god.id}.webp)`, backgroundSize: '256px', paddingInline: '0.05em' }}>{text}</span>,
  accent: god.color, against: '#E58A7C', assist: '#93C5FD',
  team: { padding: '3px 12px', background: 'rgba(6,9,20,.82)', border: `1px solid ${god.color}88`, borderRadius: 3 },
  chip: color => ({ color, background: 'rgba(6,9,20,.88)', border: `1px solid ${color}88`, borderRadius: 2 }),
  slot: () => <div aria-hidden="true" style={{ position: 'absolute', left: '-6%', right: '-6%', bottom: -7, height: 8, borderRadius: 2, background: god.color, borderTop: `2px solid ${GOLD}`, opacity: 0.85 }} />,
  pill: () => ({ background: 'rgba(6,9,20,.9)', color: god.color, border: `1px solid ${god.color}`, borderRadius: 3, boxShadow: 'inset 0 0 0 2px #060914' }),
});

export const GOAL_SKIN_STYLES: Record<string, GoalSkinStyle> = {
  ...Object.fromEntries(ASCENSAO_GODS.map(god => [ascensaoKey(god.id), ascensaoSkin(god)])),
  'olimpo-trovao': olympusSkin,
  'valhalla-salao': valhallaSkin,
  'valhalla-fiorde': fjordSkin,
};

/** The look for an account's goal skin key (unknown, null or the default = no skin: the current screen). */
export function goalSkinStyleFor(key: string | null | undefined): GoalSkinStyle | null {
  return (key ? GOAL_SKIN_STYLES[key] : undefined) ?? null;
}
