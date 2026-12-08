// Pontes entre o RuleSet e o motor: pool com cache, opções de draft que nunca saem vazias e bots do pool.
import { ALL_UNIQUE_CARDS, PLAYERS, DIFFICULTY_LEVELS, effectiveSecondaries, type Player } from '../gameData';
import { DRAFT_VARIANT_POOL, applyShopVariant, canPlayDraftPosition, draftSlotIndex, generateDraftOptions, getNeededPositions, type VariantFlag } from '../engine/draft';
import { generateBotTeam, rebuildTeamChemistry } from '../engine/bots';
import { random } from '../random';
import type { Team } from '../engine/teamModel';
import { botTraitsAllowed, pickBotTrait } from './botTraits';
import { albumPickFormations, buildPool, minimumSquadCost, poolKey, styleSlice } from './pool';
import { samePrimaryPosition, samePositionForSlot } from '../positions';
import { getFormation } from '../formationVariants';
import { createInitialClubProjects } from '../clubProjects';
import { withMatchIntensity } from '../discipline';
import { canonicalClubName } from '../crests';
import { INTENSITY_SCALE, squadSizeFor, type RuleSet } from './types';

const poolCache = new Map<string, Player[]>();

/** Pool das regras, calculado uma vez por combinação de filtros. */
export function poolFor(rules: Pick<RuleSet, 'pool'>): readonly Player[] {
  // O pool do Álbum muda de conta para conta: calcula na hora, sem cache.
  if (rules.pool.source === 'album') return buildPool(rules);
  const key = poolKey(rules);
  let pool = poolCache.get(key);
  if (!pool) {
    pool = buildPool(rules);
    if (poolCache.size > 32) poolCache.clear();
    poolCache.set(key, pool);
  }
  return pool;
}

/** Quantos jogadores de cada lado do pool dos bots: o do pool filtrado, ou o catálogo inteiro. */
export function botPoolFor(rules: RuleSet): readonly Player[] {
  // Os bots nunca recrutam do seu Álbum: com o Álbum como fonte, usam o catálogo com os mesmos filtros.
  return rules.bots.fromPool ? poolFor({ pool: { ...rules.pool, source: 'catalog', albumIds: undefined } }) : PLAYERS;
}

/**
 * Opções de uma rodada do draft. O pool já foi conferido (poolViability), mas se uma rodada ainda assim sair sem
 * opção o draft não pode travar: relaxa o filtro só nessa rodada, em vez de deixar o jogador preso.
 */
export function draftOptionsForRules(rules: RuleSet, needed: string[], alreadyDrafted: string[], minimumOverall = 0, ownDrafted: string[] = alreadyDrafted): Player[] {
  const chance = rules.build.variantChancePct / 100;
  const count = rules.build.method === 'random' ? 6 : rules.build.draftOptions;
  const variants = variantsFor(rules);
  const whole = poolFor(rules);
  const full = whole;
  const viableAlbumOptions = (options: Player[], source: readonly Player[]) => {
    // No Álbum, preserve a possibilidade de completar as posições.
    if (rules.pool.source !== 'album') return options;
    const fits = options.filter(player => albumAllows(rules, whole, needed, alreadyDrafted, ownDrafted, player));
    const used = new Set([...alreadyDrafted, ...options.map(player => player.id)]);
    const extra: Player[] = [];
    for (const player of [...source].sort((a, b) => a.overall - b.overall)) {
      if (fits.length + extra.length >= count) break;
      if (used.has(player.id) || player.overall < minimumOverall || (needed.length > 0 && !needed.some(role => canPlayDraftPosition(player, role)))) continue;
      if (albumAllows(rules, whole, needed, alreadyDrafted, ownDrafted, player)) extra.push(player);
    }
    return [...fits, ...generateDraftOptions(needed, alreadyDrafted, extra.length, minimumOverall, chance, extra, variants)];
  };
  const style = rules.build.draftStyle;
  if (style === 'nation' || style === 'club') {
    // Um país (ou clube) sorteado por escolha. Tenta até achar um com opções para as vagas que faltam.
    const keyOf = (p: Player) => (style === 'nation' ? p.nation : canonicalClubName(p.club));
    for (const group of shuffled(groupsOf(full, count, style))) {
      const groupPool = full.filter(p => keyOf(p) === group);
      const picked = generateDraftOptions(needed, alreadyDrafted, count, minimumOverall, chance, groupPool, variants);
      if (picked.length >= count) {
        const fits = viableAlbumOptions(picked, groupPool);
        if (fits.length > 0) return fits.map(player => (style === 'nation' ? { ...player, draftDrawNation: group } : { ...player, draftDrawClub: group }));
      }
    }
  }
  const styled = style === 'strong' || style === 'modest' ? styledPool(full, style) : null;
  // O estilo só afasta cartas do sorteio. Se a faixa não render opções suficientes, volta ao pool inteiro nessa rodada.
  if (styled) {
    const picked = generateDraftOptions(needed, alreadyDrafted, count, minimumOverall, chance, styled, variants);
    if (picked.length >= count) {
      const fits = viableAlbumOptions(picked, styled);
      if (fits.length > 0) return fits;
    }
  }
  const options = viableAlbumOptions(generateDraftOptions(needed, alreadyDrafted, count, minimumOverall, chance, full, variants), full);
  if (options.length > 0) return options;
  // Rede de segurança em degraus: primeiro solta a nota mínima, depois recorre ao catálogo.
  const kept = generateDraftOptions(needed, alreadyDrafted, count, 0, chance, whole, variants);
  return kept.length > 0 ? kept : generateDraftOptions(needed, alreadyDrafted, count, 0, chance, PLAYERS, variants);
}

