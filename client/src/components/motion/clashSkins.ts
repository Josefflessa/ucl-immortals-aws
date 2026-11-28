// SKINS DO CONFRONTO — o cosmético da abertura da partida. A cena (MatchClash) tem sempre o mesmo esqueleto e a mesma informação
// (escudos, nomes, VS, geral, formação, técnico, placar). O que fica no meio e é compartilhado é FIXO para todo mundo: a divisão reta na vertical,
// a placa do VS, o texto do apito, de onde os escudos entram, o tranco e os sons (constantes em `MatchClash.tsx`).
// A skin só troca o que é de UM lado: o fundo da metade (campo e papel de parede), o escudo de arte atrás do escudo do clube, o anel, as cores
// e o mascote. Cada lado usa a skin de quem joga nele: a minha à esquerda e a do adversário (ou a padrão) à direita.
// Hoje só existem skins de prévia (`#animacoes`). Quando uma for aprovada e virar cosmético de conta, o catálogo de posse e validação
// vai para `shared/game/` seguindo `goalSkins.ts`, e este arquivo continua sendo o visual (mesmas chaves).

/** Arte opcional de mascote de um lado. Sem ela, o espaço fica vazio e a cena não muda. */
export interface ClashMascot {
  src: string;
  /** Largura em px na cena (a altura segue a proporção). */
  width: number;
  /** Quanto o mascote fica para fora do escudo, em px (positivo = para o lado de fora da cena). */
  outset: number;
  /** Verdadeiro se a arte olha para a esquerda: ela é espelhada no lado que precisa olhar para o centro. */
  facesLeft?: boolean;
}

/** Arte opcional da skin, desenhada por IA e salva como webp. Sem ela, vale só o desenho vetorial da skin. */
export interface ClashArt {
  /** Peça que fica atrás de cada escudo de clube e se choca com a do outro lado (por exemplo, um escudo viking). O centro da peça fica vazio. `mine` = esquerda, `theirs` = direita. */
  disc: { mine: string; theirs: string; /** Diâmetro em px na cena. */ size: number };
  /** Papel de parede da skin: uma cena ilustrada que ocupa a metade dela, atrás de tudo. Duas versões da mesma cena, retrato (celular) e paisagem (PC). */
  wallpaper?: { portrait: string; wide: string };
}

export interface ClashSkin {
  key: string;
  name: string;
  /** `mine` = cor da posição esquerda, `theirs` = cor da posição direita (vale a posição, não o dono, para dois jogadores com a mesma skin ficarem diferentes). */
  palette: {
    mine: string;
    theirs: string;
    /** Fundo da metade, de cima para baixo. */
    field: [string, string];
  };
  art?: ClashArt;
  mascots?: { mine?: ClashMascot; theirs?: ClashMascot };
}

