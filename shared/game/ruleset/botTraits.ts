// Características especiais dos bots no Modo Personalizado: quais fazem sentido para um time que não tem loja,
// créditos, missões, apostas nem capitão escolhido, e como sortear uma para cada titular sem repetir demais.
import { canAddVariant, type VariantFlag } from '../engine/draft';
import type { Player } from '../gameData';
import { positionGroup } from '../traits';

/**
 * Sem efeito num bot titular: dependem de economia, missões ou apostas que ele não tem, de quem escolhe pontos ou capitão,
 * de um XI inteiro com a mesma característica ou de ficar no banco (o sorteio só olha os 11 titulares).
 */
export const BOT_TRAIT_IGNORED: ReadonlySet<string> = new Set<VariantFlag>([
  'magnata', 'mercenario', 'apostador', 'midiatico', 'pechincheiro', 'estribado',
  'martir', 'capitaoNato', 'todosPorUm', 'decimoHomem', 'encostado',
]);

/** Funcionam, mas dependem de uma situação rara no time do bot (mesmo clube, fora de posição, derrota ou custo) e saem menos. */
const BOT_TRAIT_RARE: ReadonlySet<string> = new Set<VariantFlag>(['idolo', 'coringa', 'improvisador', 'lapidador', 'fragil', 'arrogante', 'pipoqueiro']);

/** Contam gols: não adiantam num goleiro nem num defensor. */
const SCORER_TRAITS: ReadonlySet<string> = new Set<VariantFlag>(['goleador', 'fominha', 'arrogante']);

/**
 * Medido por simulação (mesmo time contra ele sem características, 200 jogos): com 25% o bot vence cerca de 16 pontos
 * percentuais a mais e com 50%, cerca de 28. A partir daqui, com bots lendários ou imortais, o editor avisa e o Sortear não passa.
 */
export const BOT_TRAIT_HARD_PCT = 30;

/** Peso de sorteio de uma característica para uma posição. 0 = não sai. */
export function botTraitWeight(flag: string, position: string): number {
  if (BOT_TRAIT_IGNORED.has(flag)) return 0;
  const group = positionGroup(position);
  if (SCORER_TRAITS.has(flag) && (group === 'GK' || group === 'DEF')) return 0;
  if (flag === 'garcom' && group === 'GK') return 0;
  return BOT_TRAIT_RARE.has(flag) ? 0.5 : 1;
}

/** As características liberadas que algum bot pode receber. Vazio quando a lista só tem as que um bot não aproveita. */
export const botTraitsAllowed = (allowed: readonly string[]): string[] => allowed.filter(flag => botTraitWeight(flag, 'ST') > 0);

/**
 * Sorteia a característica de um titular, ou `undefined` quando não há nenhuma que sirva (ou a carta já tem a dela).
 * `taken` conta as já dadas ao time: cada repetição pesa menos, então o time sai variado.
 */
export function pickBotTrait(player: Player, allowed: readonly VariantFlag[], taken: ReadonlyMap<string, number>, rand: () => number): VariantFlag | undefined {
  if (!canAddVariant(player)) return undefined;
  const options = allowed
    .map(flag => ({ flag, weight: botTraitWeight(flag, player.position) / (1 + (taken.get(flag) ?? 0)) }))
    .filter(option => option.weight > 0);
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  if (total <= 0) return undefined;
  let roll = rand() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll < 0) return option.flag;
  }
  return options[options.length - 1].flag;
}
