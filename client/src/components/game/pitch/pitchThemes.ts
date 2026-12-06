// UCL Immortals — pitch themes (prototype for a future "Gramado" cosmetic).
// A theme repaints only what is under the players. Two rules keep the play readable:
//   1. Anything bold lives OUTSIDE the lines (ad boards, snow, sea, streamers) — a clip keeps it there.
//   2. On the grass itself only soft things: mowing, a faint emblem, faint puddles or wear, and
//      light that stays in the corners. Lines always draw on top and keep full contrast.
// Players, ball, faces and every gameplay cue never change.

export type MowingPattern = 'stripes' | 'checker' | 'diagonal' | 'earth' | 'sand' | 'wet' | 'lozenge' | 'slabs';

export interface BoardStyle {
  /** Board face and its edge. */
  fill: string;
  edge: string;
  /** Colour of the drawn motif. */
  ink: string;
  /** What is drawn on each board: a decorative pattern, never text (too small to read). */
  motif: 'stars' | 'deco' | 'snowflakes' | 'brush' | 'reflection' | 'zigzag' | 'haunted' | 'shields' | 'meander';
  /** Varied colours per board (overrides `fill`), e.g. hand-painted wall or carnival. */
  palette?: string[];
  /** Hand-painted (slight tilt, uneven edges) instead of printed LED boards. */
  painted?: boolean;
  /** LED glow around the text. */
  glow?: string;
}

export interface PitchTheme {
  id: string;
  name: string;
  /** One line on what the theme is (shown in the shop later). */
  tagline: string;
  surround: string;
  grass: [string, string];
  pattern: MowingPattern;
  line: string;
  /** 'chalk' = hand-drawn and broken; 'rope' = beach rope with knots. */
  lineStyle?: 'paint' | 'chalk' | 'rope';
  lineGlow?: string;
  net: string;
  posts: string;
  emblem?: 'starball' | 'laurel' | 'confetti' | 'sun' | 'web' | 'valknut' | 'meander' | null;
  emblemColor?: string;
  /** Soft marks on the grass, under the lines. */
  ground?: 'worn' | 'puddles' | 'mist' | 'inlay' | null;
  /** Bold decoration in the margin, outside the lines. */
  margin?: 'snowdrifts' | 'beach' | 'streamers' | 'graveyard' | 'runestones' | 'colonnade' | null;
  boards?: BoardStyle;
  light?: 'floodlights' | 'gold' | 'frost' | 'dusk' | 'sun' | 'storm' | 'party' | 'eerie' | 'aurora' | null;
  particles?: 'flashes' | 'embers' | 'snow' | 'dust' | 'rain' | 'confetti' | 'wisps' | null;
}