export const CLASH_SKINS: Record<string, ClashSkin> = {
  classico: {
    key: 'classico',
    name: 'Clássico',
    palette: { mine: '#C9A84C', theirs: '#E0574F', field: ['#07130c', '#0b1d12'] },
  },
  // Escudos de Valhalla: na linguagem da Temporada 1 (2D chapado, entrelaçado nórdico sobre azul-noite), com dois escudos vikings
  // de arte própria que rolam, se chocam e recuam atrás dos escudos de clube, e um salão nórdico de papel de parede.
  // Arte gerada por IA, recortada em `client/public/clash/`.
  valhalla: {
    key: 'valhalla',
    name: 'Escudos de Valhalla',
    palette: { mine: '#E8B84A', theirs: '#B8C4D6', field: ['#0b0e15', '#12161f'] },
    art: {
      disc: { mine: '/clash/valhalla-mine.webp', theirs: '/clash/valhalla-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/valhalla-wall.webp', wide: '/clash/valhalla-wall-wide.webp' },
    },
  },
  // Coliseu: o anfiteatro romano ao entardecer, colunas dóricas e areia. Escudos romanos com coroa de louros, um dourado e outro carmesim.
  coliseu: {
    key: 'coliseu',
    name: 'Coliseu',
    palette: { mine: '#D9A441', theirs: '#C4452D', field: ['#17110c', '#221913'] },
    art: {
      disc: { mine: '/clash/coliseu-mine.webp', theirs: '/clash/coliseu-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/coliseu-wall.webp', wide: '/clash/coliseu-wall-wide.webp' },
    },
  },
  // Castelo Sengoku: salão de castelo japonês à noite, treliça, painéis shoji e pilares laqueados. Medalhão de sol (carmesim) e de lua (índigo e prata).
  sengoku: {
    key: 'sengoku',
    name: 'Castelo Sengoku',
    palette: { mine: '#D93A40', theirs: '#C9D3E6', field: ['#0b0e18', '#131829'] },
    art: {
      disc: { mine: '/clash/sengoku-mine.webp', theirs: '/clash/sengoku-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/sengoku-wall.webp', wide: '/clash/sengoku-wall-wide.webp' },
    },
  },
  // Templo do Sol: templo egípcio com teto de lápis-lazúli e colunas de papiro. Disco solar dourado e disco lunar turquesa.
  egito: {
    key: 'egito',
    name: 'Templo do Sol',
    palette: { mine: '#E0B23E', theirs: '#3FC3BA', field: ['#0a1226', '#101a38'] },
    art: {
      disc: { mine: '/clash/egito-mine.webp', theirs: '/clash/egito-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/egito-wall.webp', wide: '/clash/egito-wall-wide.webp' },
    },
  },
  // Metrópole Neon: rua futurista à noite, arranha-céus e linhas de neon em cor chapada, sem brilho nem halo. Anéis de mira digital, magenta e ciano.
  neon: {
    key: 'neon',
    name: 'Metrópole Neon',
    palette: { mine: '#FF4FA8', theirs: '#3DDCFF', field: ['#070812', '#0e1020'] },
    art: {
      disc: { mine: '/clash/neon-mine.webp', theirs: '/clash/neon-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/neon-wall.webp', wide: '/clash/neon-wall-wide.webp' },
    },
  },
  // Titanomaquia: salão do Olimpo com dois Titãs de pedra sustentando o entablamento sob a tempestade. Disco de safira (Olimpo) e de brasa (Titãs), o mesmo desenho.
  titanomaquia: {
    key: 'titanomaquia',
    name: 'Titanomaquia',
    palette: { mine: '#3F6FE0', theirs: '#D2452B', field: ['#070d22', '#0d1634'] },
    art: {
      disc: { mine: '/clash/titanomaquia-mine.webp', theirs: '/clash/titanomaquia-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/titanomaquia-wall.webp', wide: '/clash/titanomaquia-wall-wide.webp' },
    },
  },
  // Atlântida: templo submerso com colunas cobertas de coral e abóbada. Medalhões de concha nautilus, coral e aqua.
  atlantida: {
    key: 'atlantida',
    name: 'Atlântida',
    palette: { mine: '#5ED6D0', theirs: '#FF8A70', field: ['#061b26', '#0a2a3a'] },
    art: {
      disc: { mine: '/clash/atlantida-mine.webp', theirs: '/clash/atlantida-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/atlantida-wall.webp', wide: '/clash/atlantida-wall-wide.webp' },
    },
  },
  juventus: {
    key: 'juventus', name: 'Bianconeri',
    palette: { mine: '#D9B65D', theirs: '#C7D0D8', field: ['#101114', '#191b1e'] },
    art: {
      disc: { mine: '/clash/juventus-mine.webp', theirs: '/clash/juventus-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/juventus-wall.webp', wide: '/clash/juventus-wall-wide.webp' },
    },
  },
  milan: {
    key: 'milan', name: 'Rossoneri',
    palette: { mine: '#E34C4A', theirs: '#D6B160', field: ['#130d10', '#211316'] },
    art: {
      disc: { mine: '/clash/milan-mine.webp', theirs: '/clash/milan-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/milan-wall.webp', wide: '/clash/milan-wall-wide.webp' },
    },
  },
  'inter-milan': {
    key: 'inter-milan', name: 'Nerazzurri',
    palette: { mine: '#3588F5', theirs: '#BEC8D4', field: ['#080e19', '#101929'] },
    art: {
      disc: { mine: '/clash/inter-milan-mine.webp', theirs: '/clash/inter-milan-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/inter-milan-wall.webp', wide: '/clash/inter-milan-wall-wide.webp' },
    },
  },
  napoli: {
    key: 'napoli', name: 'Partenopei',
    palette: { mine: '#2F9CEB', theirs: '#E7F0FA', field: ['#061523', '#0b2035'] },
    art: {
      disc: { mine: '/clash/napoli-mine.webp', theirs: '/clash/napoli-theirs.webp', size: 164 },
      wallpaper: { portrait: '/clash/napoli-wall.webp', wide: '/clash/napoli-wall-wide.webp' },
    },
  },
};

export const DEFAULT_CLASH_SKIN = 'classico';

/** As imagens de uma skin (escudos de arte e papéis de parede). A padrão não tem imagem. */
export function clashSkinArtUrls(skin: ClashSkin): string[] {
  const art = skin.art;
  if (!art) return [];
  return [art.disc.mine, art.disc.theirs, art.wallpaper?.portrait, art.wallpaper?.wide].filter((url): url is string => Boolean(url));
}

/** Ordem de exibição (prévia e, depois, inventário). */
export const CLASH_SKIN_ORDER = ['classico', 'valhalla', 'coliseu', 'sengoku', 'egito', 'neon', 'atlantida', 'titanomaquia', 'juventus', 'milan', 'inter-milan', 'napoli'];
