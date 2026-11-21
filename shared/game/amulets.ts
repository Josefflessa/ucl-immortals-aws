// UCL Immortals — Amuletos de competição (docs/design/features/amuletos-de-competicao.md).
// Itens consumíveis que o jogador aplica no Inventário (profiles.armed_amulets). Só multiplicam ganhos da competição
// do modo Clássico que ele salvar a seguir: nada de força, placar, estatística, ranking nem conquistas.
// O servidor gasta o item ao salvar a competição e deixa aplicado o que não rendeu.
import { isRankedDifficulty } from './competitionRanking';
import { GALA_MAIN_EVENT } from './mainEvents';

export const AMULET_IDS = ['cofre', 'recompensa', 'gols', 'vitorias', 'competicao', 'titularidade', 'faro'] as const;
export type AmuletId = (typeof AMULET_IDS)[number];

/** O que o amuleto multiplica. */
export type AmuletEffect = 'coins' | 'rewards' | 'goals' | 'wins' | 'competitions' | 'starts' | 'prestige';

/** Dois espaços iguais no Inventário. Dois amuletos iguais somam (+100% cada). */
export const AMULET_SLOTS = 2;

export type AmuletShop =
  | { currency: 'coins'; price: number }
  | { currency: 'prestige'; price: number; eventId: string };

export interface AmuletDef {
  id: AmuletId;
  /** Chave do item em `user_inventory`. */
  key: string;
  name: string;
  /** O que ele dobra, em uma frase curta. */
  effectText: string;
  /** Onde vale e como funciona, para a ficha do item. */
  detail: string;
  effect: AmuletEffect;
  icon: string;
  color: string;
  /** Só enquanto este evento principal estiver ativo. */
  eventId?: string;
  shop: AmuletShop;
}

// Preços iniciais, ajustados depois de testar. Moeda da conta na Loja, Prestígio na loja do evento.
export const AMULETS: readonly AmuletDef[] = [
  {
    id: 'cofre', key: 'consumable:cofre', name: 'Cofre em Dobro', effect: 'coins', icon: '/amuletos/cofre.webp', color: '#2FA84F',
    effectText: 'Dobra a moeda da conta paga no fim da competição.',
    detail: 'Vale para a próxima competição do modo Clássico que você terminar, de Bronze a Imortal. Soma com o bônus de fim de semana.',
    shop: { currency: 'prestige', price: 50, eventId: GALA_MAIN_EVENT.id },
  },
  {
    id: 'recompensa', key: 'consumable:recompensa', name: 'Recompensa em Dobro', effect: 'rewards', icon: '/amuletos/recompensa.webp', color: '#8E3CC9',
    effectText: 'Dobra o envelope e o pacote que a competição dá.',
    detail: 'Vale para a próxima competição do modo Clássico, de Bronze a Imortal. O pacote só vem para o campeão.',
    shop: { currency: 'coins', price: 400 },
  },
  {
    id: 'gols', key: 'consumable:gols', name: 'Gols em Dobro', effect: 'goals', icon: '/amuletos/gols.webp', color: '#F08A24',
    effectText: 'Cada gol conta em dobro nos objetivos de eventos e mini eventos.',
    detail: 'Vale para a próxima competição do modo Clássico. Não muda o placar, as estatísticas, o ranking nem o Prestígio.',
    shop: { currency: 'coins', price: 150 },
  },
  {
    id: 'vitorias', key: 'consumable:vitorias', name: 'Vitórias em Dobro', effect: 'wins', icon: '/amuletos/vitorias.webp', color: '#C8782E',
    effectText: 'Cada vitória conta em dobro nos objetivos de eventos e mini eventos.',
    detail: 'Vale para a próxima competição do modo Clássico. Não muda o placar, as estatísticas nem o ranking.',
    shop: { currency: 'coins', price: 150 },
  },
  {
    id: 'competicao', key: 'consumable:competicao', name: 'Competição em Dobro', effect: 'competitions', icon: '/amuletos/competicao.webp', color: '#1FA3A8',
    effectText: 'A competição concluída conta em dobro nas missões do passe e nos eventos.',
    detail: 'Vale para a próxima competição do modo Clássico. Não dobra as missões de pontos, que são do ranking.',
    shop: { currency: 'coins', price: 150 },
  },
  {
    id: 'titularidade', key: 'consumable:titularidade', name: 'Titularidade em Dobro', effect: 'starts', icon: '/amuletos/titularidade.webp', color: '#D93636',
    effectText: 'Dobra as titularidades das suas Únicas de evento para subir o nível ★ no Álbum.',
    detail: 'Vale para a próxima competição do modo Clássico que você terminar, em todas as partidas dela e para qualquer Única de evento que você tenha. Não muda a estatística da carta.',
    shop: { currency: 'prestige', price: 100, eventId: GALA_MAIN_EVENT.id },
  },
  {
    id: 'faro', key: 'consumable:faro', name: 'Faro de Artilheiro', effect: 'prestige', icon: '/amuletos/faro.webp', color: '#E3B227', eventId: GALA_MAIN_EVENT.id,
    effectText: `Dobra o Prestígio ganho com os gols na Bola de Ouro.`,
    detail: 'Só enquanto o evento da Bola de Ouro estiver ativo, e só no Lendário e no Imortal, que são as dificuldades que pagam Prestígio.',
    shop: { currency: 'coins', price: 200 },
  },
];