export const PITCH_THEMES: readonly PitchTheme[] = [
  {
    id: 'classic',
    name: 'Clássico',
    tagline: 'O gramado de sempre.',
    surround: '#0e2615',
    grass: ['#14391f', '#123320'],
    pattern: 'stripes',
    line: 'rgba(255,255,255,.55)',
    net: 'rgba(255,255,255,.75)',
    posts: '#fff',
  },
  {
    id: 'champions-night',
    name: 'Noite de Champions',
    tagline: 'Refletores, placas de LED estreladas e a bola de estrelas no meio-campo.',
    surround: '#050816',
    grass: ['#0f3022', '#0b281c'],
    pattern: 'stripes',
    line: 'rgba(225,235,255,.78)',
    lineGlow: 'rgba(140,170,255,.5)',
    net: 'rgba(225,235,255,.8)',
    posts: '#f2f6ff',
    emblem: 'starball',
    emblemColor: 'rgba(225,234,255,.45)',
    boards: { fill: '#0a1030', edge: '#2a3a7a', ink: '#dfe8ff', glow: 'rgba(120,150,255,.9)', motif: 'stars' },
    light: 'floodlights',
    particles: 'flashes',
  },
  {
    id: 'immortal',
    name: 'Imortal',
    tagline: 'O salão das lendas: linhas de ouro, louros e brasas.',
    surround: '#0a0805',
    grass: ['#13281b', '#0f2216'],
    pattern: 'checker',
    line: 'rgba(242,210,104,.92)',
    lineGlow: 'rgba(232,200,74,.55)',
    net: 'rgba(242,210,104,.8)',
    posts: '#ffe58f',
    emblem: 'laurel',
    emblemColor: 'rgba(242,210,104,.6)',
    boards: { fill: '#0d0b06', edge: '#a8862f', ink: '#f2d268', glow: 'rgba(232,200,74,.6)', motif: 'deco' },
    light: 'gold',
    particles: 'embers',
  },
  {
    id: 'winter',
    name: 'Inverno',
    tagline: 'Jogo na neve: placas cobertas, montes nos cantos, flocos caindo.',
    /* Dark, cold margin so the white goals and nets stand out; the snow piles carry the white. */
    surround: '#1c2a38',
    grass: ['#2d5b41', '#285239'],
    pattern: 'diagonal',
    line: '#ffffff',
    lineGlow: 'rgba(160,210,255,.4)',
    net: 'rgba(255,255,255,.9)',
    posts: '#fff',
    margin: 'snowdrifts',
    boards: { fill: '#1d3b5c', edge: '#cfe3f3', ink: '#e8f4ff', motif: 'snowflakes' },
    light: 'frost',
    particles: 'snow',
  },
  {
    id: 'varzea',
    name: 'Várzea',
    tagline: 'Terrão de bairro: cal riscada à mão e muro pintado de várias cores.',
    surround: '#3b2a1a',
    grass: ['#76603f', '#5b6e34'],
    pattern: 'earth',
    line: 'rgba(250,246,236,.85)',
    lineStyle: 'chalk',
    net: 'rgba(250,246,236,.7)',
    posts: '#f3ece0',
    ground: 'worn',
    boards: {
      fill: '#e9e2d0', edge: '#8a7a5c', ink: 'rgba(42,33,24,.55)', painted: true, motif: 'brush',
      palette: ['#e9e2d0', '#f2c94c', '#6fcf97', '#e9e2d0', '#56ccf2', '#f2994a'],
    },
    light: 'dusk',
    particles: 'dust',
  },
  {
    id: 'beach',
    name: 'Praia',
    tagline: 'Futebol de areia: linhas de corda, mar de um lado e guarda-sóis do outro.',
    surround: '#e8d5a6',
    grass: ['#e3cc96', '#dcc38b'],
    pattern: 'sand',
    line: '#1f5fa8',
    lineStyle: 'rope',
    net: 'rgba(255,255,255,.85)',
    posts: '#ffffff',
    emblem: 'sun',
    emblemColor: 'rgba(214,150,60,.35)',
    margin: 'beach',
    light: 'sun',
  },
  {
    id: 'rain',
    name: 'Chuva',
    tagline: 'Noite de chuva: gramado molhado, reflexo dos refletores e chuva fina.',
    surround: '#0b1218',
    grass: ['#183a2a', '#143223'],
    pattern: 'wet',
    line: 'rgba(240,248,255,.85)',
    net: 'rgba(240,248,255,.8)',
    posts: '#f5faff',
    boards: { fill: '#11181f', edge: '#3a4652', ink: 'rgba(201,214,226,.5)', motif: 'reflection' },
    light: 'storm',
    particles: 'rain',
  },
  {
    id: 'carnival',
    name: 'Carnaval',
    tagline: 'Folia no estádio: placas coloridas, serpentinas e confete.',
    surround: '#1a0b2e',
    grass: ['#17402a', '#133722'],
    pattern: 'stripes',
    line: 'rgba(255,255,255,.75)',
    net: 'rgba(255,255,255,.8)',
    posts: '#fff',
    emblem: 'confetti',
    margin: 'streamers',
    boards: {
      fill: '#7b2cbf', edge: '#ffd60a', ink: 'rgba(255,255,255,.85)', motif: 'zigzag',
      palette: ['#7b2cbf', '#06a77d', '#f72585', '#ffb703', '#3a86ff'],
    },
    light: 'party',
    particles: 'confetti',
  },
  {
    id: 'halloween',
    name: 'Halloween',
    tagline: 'Noite das bruxas no cemitério: teia no meio-campo, túmulos e lanternas de abóbora, lua, névoa e morcegos.',
    surround: '#0d0815',
    grass: ['#132a22', '#10241d'],
    pattern: 'stripes',
    line: 'rgba(236,232,250,.82)',
    lineGlow: 'rgba(170,130,255,.35)',
    net: 'rgba(225,220,240,.78)',
    posts: '#ece8fa',
    emblem: 'web',
    emblemColor: 'rgba(225,220,240,.24)',
    ground: 'mist',
    margin: 'graveyard',
    boards: {
      fill: '#1b0f2a', edge: '#ff8c28', ink: '#ff9a3c', glow: 'rgba(255,130,30,.55)', motif: 'haunted',
      palette: ['#1b0f2a', '#221034', '#160c22'],
    },
    light: 'eerie',
    particles: 'wisps',
  },
  {
    id: 'valhalla',
    name: 'Valhalla',
    tagline: 'O salão dos imortais: pedra azul-petróleo, linhas de ouro, braseiros e aurora.',
    surround: '#06121a',
    grass: ['#10303b', '#0b232d'],
    pattern: 'lozenge',
    line: 'rgba(224,192,120,.92)',
    net: 'rgba(224,192,120,.66)',
    posts: '#d9b46a',
    emblem: 'valknut',
    emblemColor: 'rgba(224,192,120,.5)',
    ground: 'inlay',
    margin: 'runestones',
    boards: { fill: '#1a130e', edge: '#c79a4c', ink: '#d9b46a', motif: 'shields', palette: ['#1a130e', '#22170f', '#150f0a'] },
    light: 'aurora',
    particles: 'snow',
  },
  {
    id: 'agora',
    name: 'Ágora',
    tagline: 'A praça do Olimpo ao entardecer: lajes de mármore, anel de meandro, colunas atrás dos gols e oliveiras nos cantos.',
    surround: '#15100a',
    grass: ['#33453f', '#293a33'],
    pattern: 'slabs',
    line: 'rgba(250,243,222,.92)',
    net: 'rgba(250,243,222,.7)',
    posts: '#f3e6c0',
    emblem: 'meander',
    emblemColor: 'rgba(236,214,150,.55)',
    margin: 'colonnade',
    boards: { fill: '#17130d', edge: '#c9a45a', ink: '#e8d29a', motif: 'meander', palette: ['#17130d', '#1d170f', '#130f09'] },
    light: 'dusk',
    particles: 'dust',
  },
  {
    id: 'nuvens',
    name: 'Nuvens do Olimpo',
    tagline: 'Um dia claro no topo do mundo: relva azul-céu, bancos de nuvem nas bordas, placas douradas e poeira de ouro no ar.',
    surround: '#bcd8f2',
    grass: ['#86b4e8', '#7aa8de'],
    pattern: 'checker',
    line: 'rgba(255,255,255,.95)',
    net: 'rgba(255,255,255,.8)',
    posts: '#fff7dc',
    emblem: 'laurel',
    emblemColor: 'rgba(255,244,205,.6)',
    ground: 'mist',
    margin: 'snowdrifts',
    boards: { fill: '#f4e7bd', edge: '#c9a14a', ink: '#8a6a22', motif: 'stars', palette: ['#f4e7bd', '#efdfae', '#f8edcb'] },
    light: 'sun',
    particles: 'dust',
  },
  {
    id: 'mare',
    name: 'Mar de Poseidon',
    tagline: 'Relva verde-água com mosaico de pérolas, aurora marinha, bolhas subindo, o mar nas bordas e placas de coral.',
    surround: '#0b3f4a',
    grass: ['#1fa9a4', '#1a9ca0'],
    pattern: 'stripes',
    line: 'rgba(240,255,250,.92)',
    net: 'rgba(240,255,250,.75)',
    posts: '#fff0e0',
    emblem: 'sun',
    emblemColor: 'rgba(255,255,255,.55)',
    ground: 'inlay',
    margin: 'beach',
    boards: { fill: '#ff7a6b', edge: '#ffd0c4', ink: '#fff2ec', motif: 'brush', painted: true, palette: ['#ff7a6b', '#f26b8a', '#ff9a5a'] },
    light: 'aurora',
    particles: 'snow',
  },
];

export const DEFAULT_PITCH_THEME = PITCH_THEMES[0];

export const PITCH_THEME_BY_ID = new Map(PITCH_THEMES.map(theme => [theme.id, theme]));

/** The theme for an account's pitch key (unknown or null = the default pitch). */
export function pitchThemeFor(key: string | null | undefined): PitchTheme {
  return (key ? PITCH_THEME_BY_ID.get(key) : undefined) ?? DEFAULT_PITCH_THEME;
}