/**
 * Testa se, depois da escolha, o Álbum ainda permite completar o elenco com cartas distintas.
 */
function albumAllows(rules: RuleSet, pool: readonly Player[], needed: string[], alreadyDrafted: string[], ownDrafted: string[], player: Player): boolean {
  const remaining = [...needed];
  if (remaining.length > 0) {
    let index = remaining.findIndex(role => role === player.position);
    if (index < 0) index = remaining.findIndex(role => samePrimaryPosition(role, player.position));
    if (index < 0) for (const role of [...(player.masteredPositions ?? []), ...effectiveSecondaries(player)]) {
      index = remaining.findIndex(slot => samePositionForSlot(role, slot));
      if (index >= 0) break;
    }
    if (index < 0) return false;
    remaining.splice(index, 1);
  }
  const reserves = squadSizeFor(rules) - ownDrafted.length - 1 - remaining.length;
  const excluded = new Set([...alreadyDrafted, ...ownDrafted, player.id]);
  const cost = minimumSquadCost(pool.filter(card => !excluded.has(card.id)), remaining, reserves);
  return Number.isFinite(cost);
}

const groupCache = new WeakMap<readonly Player[], Record<'nation' | 'club', Map<string, number>>>();
/** Países (ou clubes) do pool com ao menos `min` cartas. O pool já traz só o que as regras liberam. */
function groupsOf(pool: readonly Player[], min: number, kind: 'nation' | 'club'): string[] {
  let cached = groupCache.get(pool);
  if (!cached) { cached = { nation: new Map(), club: new Map() }; groupCache.set(pool, cached); }
  let counts = cached[kind];
  if (counts.size === 0) {
    for (const p of pool) { const key = kind === 'nation' ? p.nation : canonicalClubName(p.club); counts.set(key, (counts.get(key) ?? 0) + 1); }
  }
  return Array.from(counts).filter(([, n]) => n >= min).map(([key]) => key);
}
function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, 12);
}

const styleCache = new WeakMap<readonly Player[], Record<string, Player[]>>();
/** Os 40% de maior nota do pool (craques) ou os 50% de menor nota (azarão). */
function styledPool(pool: readonly Player[], style: 'strong' | 'modest'): Player[] {
  const cached = styleCache.get(pool) ?? {};
  if (!cached[style]) {
    cached[style] = styleSlice(pool, style);
    styleCache.set(pool, cached);
  }
  return cached[style];
}

/** Características que podem sair, na ordem do jogo. Só as que o jogo sorteia (as aposentadas ficam de fora). */
export function variantsFor(rules: Pick<RuleSet, 'traits'> | null | undefined): readonly VariantFlag[] {
  return rules ? DRAFT_VARIANT_POOL.filter(flag => rules.traits.allowed.includes(flag)) : DRAFT_VARIANT_POOL;
}

/**
 * A formação pode ser usada: está liberada e, quando o elenco é escolhido do Álbum, o Álbum consegue montá-la.
 * `playable` pode vir de um cálculo já feito (a conta do Álbum não é de graça) para as telas não repetirem.
 */
export function formationPlayable(rules: RuleSet | null | undefined, formationId: string, playable?: readonly string[]): boolean {
  if (!rules) return true;
  if (!rules.build.formations.includes(formationId)) return false;
  if (rules.build.method !== 'album') return true;
  return (playable ?? albumPickFormations(rules)).includes(formationId);
}

/**
 * Elenco sorteado (e as primeiras cartas do híbrido): sorteia as opções de cada vaga como no draft e fica com a primeira que
 * cabe, sem vetos. `optionsFor(vagas que faltam, ids já escolhidos)` devolve as opções (com o nível do Álbum já aplicado, se for o caso)
 * e `lock` carimba a carta escolhida. Solo e sala usam esta mesma função.
 */
