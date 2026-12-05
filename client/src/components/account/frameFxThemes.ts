// Motion recipe of each avatar frame (preview only, see AnimatedFrameLayer). Frames of the same family
// share a base recipe and only change the tint, so a new frame needs one line here, or none (gold default).

import { ASCENSAO_GODS, ascensaoKey } from '@shared/game/ascensaoCatalog';

export type FrameFx = {
  /** The art's own pixels, brightened, fade in and out. `flicker` is irregular (fire, neon, circuits). */
  pulse: 'breathe' | 'flicker' | null;
  /** Seconds per turn of a brightened wedge that runs around the frame, 0 for none. */
  chase: number;
  /** A diagonal reflection that crosses the frame and rests. */
  shine: boolean;
  /** A wide, clearly visible white-blue reflection that sweeps the whole ring (the frame's own shape is the mask), for frames whose art is too dark for `shine` to show. */
  gleam?: boolean;
  /** How many of the measured bright spots twinkle (frameSparkles.ts), 0 to 6. */
  stars: number;
  /** Specks that leave the ring and fade. `rise` drifts up, `fall` down, `drift` straight out. */
  motes: { kind: 'rise' | 'fall' | 'drift'; count: number; square?: boolean } | null;
  /** Colored light just outside the ring. */
  halo: boolean;
  /** Overrides the catalog color for stars, motes and halo. */
  tint?: string;
};

const GOLD: FrameFx = { pulse: 'breathe', chase: 0, shine: true, stars: 6, motes: { kind: 'drift', count: 5 }, halo: true };
const EMBER: FrameFx = { pulse: 'flicker', chase: 0, shine: false, stars: 3, motes: { kind: 'rise', count: 9 }, halo: true, tint: '#ffb25a' };
const FROST: FrameFx = { pulse: 'breathe', chase: 9, shine: true, stars: 5, motes: { kind: 'fall', count: 8 }, halo: true, tint: '#dff3ff' };
const BUBBLES: FrameFx = { pulse: 'breathe', chase: 10, shine: true, stars: 4, motes: { kind: 'rise', count: 6 }, halo: true, tint: '#bdeaff' };
const NEON: FrameFx = { pulse: 'breathe', chase: 3.4, shine: false, stars: 2, motes: null, halo: true };
const CYBER: FrameFx = { pulse: 'flicker', chase: 2.6, shine: false, stars: 0, motes: { kind: 'drift', count: 6, square: true }, halo: true, tint: '#7ee7ff' };
// Só o reflexo de metal polido (cruza e descansa), para ficar leve. Sem partículas, respiração da arte, aura, estrelas nem brilho giratório.
const ASCENSAO: FrameFx = { pulse: null, chase: 0, shine: true, stars: 0, motes: null, halo: false };
const MYSTIC: FrameFx = { pulse: 'breathe', chase: 12, shine: false, stars: 3, motes: { kind: 'drift', count: 7 }, halo: true };

export const FRAME_FX: Record<string, FrameFx> = {
  'brasa-eterna': EMBER,
  'horizonte-ambar': { ...EMBER, stars: 4, motes: { kind: 'drift', count: 6 }, tint: '#ffc46b' },
  'valhalla-escudos': { ...EMBER, stars: 2, motes: { kind: 'rise', count: 5 }, tint: '#ffc46b' },
  'cristal-de-inverno': FROST,
  'prisma-fraturado': { ...FROST, chase: 6, motes: { kind: 'drift', count: 6 }, tint: '#e6d9ff' },
  'perola-das-mares': BUBBLES,
  'mare-celeste': { ...BUBBLES, tint: '#a6e8ee' },
  'noites-de-neon': NEON,
  'nucleo-cibernetico': CYBER,
  constelacao: { ...GOLD, stars: 6, motes: { kind: 'drift', count: 8 }, tint: '#a8c8ff' },
  'reliquia-do-deserto': { ...GOLD, motes: { kind: 'drift', count: 8 }, tint: '#ffd7a0' },
  'noite-dos-imortais': { ...MYSTIC, tint: '#c084fc' },
  valhalla: { ...MYSTIC, tint: '#9ad0ff' },
  'valhalla-corvos': { ...MYSTIC, tint: '#b8c4d6' },
  'valhalla-yggdrasil': { ...MYSTIC, shine: true, tint: '#f1c85b' },
  'jardim-de-jade': { ...MYSTIC, chase: 0, tint: '#7dffb0' },
  // Coração do Olimpo, acabamento Imortais: um reflexo atravessa o anel todo (sem o brilho giratório tipo radar, que o usuário recusou), a energia do mármore respira e os brilhinhos piscam nos quatro cristais (medidos na arte: antes eles estavam fora do lugar e pareciam uma mancha branca parada).
  'coracao-olimpo-imortais': { pulse: 'breathe', chase: 0, shine: true, gleam: true, stars: 4, motes: null, halo: true, tint: '#8fd0ff' },
  'coracao-olimpo-divino': { pulse: 'breathe', chase: 0, shine: true, gleam: true, stars: 3, motes: null, halo: true, tint: '#ffd86b' },
  // Ascensão dos Deuses: a mesma receita para os treze, só a cor da luz muda com o deus.
  ...Object.fromEntries(ASCENSAO_GODS.map(god => [ascensaoKey(god.id), { ...ASCENSAO, tint: god.color }])),
};

export const frameFx = (key: string): FrameFx => FRAME_FX[key] ?? GOLD;
