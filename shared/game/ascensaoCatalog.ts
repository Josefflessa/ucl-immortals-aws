// UCL Immortals — Ascensão dos Deuses (2º ato do Panteão): o conjunto de cada deus. Sem imports, para os catálogos de
// cosméticos (nameStyles, events, profileCovers) poderem usar. As regras ficam em panteao.ts (docs/design/features/ascensao-dos-deuses.md).

/** Ambrosia paga ao ascender cada nível (I, II e III). */
export const ASCENSAO_PRICES = [500, 800, 1000] as const;

export interface AscensaoGod {
  /** Mesmo id do deus em PANTEAO_GODS. A chave das três peças é `ascensao-<id>`. */
  id: string;
  /** Nome das três peças (estilo de nome, moldura e capa). */
  title: string;
  /** Fonte do estilo de nome (servida pelo jogo, client/src/nameFonts.css). */
  font: string;
  color: string;
  /** Metas dos níveis I, II e III, na medida do deus (cumulativas desde que a Ascensão abre). */
  goals: readonly [number, number, number];
  /** Quando a medida da Ascensão difere da do deus. */
  unit?: string;
}

export const ASCENSAO_GODS: readonly AscensaoGod[] = [
  { id: 'zeus', title: 'Trovão de Zeus', font: "'Cinzel Decorative', serif", color: '#4F9BFF', goals: [200, 450, 750] },
  { id: 'poseidon', title: 'Maré de Poseidon', font: "'Original Surfer', cursive", color: '#2FC4C0', goals: [400, 850, 1450] },
  { id: 'hades', title: 'Sombra de Hades', font: "'Pirata One', display", color: '#8B6FD0', goals: [15, 30, 45] },
  { id: 'atena', title: 'Coruja de Atena', font: "'Gloock', serif", color: '#C8D2E0', goals: [6, 12, 18] },
  { id: 'ares', title: 'Fúria de Ares', font: "'Black Ops One', display", color: '#E0483E', goals: [250, 500, 800] },
  { id: 'apolo', title: 'Sol de Apolo', font: "'Abril Fatface', serif", color: '#F2C24B', goals: [400, 850, 1400] },
  { id: 'artemis', title: 'Lua de Ártemis', font: "'Uncial Antiqua', serif", color: '#6FCF8A', goals: [500, 1000, 1650] },
  { id: 'hermes', title: 'Asas de Hermes', font: "'Racing Sans One', display", color: '#46D9E8', goals: [15, 30, 50] },
  { id: 'afrodite', title: 'Rosa de Afrodite', font: "'Yeseva One', serif", color: '#F08CB4', goals: [200, 400, 700] },
  { id: 'hefesto', title: 'Oficina de Hefesto', font: "'Alfa Slab One', serif", color: '#F08A3C', goals: [250, 500, 750] },
  { id: 'demeter', title: 'Safra de Deméter', font: "'Chonburi', serif", color: '#D9A441', goals: [6, 12, 18], unit: 'campanhas perfeitas (15 vitórias seguidas)' },
  { id: 'dionisio', title: 'Vinho de Dionísio', font: "'Bagel Fat One', display", color: '#A8366A', goals: [100, 200, 350] },
  { id: 'prometeu', title: 'Fogo de Prometeu', font: "'Jolly Lodger', display", color: '#FF7A1A', goals: [15, 35, 55] },
];

/** O nível I dá o estilo de nome, o II a moldura (com o fundo do avatar) e o III a capa e a tela de gol. */
export const ASCENSAO_PRIZES = [['name-style'], ['avatar-frame'], ['profile-cover', 'goal-skin']] as const;

export const ascensaoKey = (godId: string): string => `ascensao-${godId}`;