export function autoPickSquad(count: number, formationId: string, optionsFor: (needed: string[], takenIds: string[]) => Player[], lock: (card: Player) => Player = card => card, squadSize = 13): (Player | undefined)[] {
  const drafted: (Player | undefined)[] = Array(squadSize).fill(undefined);
  const roles = getFormation(formationId)?.positions.map(position => position.role) ?? [];
  for (let pick = 0; pick < count; pick += 1) {
    const ids = drafted.filter((card): card is Player => !!card).map(card => card.id);
    const needed = getNeededPositions(formationId, drafted);
    let choice: Player | undefined;
    for (let attempt = 0; attempt < (needed.length > 0 ? 3 : 1); attempt++) {
      const options = optionsFor(needed, ids).filter(option => draftSlotIndex(formationId, drafted, option) !== -1);
      choice ??= options[0];
      const natural = options.find(option => samePrimaryPosition(option.position, roles[draftSlotIndex(formationId, drafted, option)]));
      if (natural) { choice = natural; break; }
    }
    if (!choice) break;
    const { draftDrawNation: _drawNation, draftDrawClub: _drawClub, ...card } = choice;
    drafted[draftSlotIndex(formationId, drafted, choice)] = lock(card);
  }
  return drafted;
}

/** Multiplicadores de frequência de lesões e cartões para `withMatchIntensity`. Sem regras, nada muda. */
export function matchIntensityFor(rules: RuleSet | null | undefined): { injuries: number; cards: number; extraTime: boolean } {
  return rules ? { injuries: INTENSITY_SCALE[rules.match.injuries], cards: INTENSITY_SCALE[rules.match.cards], extraTime: rules.match.extraTime } : { injuries: 1, cards: 1, extraTime: true };
}

const scaled = (value: number, pct: number): number => (value <= 0 || pct <= 0 ? 0 : Math.max(1, Math.round(value * pct / 100)));
/** Preço de um item da loja com o ajuste das regras. Sem regras (jogo oficial), o preço de sempre. */
export const shopPriceFor = (rules: Pick<RuleSet, 'economy'> | null | undefined, cost: number): number => (rules ? scaled(cost, rules.economy.shopPricePct) : cost);
/** Valor da venda de uma reserva com o ajuste das regras. */
export const sellPriceFor = (rules: Pick<RuleSet, 'economy'> | null | undefined, value: number): number => (rules ? scaled(value, rules.economy.sellPricePct) : value);

/** Áreas da competição que as regras deixam ligadas. O que está desligado some das telas, junto da aba que só existia para isso. */
export function hubAreas(rules: RuleSet | null | undefined, online = false): { projects: boolean; bets: boolean; shop: boolean; sell: boolean; market: boolean } {
  const economy = rules?.economy;
  const swap = online && (economy?.onlineMarket !== false || economy?.onlineTrades !== false);
  return {
    projects: rules?.club.projects !== false,
    bets: economy?.bets !== false,
    shop: !economy?.shopItems || economy.shopItems.length > 0,
    sell: economy?.sellPlayers !== false,
    market: economy?.sellPlayers !== false || swap,
  };
}

/** Roda `fn` com a frequência de lesões e cartões das regras. Sem regras (jogo oficial), só chama `fn`. */
export function withRulesIntensity<T>(rules: RuleSet | null | undefined, fn: () => T): T {
  return rules ? withMatchIntensity(matchIntensityFor(rules), fn) : fn();
}

/** Pontos de filosofia da competição: nada no jogo oficial (usa os valores do jogo), 0 e 0 com a filosofia desligada. */
export function philosophyRuleFor(rules: RuleSet | null | undefined): { match: number; win: number } | undefined {
  if (!rules) return undefined;
  return rules.build.philosophy ? { match: rules.build.philosophyMatchPoints, win: rules.build.philosophyWinPoints } : { match: 0, win: 0 };
}

/** O plano de jogo (trocas automáticas de tática na partida) vale? Sem regras (jogo oficial), sempre. */
export const matchPlanAllowed = (rules: Pick<RuleSet, 'match'> | null | undefined): boolean => !rules || rules.match.tacticalPlan !== false;

/** A filosofia de jogo vale? Sem regras (jogo oficial), sempre. */
export const philosophyAllowed = (rules: Pick<RuleSet, 'build'> | null | undefined): boolean => !rules || rules.build.philosophy;

export function botStrengthFor(rules: RuleSet): number {
  return DIFFICULTY_LEVELS.find(level => level.id === rules.bots.difficulty)?.botStrength ?? 0.75;
}