const AMULET_BY_ID = new Map<string, AmuletDef>(AMULETS.map(amulet => [amulet.id, amulet]));
const AMULET_BY_KEY = new Map<string, AmuletDef>(AMULETS.map(amulet => [amulet.key, amulet]));

export function amuletById(id: unknown): AmuletDef | null {
  return typeof id === 'string' ? AMULET_BY_ID.get(id) ?? null : null;
}

export function amuletByKey(key: string): AmuletDef | null {
  return AMULET_BY_KEY.get(key) ?? null;
}

/** Últimos instantes de uso do amuleto (ms), ou undefined se não vence. */
export function amuletValidUntil(amulet: AmuletDef): number | undefined {
  return amulet.eventId === GALA_MAIN_EVENT.id ? GALA_MAIN_EVENT.endsAt : undefined;
}

/** Se o amuleto pode ser usado agora: os de evento só com o evento ativo. */
export function isAmuletUsable(amulet: AmuletDef, now = Date.now()): boolean {
  if (amulet.eventId !== GALA_MAIN_EVENT.id) return true;
  return now >= GALA_MAIN_EVENT.startsAt && now < GALA_MAIN_EVENT.endsAt;
}

/** Lista válida de amuletos: só ids do catálogo, no máximo `AMULET_SLOTS`. Repetidos ficam (somam). */
export function normalizeAmulets(input: unknown): AmuletId[] {
  if (!Array.isArray(input)) return [];
  const ids: AmuletId[] = [];
  for (const value of input) {
    const amulet = amuletById(value);
    if (amulet) ids.push(amulet.id);
    if (ids.length >= AMULET_SLOTS) break;
  }
  return ids;
}

/** Multiplicador de um efeito: cada amuleto igual soma +100% (um dá x2, dois dão x3). */
export function amuletMultiplier(equipped: readonly AmuletId[], effect: AmuletEffect): number {
  let multiplier = 1;
  for (const id of equipped) if (AMULET_BY_ID.get(id)?.effect === effect) multiplier += 1;
  return multiplier;
}

/** Quantos amuletos de um efeito estão equipados. */
export function amuletCount(equipped: readonly AmuletId[], effect: AmuletEffect): number {
  return amuletMultiplier(equipped, effect) - 1;
}

/** O que o servidor grava em `report.amulets` e o que os leitores (pagamento, eventos, missões, Prestígio) consultam. */
export interface AmuletReport {
  /** Os amuletos que de fato renderam e foram gastos. */
  used: AmuletId[];
  coins: number;
  reward: number;
  goals: number;
  wins: number;
  competitions: number;
  starts: number;
  prestige: number;
}

export const NO_AMULETS: AmuletReport = { used: [], coins: 1, reward: 1, goals: 1, wins: 1, competitions: 1, starts: 1, prestige: 1 };

export function buildAmuletReport(used: readonly AmuletId[]): AmuletReport {
  return {
    used: [...used],
    coins: amuletMultiplier(used, 'coins'),
    reward: amuletMultiplier(used, 'rewards'),
    goals: amuletMultiplier(used, 'goals'),
    wins: amuletMultiplier(used, 'wins'),
    competitions: amuletMultiplier(used, 'competitions'),
    starts: amuletMultiplier(used, 'starts'),
    prestige: amuletMultiplier(used, 'prestige'),
  };
}

const PRESTIGE_DIFFICULTIES: readonly string[] = ['legendary', 'immortal'];

export interface AmuletContext {
  difficultyId: string;
  goals: number;
  wins: number;
  /** A conta jogou com alguma Única de evento como titular nesta competição. */
  eventStarts: boolean;
  now: number;
}

/** Se o amuleto rende algo nesta competição. O servidor só gasta (e só aplica) o que rende. */
export function amuletPays(amulet: AmuletDef, ctx: AmuletContext): boolean {
  if (!isRankedDifficulty(ctx.difficultyId) || !isAmuletUsable(amulet, ctx.now)) return false;
  switch (amulet.effect) {
    case 'coins': case 'rewards': case 'competitions': return true;
    case 'goals': return ctx.goals > 0;
    case 'wins': return ctx.wins > 0;
    case 'starts': return ctx.eventStarts;
    case 'prestige': return PRESTIGE_DIFFICULTIES.includes(ctx.difficultyId) && ctx.goals > 0;
  }
}

/** Aviso curto da tela de escolha quando o amuleto não renderia na competição escolhida, ou null. */
export function amuletNote(amulet: AmuletDef, difficultyId: string, now = Date.now()): string | null {
  if (!isAmuletUsable(amulet, now)) return 'Evento encerrado.';
  if (!isRankedDifficulty(difficultyId)) return 'Só vale de Bronze a Imortal.';
  if (amulet.effect === 'prestige' && !PRESTIGE_DIFFICULTIES.includes(difficultyId)) return 'Só rende no Lendário e no Imortal.';
  return null;
}

/** Multiplicador lido de um relatório salvo (SQL `json_extract` ou JSON): inteiro de 1 a AMULET_SLOTS + 1, senão 1. */
export function amuletMultiplierFromReport(value: unknown): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= AMULET_SLOTS + 1 ? n : 1;
}
