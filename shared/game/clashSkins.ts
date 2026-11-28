// UCL Immortals — skins do Confronto, a abertura da partida ("Skin de Confronto", cosmético de competição).
// A conta ganha as skins no passe da temporada ou em mini-eventos, guarda as que tem e joga com a que escolheu (Inventário, aba
// Cosméticos). O visual de cada skin mora no cliente (client/src/components/motion/clashSkins.ts, mesmas chaves). Este arquivo é o que o
// servidor precisa para conceder e validar. Cada lado da abertura usa a skin de quem joga nele. Spec: docs/design/features/skins-do-confronto.md.

export interface ClashSkinItem {
  key: string;
  name: string;
  /** Account coins to buy it in the shop. Absent when it is only earned (hoje nenhuma é vendida). */
  shopPrice?: number;
  /** Earned only in an event or in the season pass; says which. */
  earnedIn?: string;
}

/** A abertura padrão: toda conta tem, nunca é comprada nem guardada. */
export const DEFAULT_CLASH_SKIN_KEY = 'classico';

export const CLASH_SKIN_ITEMS: readonly ClashSkinItem[] = [
  { key: 'valhalla', name: 'Escudos de Valhalla', earnedIn: 'Passe da Temporada 1, trilha Premium' },
  { key: 'neon', name: 'Metrópole Neon', earnedIn: 'Mini-evento Confronto: Metrópole Neon' },
  { key: 'coliseu', name: 'Coliseu', earnedIn: 'Mini-evento Confronto: Coliseu' },
  { key: 'sengoku', name: 'Castelo Sengoku', earnedIn: 'Mini-evento Confronto: Castelo Sengoku' },
  { key: 'egito', name: 'Templo do Sol', earnedIn: 'Mini-evento Confronto: Templo do Sol' },
  { key: 'atlantida', name: 'Atlântida', earnedIn: 'Mini-evento Confronto: Atlântida' },
  { key: 'titanomaquia', name: 'Titanomaquia', earnedIn: 'Panteão do Olimpo, 20 selos' },
  { key: 'juventus', name: 'Bianconeri', earnedIn: 'Mini-evento Gigantes da Bota' },
  { key: 'milan', name: 'Rossoneri', earnedIn: 'Mini-evento Gigantes da Bota' },
  { key: 'inter-milan', name: 'Nerazzurri', earnedIn: 'Mini-evento Gigantes da Bota' },
  { key: 'napoli', name: 'Partenopei', earnedIn: 'Mini-evento Gigantes da Bota' },
];

export const CLASH_SKIN_BY_KEY = new Map(CLASH_SKIN_ITEMS.map(skin => [skin.key, skin]));

/** A skin de Confronto que uma conta pode ter (a padrão não é guardada). */
export function isClashSkinKey(key: unknown): key is string {
  return typeof key === 'string' && CLASH_SKIN_BY_KEY.has(key);
}