export function botTeamFor(rules: RuleSet, name: string): Team {
  const baseOverride = rules.bots.baseOverall !== undefined || rules.bots.chemPct !== undefined
    ? { baseOverall: rules.bots.baseOverall, chemPct: rules.bots.chemPct }
    : undefined;
  const team = generateBotTeam(name, botStrengthFor(rules), botPoolFor(rules), rules.build, baseOverride);
  team.clubProjects = createInitialClubProjects(clubStartFor(rules));
  if (rules.match.chemistry === false) team.chemistryDisabled = true;
  const chance = rules.bots.traitChancePct / 100;
  const variants = variantsFor(rules);
  // A curva oficial não leva marca: o time do bot fica idêntico ao do jogo normal.
  if (rules.bots.growth !== 'standard') team.botGrowth = rules.bots.growth;
  if (rules.bots.startPct !== undefined) team.botStartPct = rules.bots.startPct;
  if (rules.bots.endPct !== undefined) team.botEndPct = rules.bots.endPct;

  let players = team.players;
  let dirty = !!team.chemistryDisabled;

  const uniqueTarget = rules.bots.uniques ?? 0;
  if (uniqueTarget > 0) {
    const allowedUniques = rules.bots.fromPool
      ? ALL_UNIQUE_CARDS.filter(u =>
        (rules.pool.nations.length === 0 || rules.pool.nations.includes(u.nation))
        && (rules.pool.clubs.length === 0 || rules.pool.clubs.includes(canonicalClubName(u.club))))
      : ALL_UNIQUE_CARDS;
    const roles = getFormation(team.formationId)?.positions.map(pos => pos.role) ?? [];
    const slotOrder = Array.from({ length: Math.min(11, players.length) }, (_, i) => i);
    for (let i = slotOrder.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [slotOrder[i], slotOrder[j]] = [slotOrder[j], slotOrder[i]];
    }
    const nextPlayers = [...players];
    const usedIds = new Set(nextPlayers.map(p => p.id));
    const usedNames = new Set(nextPlayers.map(p => p.shortName));
    let placed = 0;
    for (const slot of slotOrder) {
      if (placed >= uniqueTarget) break;
      const role = roles[slot] ?? nextPlayers[slot].position;
      const cands = allowedUniques.filter(u => !usedIds.has(u.id) && !usedNames.has(u.shortName) && samePrimaryPosition(u.position, role));
      if (cands.length === 0) continue;
      const picked = cands[Math.floor(random() * cands.length)];
      usedNames.delete(nextPlayers[slot].shortName);
      nextPlayers[slot] = { ...picked, chemistryScore: 0, isOOP: false };
      usedIds.add(picked.id);
      usedNames.add(picked.shortName);
      placed++;
      dirty = true;
    }
    players = nextPlayers;
  }

  if (chance > 0 && botTraitsAllowed(variants).length > 0) {
    // Só no caminho personalizado: cada titular pode ganhar uma característica especial, sorteada à parte do sorteio dos bots.
    // Só saem as que um bot aproveita, de acordo com a posição, e o time não repete a mesma característica à toa.
    const given = new Map<string, number>();
    players = players.map((player, index) => {
      if (index >= 11 || random() >= chance) return player;
      const flag = pickBotTrait(player, variants, given, random);
      if (!flag) return player;
      given.set(flag, (given.get(flag) ?? 0) + 1);
      dirty = true;
      return { ...player, ...applyShopVariant(player, flag) };
    });
  }
  return dirty ? rebuildTeamChemistry({ ...team, players }) : team;
}

/**
 * O que a disciplina enxerga de uma partida. Sem lesões ou sem suspensões, os eventos correspondentes saem desta cópia,
 * então o resultado, a narração e o replay da partida continuam idênticos. Sem regras, devolve a lista como veio.
 */
export function disciplineResultsFor<T extends { events: Array<{ type: string }> }>(rules: RuleSet | null | undefined, results: T[]): T[] {
  if (!rules || (rules.match.injuries !== 'off' && rules.match.suspensions)) return results;
  const drop = new Set<string>([...(rules.match.injuries !== 'off' ? [] : ['injury']), ...(rules.match.suspensions ? [] : ['yellow', 'red'])]);
  return results.map(result => ({ ...result, events: result.events.filter(event => !drop.has(event.type)) }));
}

/** Níveis iniciais dos projetos. Sem regras, ou com os projetos desligados, todo projeto começa no 1. */
export function clubStartFor(rules: RuleSet | null | undefined): Record<string, number> | undefined {
  return rules && rules.club.projects ? rules.club.start : undefined;
}

/** Nível máximo de um projeto nesta competição. Sem regras, o do jogo (5). */
export function clubMaxFor(rules: RuleSet | null | undefined, projectId: string): number {
  return !rules ? 5 : rules.club.projects ? (rules.club.max[projectId] ?? 5) : 1;
}
