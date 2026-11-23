// Draft options, card variants and shop packs.

import { Player, PLAYERS, STORE_UNIQUE_CARDS, UNIQUE_CARDS, EVENT_UNIQUE_CARDS, ALL_UNIQUE_CARDS, FORMATIONS, getPositionGroup, effectiveSecondaries, DECIMO_HOMEM_CHEM_BONUS, type Rarity } from '../gameData';
import { PIPOQUEIRO_LEAGUE_BOOST, FORASTEIRO_STAT_BOOST, FRAGIL_STAT_BOOST, PIPOQUEIRO_KO_PENALTY, FORASTEIRO_CHEM_PENALTY_PER_PLAYER, FOMINHA_CHEM_PENALTY_PER_GOAL, GARCOM_ASSISTS_PER_BOOST, ARROGANTE_GOALS_PER_PENALTY, ARROGANTE_STAT_BOOST_PER_GOAL, TODOS_POR_UM_STAT_BOOST, TODOS_POR_UM_CHEM_BONUS, CAPITAO_NATO_BASE_MULTIPLIER, PRODIGIO_BOOST_PER_START, PACIENTE_FREE_STARTS, PACIENTE_STAT_BOOST_PER_START, PACIENTE_CHEM_PER_START, ENCOSTADO_BOOST_PER_BENCH_GAME, MINIMALISTA_BOOST_PER_EMPTY_SLOT } from '../traitBalance';
export { PIPOQUEIRO_LEAGUE_BOOST, FORASTEIRO_STAT_BOOST, FRAGIL_STAT_BOOST, PIPOQUEIRO_KO_PENALTY, FORASTEIRO_CHEM_PENALTY_PER_PLAYER, FOMINHA_CHEM_PENALTY_PER_GOAL, GARCOM_ASSISTS_PER_BOOST, ARROGANTE_GOALS_PER_PENALTY, ARROGANTE_STAT_BOOST_PER_GOAL, TODOS_POR_UM_STAT_BOOST, TODOS_POR_UM_CHEM_BONUS, CAPITAO_NATO_BASE_MULTIPLIER, PRODIGIO_BOOST_PER_START, PACIENTE_FREE_STARTS, PACIENTE_STAT_BOOST_PER_START, PACIENTE_CHEM_PER_START, ENCOSTADO_BOOST_PER_BENCH_GAME, MINIMALISTA_BOOST_PER_EMPTY_SLOT };
import { rollActivePlayerTraits } from '../traits';
import { RETIRED_VARIANTS } from '../shop';
import { random } from '../random';
import { samePrimaryPosition, samePositionForSlot, secondaryPositionMatches } from '../positions';
import { sameClub } from '../crests';
import { PADRINHO_AFILHADO_BOOST, RESILIENTE_DEFEAT_BOOST, IDOLO_STAT_BOOST, PADRINHO_GOALS_PER_BOOST, PADRINHO_BOOST_PER_MILESTONE, AGREGADOR_STAT_BOOST_PER_TRAIT, MIDIATICO_CREDITS_PER_GOAL } from '../traitBalance';
export { PADRINHO_AFILHADO_BOOST, RESILIENTE_DEFEAT_BOOST, IDOLO_STAT_BOOST, PADRINHO_GOALS_PER_BOOST, AGREGADOR_STAT_BOOST_PER_TRAIT, MIDIATICO_CREDITS_PER_GOAL } from '../traitBalance';

// ============================================================
// DRAFT ENGINE
// ============================================================

export const DRAFT_OPTIONS_COUNT = 6;

// Draft rarity is sampled once per offer slot (there are six slots). The player
// count inside each bucket does not dilute the configured tier chance; it only
// decides which card is selected within that tier. If a tier has no eligible
// cards left, the remaining tiers are naturally renormalized.
type DraftRarity = Exclude<Rarity, 'unique'>;
export const DRAFT_RARITY_CHANCES: Readonly<Record<DraftRarity, number>> = {
  bronze: 0.14,
  silver: 0.44,
  gold: 0.33,
  legendary: 0.08,
  immortal: 0.01,
};

// ── Draft card variants ──────────────────────────────────────
// A drafted card has DRAFT_VARIANT_CHANCE of coming with a special characteristic;
// when it does, the characteristic is drawn uniformly from every one that exists
// (VARIANT_FLAGS). The Recruitment Centre offers them more often. Cards are always
// cloned, so the static PLAYERS pool is never mutated.
export const DRAFT_VARIANT_CHANCE = 0.25;
export const RECRUITMENT_VARIANT_CHANCE = 0.40;
export const MARTIR_INITIAL_DISTRIBUTION = 6;
/** Legacy name retained for migrating cards that baked this amount into their stats. */
export const MARTIR_STAT_PENALTY = MARTIR_INITIAL_DISTRIBUTION;
/** Legacy fixed recipient amount retained for historical match snapshots. */
export const MARTIR_TARGET_BOOST = 5;
export const MARTIR_DISTRIBUTION_PER_WIN = 2;
export function martirDistributionLimit(wins: number | undefined): number {
  return MARTIR_INITIAL_DISTRIBUTION + Math.max(0, Math.floor(wins ?? 0)) * MARTIR_DISTRIBUTION_PER_WIN;
}
export const DECIMO_HOMEM_STAT_BOOST = 1; // 12º Homem: +1 em tudo para o XI quando está no banco
export { DECIMO_HOMEM_CHEM_BONUS }; // 12º Homem: +4 de química geral enquanto fica no banco
export const CORINGA_SECONDARY_STAT_BOOST = 1; // Coringa: +1 em tudo por titular em posição secundária
export const CORINGA_OOP_STAT_BOOST = 2; // Coringa: +2 em tudo por titular fora de posição
export const MAGNATA_STAT_PENALTY = 7;     // 🤑 LEGADO: −7 que cartas Magnata antigas trazem assado; não se aplica a cartas novas
export const FRAGIL_LEGACY_BAKED_BOOST = 7; // Valor já assado em cartas antigas antes da mudança
export function fragilStatBoost(recoveries: number | undefined): number {
  return Math.max(0, Math.floor(recoveries ?? 0)) * FRAGIL_STAT_BOOST;
}
// 🤑 Magnata: créditos-base da partida. +10% já na primeira partida como titular; +5% a mais por partida
// como titular nesta competição (+7% com o nó Herdeiro). Sem teto, não empilha: vale o maior entre os titulares.
export const MAGNATA_BASE_CREDIT_PERCENT = 10;
export const MAGNATA_CREDIT_PERCENT_PER_START = 5;
export const MAGNATA_HERDEIRO_CREDIT_PERCENT_PER_START = 7;
/** Percentual por partida do Magnata: 7 com o nó Herdeiro do técnico, senão 5. */
export function magnataPerStartPercent(masteryNodes?: ReadonlySet<string>): number {
  return masteryNodes?.has('p_magnata') ? MAGNATA_HERDEIRO_CREDIT_PERCENT_PER_START : MAGNATA_CREDIT_PERCENT_PER_START;
}
/** Bônus de créditos-base (%) do time: o maior entre os Magnatas titulares (0 se não houver). */
export function magnataBonusPercent(starters: (Player | undefined)[], perStart: number): number {
  let best = 0;
  for (const p of starters.slice(0, 11)) {
    if (!p?.magnata) continue;
    best = Math.max(best, MAGNATA_BASE_CREDIT_PERCENT + perStart * Math.max(0, p.magnataStarts ?? 0));
  }
  return best;
}
// 🍿 Pipoqueiro — o anti-Pilar: brilha na fase de liga, "pipoca" (some) no mata-mata. Aplicado em
// RUNTIME (depende de context.isKnockout), por isso NÃO é assado no stat base como o Em Alta/Lobo.
// 🛟 Noé — se titular, +2 em tudo ao Noé e +2 na química geral por jogador titular SEM característica (ele "põe
// todo mundo na arca"). Com 10 companheiros sem característica: +20/+20. Efeitos em
// computeCharacteristicBoosts (atributos) e calculateChemistry (química).
export const NOE_STAT_BOOST = 2;
export const NOE_CHEM_BONUS = 2;
// 🔀 Improvisador — +química geral por titular em posição secundária / fora de posição (não acumula).
export const IMPROVISADOR_SECONDARY_CHEM = 8;
export const IMPROVISADOR_OOP_CHEM = 12;
// 🚀 Desenfreado — +1 em tudo ao XI a cada N pontos de química geral acima de 100.
export const DESENFREADO_CHEM_THRESHOLD = 100;
export const DESENFREADO_CHEM_PER_BOOST = 4;
export function desenfreadoStatBoost(totalChemistry: number | undefined): number {
  return Math.floor(Math.max(0, (totalChemistry ?? 0) - DESENFREADO_CHEM_THRESHOLD) / DESENFREADO_CHEM_PER_BOOST);
}
// 🔧 Faz-Tudo — titularidades por posição para aprendê-la como secundária e depois dominá-la.
export const FAZ_TUDO_STARTS_TO_LEARN = 2;
// 🍽️ Fominha — +N em tudo nele por gol; −N na química geral por gol.
export const FOMINHA_STAT_BOOST_PER_GOAL = 1;
// 🗣️ Poliglota — +1 em tudo nele por nacionalidade distinta da sua no elenco (XI + reservas).
export const POLIGLOTA_STAT_BOOST_PER_NATION = 1;
// 🧳 Forasteiro — por titular de outro clube E outra nacionalidade: +4 em tudo e −2 de química.
// 🧩 Colecionador — +1 em todos os atributos por jogador que estiver na reserva.
export const COLECIONADOR_PER_RESERVE = 1;
// 💰 Estribado — +1 em todos os atributos a cada 100 créditos disponíveis.
export const ESTRIBADO_CREDITS_PER_BOOST = 100;
export const ESTRIBADO_STAT_BOOST = 1;
export function estribadoStatBoost(credits?: number): number {
  return Math.floor(Math.max(0, credits ?? 0) / ESTRIBADO_CREDITS_PER_BOOST) * ESTRIBADO_STAT_BOOST;
}
// Single boost value: "em alta" adds this to EVERY attribute. The overall rises by the
// same amount as a CONSEQUENCE — overall is the mean of the attributes, so +N across all
// eight is +N overall. That's why it's described to the player simply as "+N em cada atributo".
export const INFORM_STAT_BOOST = 4;
export const LOBO_STAT_BOOST = 7;     // Lobo Solitário: a BIGGER personal boost than Em Alta…
export const LOBO_CHEM_PENALTY = 12; // …paid for with this much TEAM chemistry per lone wolf.
export const PILAR_CHEM_BONUS = 12;  // Pilar: lifts the team's total chemistry by this much.
/** 🌟 Prodígio: +3 em tudo por partida como titular. */
export const GOLEADOR_GOALS_PER_BOOST = 3;
/** 🗣️ Capitão Nato: multiplicador do bônus de capitão sem vitórias. Cada vitória dele como capitão soma +1. */
export function capitaoNatoMultiplier(wins: number | undefined): number {
  return CAPITAO_NATO_BASE_MULTIPLIER + Math.max(0, Math.floor(wins ?? 0));
}
const ARROGANTE_TEAM_PENALTY = 1;
/** 🤝 Todos por um: química geral que o XI inteiro com a característica soma. */
export const MERCENARIO_STAT_BOOST_PER_MISSION = 2;
/** Kept for existing engine consumers; the amount is awarded per two-goal milestone. */
export const PADRINHO_BOOST_PER_GOAL = PADRINHO_BOOST_PER_MILESTONE;
export const LAPIDADOR_RESERVE_BOOST = 1;
/** 🎲 Apostador: +N em tudo, permanente, por aposta vencida com ele no elenco. */
export const APOSTADOR_STAT_BOOST_PER_WIN = 2;
/** 🌱 Humilde: +N em tudo a todos os titulares, por titular Bronze (vários Humildes não acumulam). */
export const HUMILDE_BRONZE_BOOST = 2;
/** 🌱 Humilde: o mesmo por titular Prata. */
export const HUMILDE_SILVER_BOOST = 1;

/** Picks one non-stacking Ídolo source for a recipient, preferring the greatest same-club XI. */
export function idoloSourceForTarget(
  players: readonly (Player | undefined)[],
  targetId: string,
): { player: Player; sameClubTeammates: number } | undefined {
  const xi = players.slice(0, 11).filter((player): player is Player => !!player);
  let best: { player: Player; sameClubTeammates: number } | undefined;
  for (const player of xi) {
    if (!player.idolo) continue;
    const sameClubTeammates = xi.filter(teammate => teammate.id !== player.id && sameClub(teammate.club, player.club)).length;
    if (sameClubTeammates > (best?.sameClubTeammates ?? 0)) best = { player, sameClubTeammates };
  }
  return best;
}

/** Returns Apostador's permanent all-attribute bonus from winning bets. */
export function apostadorStatBoost(wins: number | undefined): number {
  return Math.max(0, Math.floor(wins ?? 0)) * APOSTADOR_STAT_BOOST_PER_WIN;
}

/** 🍿 Pipoqueiro: net all-attribute bonus from starts so far (+ per league start, − per knockout start). Can go negative. */
export function pipoqueiroStatBoost(player: { pipoqueiroLeagueStarts?: number; pipoqueiroKoStarts?: number }): number {
  return Math.max(0, Math.floor(player.pipoqueiroLeagueStarts ?? 0)) * PIPOQUEIRO_LEAGUE_BOOST
    - Math.max(0, Math.floor(player.pipoqueiroKoStarts ?? 0)) * PIPOQUEIRO_KO_PENALTY;
}

/** Returns the permanent all-attribute bonus earned by Prodígio so far. */
export function prodigioStatBoost(starts: number | undefined): number {
  return Math.max(0, Math.floor(starts ?? 0)) * PRODIGIO_BOOST_PER_START;
}

/** 🧘 Paciente: starts beyond the free ones, each worth +6 in everything (and +8 team chemistry while in the XI). `freeStarts` drops with the Filosofia principle. */
export function pacienteEarnedStarts(starts: number | undefined, freeStarts = PACIENTE_FREE_STARTS): number {
  return Math.max(0, Math.floor(starts ?? 0) - freeStarts);
}
export function pacienteStatBoost(starts: number | undefined, freeStarts = PACIENTE_FREE_STARTS): number {
  return pacienteEarnedStarts(starts, freeStarts) * PACIENTE_STAT_BOOST_PER_START;
}
export function pacienteChemBonus(starts: number | undefined, freeStarts = PACIENTE_FREE_STARTS): number {
  return pacienteEarnedStarts(starts, freeStarts) * PACIENTE_CHEM_PER_START;
}

/** 🦺 Encostado: permanent bonus earned by the matches spent on the bench. */
export function encostadoStatBoost(benchGames: number | undefined, perGame = ENCOSTADO_BOOST_PER_BENCH_GAME): number {
  return Math.max(0, Math.floor(benchGames ?? 0)) * perGame;
}

/** 🪑 Minimalista: empty bench slots (the bench holds up to MAX_RESERVE_PLAYERS) times the per-slot bonus. */
export function minimalistaStatBoost(reserveCount: number, maxReserves: number, perSlot = MINIMALISTA_BOOST_PER_EMPTY_SLOT): number {
  return Math.max(0, maxReserves - Math.max(0, reserveCount)) * perSlot;
}

/** Returns the permanent all-attribute bonus earned by Goleador so far. */
export function goleadorStatBoost(goals: number | undefined): number {
  return Math.floor(Math.max(0, goals ?? 0) / GOLEADOR_GOALS_PER_BOOST);
}

/** Returns the permanent all-attribute bonus earned by Garçom so far. */
export function garcomStatBoost(assists: number | undefined): number {
  return Math.floor(Math.max(0, assists ?? 0) / GARCOM_ASSISTS_PER_BOOST);
}

/** Returns Arrogante's personal all-attribute boost: +2 for every goal. */
export function arroganteStatBoost(goals: number | undefined): number {
  return Math.max(0, goals ?? 0) * ARROGANTE_STAT_BOOST_PER_GOAL;
}

/** Returns the all-attribute penalty Arrogante applies to every other starter. */
export function arroganteTeamPenalty(goals: number | undefined, goalsPerPenalty: number = ARROGANTE_GOALS_PER_PENALTY): number {
  return Math.floor(Math.max(0, goals ?? 0) / goalsPerPenalty) * ARROGANTE_TEAM_PENALTY;
}

/** Returns Padrinho's own permanent bonus: +1 per two eligible goals by the godchild. */
export function padrinhoStatBoost(goals: number | undefined): number {
  return Math.floor(Math.max(0, Math.floor(goals ?? 0)) / PADRINHO_GOALS_PER_BOOST) * PADRINHO_BOOST_PER_MILESTONE;
}

/** Returns Conquistador's all-attribute bonus from completed missions. */
export function mercenarioStatBoost(completedMissions: number | undefined): number {
  return Math.max(0, Math.floor(completedMissions ?? 0)) * MERCENARIO_STAT_BOOST_PER_MISSION;
}

// Aplica o +N/−N das características assadas no BASE (Em Alta/Lobo/Magnata e Mártir legado). SEM teto de 99:
// o base pode passar de 99 (o efetivo já era livre). Mantém só o PISO de 1 (nenhum stat vira 0/negativo).
function clampStat(v: number): number {
  return Math.max(1, v);
}

function applyDraftVariant(p: Player, chance: number, variants: readonly VariantFlag[] = DRAFT_VARIANT_POOL): Player {
  if (random() >= chance || variants.length === 0) return { ...p, traits: rollActivePlayerTraits(p.position, p.rarity) };
  const variant = variants[Math.floor(random() * variants.length)];
  return { ...applyShopVariant(p, variant), traits: rollActivePlayerTraits(p.position, p.rarity) };
}

// A variant never pushes a card below the offer's overall floor (a recruitment
// offer promises that minimum): such a card is offered without the variant.
function withDraftVariants(list: Player[], overallFloor = 0, chance = DRAFT_VARIANT_CHANCE, variants: readonly VariantFlag[] = DRAFT_VARIANT_POOL): Player[] {
  return list.map(player => {
    const variant = applyDraftVariant(player, chance, variants);
    return variant.overall >= overallFloor ? variant : player;
  });
}

function shuffleWithRarityWeight(pool: Player[]): Player[] {
  const weighted: Player[] = [];
  for (const p of pool) {
    // Rarer cards appear less often (lower weight = lower chance)
    const weight = p.rarity === 'immortal' ? 1 : p.rarity === 'legendary' ? 2 : p.rarity === 'gold' ? 4 : p.rarity === 'silver' ? 6 : 8;
    for (let i = 0; i < weight; i++) weighted.push(p);
  }
  const shuffled = weighted.sort(() => random() - 0.5);
  const seen = new Set<string>();
  const unique: Player[] = [];
  for (const p of shuffled) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      unique.push(p);
    }
  }
  return unique;
}

export function canPlayDraftPosition(player: Player, position: string): boolean {
  return samePrimaryPosition(player.position, position)
    || !!player.masteredPositions?.some(mastered => samePositionForSlot(mastered, position))
    || secondaryPositionMatches(effectiveSecondaries(player), position);
}

// A draft slot can be `null` after a RoomState crosses the Socket.IO/JSON
// boundary (undefined array entries are serialized as null). Treat both as
// empty everywhere so solo and online drafts see the same formation needs.
function isEmptyDraftSlot(player: Player | null | undefined): boolean {
  return player == null;
}

// Shared placement rule for solo and online drafts. A card may fill its primary
// position first, then an effective secondary position. If the XI is complete,
// any remaining card goes to the first reserve slot. An incompatible card is
// never allowed to occupy an arbitrary starter slot such as the goalkeeper.
export function draftSlotIndex(
  formationId: string,
  drafted: (Player | null | undefined)[],
  player: Player,
): number {
  const formation = FORMATIONS.find(f => f.id === formationId);
  const roles = formation?.positions.map(p => p.role) ?? [];
  const exactPrimaryIndex = roles.findIndex((role, index) =>
    role === player.position && isEmptyDraftSlot(drafted[index])
  );
  if (exactPrimaryIndex !== -1) return exactPrimaryIndex;

  const equivalentPrimaryIndex = roles.findIndex((role, index) =>
    samePrimaryPosition(role, player.position) && isEmptyDraftSlot(drafted[index])
  );
  if (equivalentPrimaryIndex !== -1) return equivalentPrimaryIndex;

  for (const mastered of player.masteredPositions ?? []) {
    const masteredIndex = roles.findIndex((role, index) => samePositionForSlot(mastered, role) && isEmptyDraftSlot(drafted[index]));
    if (masteredIndex !== -1) return masteredIndex;
  }

  for (const secondary of effectiveSecondaries(player)) {
    const secondaryIndex = roles.findIndex((role, index) => samePositionForSlot(secondary, role) && isEmptyDraftSlot(drafted[index]));
    if (secondaryIndex !== -1) return secondaryIndex;
  }

  const startersComplete = drafted.slice(0, 11).every(slot => !isEmptyDraftSlot(slot));
  if (!startersComplete) return -1;
  return drafted.findIndex((slot, index) => index >= 11 && isEmptyDraftSlot(slot));
}

// Position demand keeps rarity weighting inside the set of roles that are still
// open in the formation. Once a role is filled, it cannot reappear until the
// starter XI is complete (unless the player can fill another open role).
function draftPositionNeedWeight(player: Player, neededPositions: string[]): number {
  if (neededPositions.length === 0) return 1;

  const exactMatches = neededPositions.filter(pos => canPlayDraftPosition(player, pos)).length;
  const playerGroup = getPositionGroup(player.position as any);
  const groupNeeds = neededPositions.filter(pos => getPositionGroup(pos as any) === playerGroup).length;

  if (exactMatches > 0) return 4 + Math.min(exactMatches, 4) * 0.75 + Math.min(groupNeeds, 5) * 0.15;
  if (groupNeeds > 0) return 1.5 + Math.min(groupNeeds, 5) * 0.1;
  return 0.4;
}

function shuffleWithDraftNeed(pool: Player[], neededPositions: string[], limit = Number.POSITIVE_INFINITY): Player[] {
  const remaining = [...pool];
  const shuffled: Player[] = [];

  while (remaining.length > 0 && shuffled.length < limit) {
    // Preserve the configured chance for each rarity bucket, then use the
    // positional need only to choose a card inside that bucket.
    const rarityNeedTotals = new Map<DraftRarity, number>();
    for (const player of remaining) {
      const rarity = player.rarity as DraftRarity;
      const needWeight = draftPositionNeedWeight(player, neededPositions);
      rarityNeedTotals.set(rarity, (rarityNeedTotals.get(rarity) ?? 0) + needWeight);
    }
    const weighted = remaining.map(player => {
      const rarity = player.rarity as DraftRarity;
      const needWeight = draftPositionNeedWeight(player, neededPositions);
      const rarityNeedTotal = rarityNeedTotals.get(rarity) ?? needWeight;
      const rarityChance = DRAFT_RARITY_CHANCES[rarity] ?? 0;
      return { player, weight: rarityChance * needWeight / rarityNeedTotal };
    });
    const total = weighted.reduce((sum, item) => sum + item.weight, 0);
    let roll = random() * total;
    let chosenIndex = weighted.length - 1;
    for (let i = 0; i < weighted.length; i++) {
      roll -= weighted[i].weight;
      if (roll <= 0) {
        chosenIndex = i;
        break;
      }
    }
    shuffled.push(weighted[chosenIndex].player);
    remaining.splice(chosenIndex, 1);
  }

  return shuffled;
}

export function generateDraftOptions(
  neededPositions: string[],
  alreadyDrafted: string[],
  optionCount = DRAFT_OPTIONS_COUNT,
  minimumOverall = 0,
  variantChance = DRAFT_VARIANT_CHANCE,
  /** Cartas que podem aparecer. O padrão é o catálogo inteiro (Modo Personalizado restringe). */
  pool: readonly Player[] = PLAYERS,
  /** Características que podem sair (Modo Personalizado). O padrão é a lista do jogo. */
  variants: readonly VariantFlag[] = DRAFT_VARIANT_POOL,
): Player[] {
  const requestedCount = Math.max(1, Math.floor(optionCount));
  const overallFloor = Math.max(0, Math.floor(minimumOverall));
  const fullAvailable = pool.filter(p =>
    !alreadyDrafted.includes(p.id) && p.overall >= overallFloor,
  );

  if (neededPositions.length === 0) {
    return withDraftVariants(shuffleWithDraftNeed(fullAvailable, [], requestedCount), overallFloor, variantChance, variants);
  }

  // Hard-gate the starter draft to the remaining formation roles. This keeps
  // the draft varied by rarity, while preventing a second goalkeeper (or any
  // already-completed role) from appearing before the XI is complete.
  const available = fullAvailable.filter(p =>
    neededPositions.some(pos => canPlayDraftPosition(p, pos))
  );

  // ── STARTERS: guarantee at least 1 matches the next needed pos ──
  const primaryPos = neededPositions[0];
  const posGroup = primaryPos ? getPositionGroup(primaryPos as any) : null;

  // Pick 1 guaranteed card that fits the exact position (or group)
  const exactMatch = available.filter(p =>
    canPlayDraftPosition(p, primaryPos)
  );
  const groupMatch = posGroup
    ? available.filter(p => getPositionGroup(p.position as any) === posGroup && !exactMatch.includes(p))
    : [];

  // Shuffle each bucket
  const shuffledExact = shuffleWithDraftNeed(exactMatch, neededPositions, 1);
  const shuffledGroup = shuffleWithDraftNeed(groupMatch, neededPositions, 1);
  const shuffledAll   = shuffleWithDraftNeed(available, neededPositions, requestedCount);

  // Guaranteed slot: prefer exact match, fall back to group, then any
  const guaranteed = shuffledExact[0] ?? shuffledGroup[0] ?? shuffledAll[0];
  const usedIds = new Set<string>(guaranteed ? [guaranteed.id] : []);

  // Fill remaining slots using rarity plus the needs of all remaining roles.
  const rest = shuffledAll
    .filter(p => !usedIds.has(p.id))
    .slice(0, requestedCount - 1);

  const result = guaranteed ? [guaranteed, ...rest] : rest.slice(0, requestedCount);
  // Shuffle the final list so the guaranteed pick isn't always first
  return withDraftVariants(result.sort(() => random() - 0.5), overallFloor, variantChance, variants);
}

// ── Shop packs ──────────────────────────────────────────────────────────────
// Rarity-themed regular packs: the pool is exact, never a loose overall
// threshold. This keeps a Bronze pack from unexpectedly containing a Silver
// card and makes the package identity legible in the UI.
export const PLAYER_PACK_OFFER_SIZE = 4;

export function generatePlayerPackOptions(
  rarity: Exclude<Rarity, 'unique'>,
  ownedIds: string[],
  size = 3,
  /** Modo Personalizado: cartas permitidas. Se o pool não tem cartas suficientes dessa raridade, vale o catálogo. */
  allowed?: readonly Player[],
): Player[] {
  const fits = (player: Player) => player.rarity === rarity && !ownedIds.includes(player.id);
  const restricted = allowed?.filter(fits) ?? [];
  const pool = restricted.length >= Math.max(1, size) ? restricted : PLAYERS.filter(fits);
  return shuffleWithRarityWeight(pool).slice(0, Math.max(0, size)).map(player => ({ ...player }));
}

/** Creates the four cards shown in a regular rarity pack for one round. */
export function generatePlayerPackOffer(
  rarity: Exclude<Rarity, 'unique'>,
  ownedIds: string[],
  excludedIds: string[] = [],
  size = PLAYER_PACK_OFFER_SIZE,
  allowed?: readonly Player[],
): string[] {
  const excluded = Array.from(new Set([...ownedIds, ...excludedIds]));
  return generatePlayerPackOptions(rarity, excluded, size, allowed).map(player => player.id);
}

/** Draws one unowned card from the persisted offer; the client never chooses the result. */
export function drawPlayerPackCard(
  offerIds: string[],
  rarity: Exclude<Rarity, 'unique'>,
  ownedIds: string[],
): Player | null {
  const owned = new Set(ownedIds);
  const pool = Array.from(new Set(offerIds))
    .map(id => PLAYERS.find(player => player.id === id))
    .filter((player): player is Player => !!player && player.rarity === rarity && !owned.has(player.id));
  if (pool.length === 0) return null;
  return { ...pool[Math.floor(random() * pool.length)] };
}

// "Caça-Talentos": até 4 jogadores que têm a posição escolhida como PRINCIPAL,
// que o time ainda não possui e com overall mínimo de 84. Não usar secundárias
// aqui é intencional: o pacote serve para reforçar exatamente a vaga procurada.
export const SCOUT_MIN_OVERALL = 84;
export function generateScoutOptions(position: string, ownedIds: string[], allowed?: readonly Player[]): Player[] {
  // Formation slots can still use legacy LM/RM identifiers, while player cards
  // are normalized to LW/RW. Treat both spellings as the same primary position.
  const requestedPosition = position;
  const owned = new Set(ownedIds);
  const fits = (p: Player) => !owned.has(p.id)
    && samePrimaryPosition(p.position, requestedPosition)
    && p.overall >= SCOUT_MIN_OVERALL;
  const restricted = allowed?.filter(fits) ?? [];
  const pool = restricted.length >= 4 ? restricted : PLAYERS.filter(fits);
  return shuffleWithRarityWeight(pool).slice(0, 4).map(p => ({ ...p }));
}

// "Pacote Único": oferta rotativa de quatro cartas especiais.
// A oferta é criada uma vez por rodada e fica estável até a próxima rodada.
// O sorteio continua sendo feito pelo motor/servidor, nunca por uma escolha do cliente.
const UNIQUE_PACK_OFFER_SIZE = 4;

export function buildUniquePackRoundKey(
  phase: 'league' | 'knockout',
  leagueRound: number,
  knockoutRound?: string | null,
  knockoutLeg?: number | null,
): string {
  if (phase === 'league') return `league:${leagueRound}`;
  return `knockout:${knockoutRound ?? 'unknown'}:${knockoutLeg ?? 1}`;
}

/**
 * Creates the cards shown in the Unique Pack shop for one round.
 * `excludedIds` is used for a card already paid for but still waiting for its
 * reveal, so a reconnect/new round cannot expose the same pending purchase twice.
 * `accountUniqueIds` are the Únicas this account owns (its album, events and store): only those can be offered,
 * so an Única is earned, never handed to everyone (2026-11-14).
 */
export function generateUniquePackOffer(
  ownedIds: string[],
  excludedIds: string[] = [],
  size = UNIQUE_PACK_OFFER_SIZE,
  accountUniqueIds: readonly string[] = [],
): string[] {
  const excluded = new Set([...ownedIds, ...excludedIds]);
  const pool = ALL_UNIQUE_CARDS.filter(card => accountUniqueIds.includes(card.id) && !excluded.has(card.id)).map(card => card.id);

  // Fisher-Yates keeps each available card equally likely and avoids the
  // duplicated entries used by rarity-weighted draft shuffles.
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
  }
  return pool.slice(0, Math.max(0, size));
}

/** Draws one card from the persisted round offer, ignoring cards already owned. */
export function drawUniquePackCard(offerIds: string[], ownedIds: string[]): Player | null {
  const owned = new Set(ownedIds);
  const pool = Array.from(new Set(offerIds))
    .map(id => ALL_UNIQUE_CARDS.find(card => card.id === id))
    .filter((card): card is Player => !!card && !owned.has(card.id));
  if (pool.length === 0) return null;
  return { ...pool[Math.floor(random() * pool.length)] };
}

// "Turbinar Carta": apply a chosen special variant to an owned player. Mirrors applyDraftVariant
// but is deterministic (the player picks which) and preserves the card's existing traits.
export function applyShopVariant(
  player: Player,
  variant: VariantFlag,
  competitionStats: { goals?: number; assists?: number; missionsCompleted?: number } = {},
): Player {
  if (variant === 'martir') {
    return {
      ...player,
      martir: true,
      martirProgressive: true,
      martirWins: 0,
      martirMatchIds: [],
      martirTargets: [],
      martirDistribution: {},
    };
  }
  if (variant === 'fragil') {
    const fragile = { ...player, fragil: true, fragilProgressive: true, fragilRecoveries: 0 };
    delete fragile.fragilRecovered;
    return fragile;
  }
  // 🤑 Magnata não mexe nos atributos: o efeito é o bônus de créditos por partida como titular.
  if (variant === 'magnata') return { ...player, magnata: true, magnataV2: true, magnataStarts: 0 };
  if (variant === 'inForm' || variant === 'lobo') {
    // InForm/Lobo add to every attribute.
    const b = variant === 'inForm' ? INFORM_STAT_BOOST : LOBO_STAT_BOOST;
    return {
      ...player, [variant]: true, baseOverall: player.baseOverall ?? player.overall,
      overall: clampStat(player.overall + b), pace: clampStat(player.pace + b), shooting: clampStat(player.shooting + b),
      passing: clampStat(player.passing + b), dribbling: clampStat(player.dribbling + b), defending: clampStat(player.defending + b),
      physical: clampStat(player.physical + b), vision: clampStat(player.vision + b), composure: clampStat(player.composure + b),
    };
  }
  if (variant === 'prodigio') return { ...player, prodigio: true, prodigioStarts: 0 };
  if (variant === 'paciente') return { ...player, paciente: true, pacienteStarts: 0 };
  if (variant === 'encostado') return { ...player, encostado: true, encostadoBenchGames: 0, encostadoMatchIds: [] };
  if (variant === 'pipoqueiro') return { ...player, pipoqueiro: true, pipoqueiroLeagueStarts: 0, pipoqueiroKoStarts: 0 };
  if (variant === 'resiliente') return { ...player, resiliente: true, resilienteDefeats: player.resilienteDefeats ?? 0 };
  if (variant === 'goleador') return { ...player, goleador: true, goleadorGoals: Math.max(0, competitionStats.goals ?? 0), goleadorMatchIds: [] };
  if (variant === 'garcom') return { ...player, garcom: true, garcomAssists: Math.max(0, competitionStats.assists ?? 0), garcomMatchIds: [] };
  if (variant === 'arrogante') return { ...player, arrogante: true, arroganteGoals: Math.max(0, competitionStats.goals ?? 0), arroganteMatchIds: [] };
  if (variant === 'mercenario') return { ...player, mercenario: true, mercenarioMissions: Math.max(0, Math.floor(competitionStats.missionsCompleted ?? 0)) };
  if (variant === 'padrinho') return { ...player, padrinho: true, padrinhoGoals: 0, padrinhoMatchIds: [] };
  if (variant === 'lapidador') return { ...player, lapidador: true, lapidadorMatchIds: [] };
  if (variant === 'apostador') return { ...player, apostador: true, apostadorWins: 0 };
  if (variant === 'mentor') return { ...player, mentor: true, mentorMatchIds: [] };
  if (variant === 'capitaoNato') return { ...player, capitaoNato: true, capitaoNatoWins: 0, capitaoNatoMatchIds: [] };
  if (variant === 'fazTudo') return { ...player, fazTudo: true, fazTudoStarts: {}, fazTudoMastery: {}, fazTudoMatchIds: [], learnedPositions: [], masteredPositions: [] };
  if (variant === 'fominha') return { ...player, fominha: true, fominhaGoals: 0, fominhaMatchIds: [] };
  return { ...player, [variant]: true };
}

// Does this card carry ANY special characteristic? (used to gate Turbinar — one per card — and
// to gate the "remover característica" purchase). Keeps every variant flag in ONE place.
export const VARIANT_FLAGS = ['inForm', 'lobo', 'coringa', 'nomade', 'pilar', 'martir', 'idolo', 'decimoHomem', 'pipoqueiro', 'noe', 'forasteiro', 'colecionador', 'estribado', 'todosPorUm', 'capitaoNato', 'magnata', 'fragil', 'prodigio', 'resiliente', 'goleador', 'garcom', 'arrogante', 'mercenario', 'padrinho', 'lapidador', 'apostador', 'agregador', 'humilde', 'pechincheiro', 'midiatico', 'mentor', 'improvisador', 'desenfreado', 'fazTudo', 'fominha', 'poliglota', 'paciente', 'encostado', 'minimalista', 'sintonia', 'linhagem'] as const;
export type VariantFlag = typeof VARIANT_FLAGS[number];
// Características aposentadas: continuam reconhecidas nas cartas, no histórico e nos recordes,
// mas não aparecem mais no draft, no Turbinar nem no quadro de missões.
export const RETIRED_VARIANT_FLAGS: ReadonlySet<VariantFlag> = new Set<VariantFlag>(RETIRED_VARIANTS);
export const DRAFT_VARIANT_POOL: readonly VariantFlag[] = VARIANT_FLAGS.filter(flag => !RETIRED_VARIANT_FLAGS.has(flag));
export function hasVariant(p: Player): boolean {
  return VARIANT_FLAGS.some(f => (p as unknown as Record<string, unknown>)[f]);
}
export function variantCount(p: Player): number {
  return VARIANT_FLAGS.filter(f => (p as unknown as Record<string, unknown>)[f]).length;
}
// ⭐ Cartas Únicas podem ter DUAS características (o diferencial delas); as demais, só uma.
function maxVariantsFor(p: Player): number {
  return p.rarity === 'unique' ? 2 : 1;
}
export function canAddVariant(p: Player): boolean {
  return variantCount(p) < maxVariantsFor(p);
}

// Loja "Remover Característica": strips whatever special variant a card has, so the player can then
// apply a different one. Reverts the baked stat boost of the stat-changing variants (Em Alta/Lobo add,
// Mártir subtracts) via the stored baseOverall, then clears every variant flag.
export function stripVariant<T extends Player>(player: T): T {
  const p: T = { ...player };
  if (p.baseOverall !== undefined && (p.inForm || p.lobo || (p.martir && !p.martirProgressive) || p.magnata || p.fragil)) {
    const delta = p.overall - p.baseOverall; // +N for Em Alta/Lobo/Frágil, −N for Mártir/Magnata
    p.pace = clampStat(p.pace - delta);
    p.shooting = clampStat(p.shooting - delta);
    p.passing = clampStat(p.passing - delta);
    p.dribbling = clampStat(p.dribbling - delta);
    p.defending = clampStat(p.defending - delta);
    p.physical = clampStat(p.physical - delta);
    p.vision = clampStat(p.vision - delta);
    p.composure = clampStat(p.composure - delta);
    p.overall = p.baseOverall;
  }
  delete p.baseOverall;
  delete p.inForm; delete p.lobo; delete p.coringa; delete p.nomade; delete p.pilar;
  delete p.martir; delete p.martirProgressive; delete p.martirWins; delete p.martirMatchIds; delete p.martirTargets; delete p.martirDistribution; delete p.idolo; delete p.decimoHomem; delete p.pipoqueiro;
  delete p.noe; delete p.forasteiro; delete p.colecionador; delete p.estribado; delete p.todosPorUm; delete p.capitaoNato; delete p.capitaoNatoWins; delete p.capitaoNatoMatchIds; delete p.magnata; delete p.fragil; delete p.fragilProgressive; delete p.fragilRecoveries; delete p.fragilRecovered; delete p.prodigio; delete p.prodigioStarts;
  delete p.pipoqueiroLeagueStarts; delete p.pipoqueiroKoStarts;
  delete p.resiliente; delete p.resilienteDefeats; delete p.goleador; delete p.goleadorGoals; delete p.goleadorMatchIds;
  delete p.garcom; delete p.garcomAssists; delete p.garcomMatchIds; delete p.arrogante; delete p.arroganteGoals; delete p.arroganteMatchIds;
  delete p.mercenario; delete p.mercenarioMissions;
  delete p.padrinho; delete p.padrinhoTarget; delete p.padrinhoGoals; delete p.padrinhoMatchIds;
  delete p.lapidador; delete p.lapidadorMatchIds;
  delete p.apostador; delete p.apostadorWins; delete p.agregador; delete p.humilde; delete p.pechincheiro; delete p.midiatico;
  delete p.mentor; delete p.mentorMatchIds; delete p.improvisador; delete p.desenfreado;
  delete p.fazTudo; delete p.fazTudoStarts; delete p.fazTudoMastery; delete p.fazTudoMatchIds; delete p.learnedPositions; delete p.masteredPositions;
  delete p.fominha; delete p.fominhaGoals; delete p.fominhaMatchIds; delete p.poliglota;
  delete p.paciente; delete p.pacienteStarts; delete p.encostado; delete p.encostadoBenchGames; delete p.encostadoMatchIds; delete p.minimalista; delete p.sintonia; delete p.linhagem;
  return p;
}

// Loja "Remover Característica" quando a carta tem DUAS (só Únicas): remove APENAS a escolhida,
// preservando a outra. Reverte o efeito de stat da variante baked que sai (Em Alta/Lobo/Frágil legado
// somaram, Mártir/Magnata subtraíram) e só descarta o baseOverall se não sobrar outra variante baked.
const BAKED_DELTA: Partial<Record<VariantFlag, number>> = {
  inForm: INFORM_STAT_BOOST, lobo: LOBO_STAT_BOOST, martir: -MARTIR_STAT_PENALTY, fragil: FRAGIL_LEGACY_BAKED_BOOST,
  magnata: -MAGNATA_STAT_PENALTY,
};
export function stripSpecificVariant<T extends Player>(player: T, variant: VariantFlag): T {
  const p: T = { ...player };
  const d = (variant === 'martir' && p.martirProgressive) || (variant === 'fragil' && p.fragilProgressive) || (variant === 'magnata' && p.magnataV2)
    ? 0
    : (BAKED_DELTA[variant] ?? 0);
  if (d !== 0 && p.baseOverall !== undefined) {
    p.pace = clampStat(p.pace - d); p.shooting = clampStat(p.shooting - d);
    p.passing = clampStat(p.passing - d); p.dribbling = clampStat(p.dribbling - d);
    p.defending = clampStat(p.defending - d); p.physical = clampStat(p.physical - d);
    p.vision = clampStat(p.vision - d); p.composure = clampStat(p.composure - d);
    p.overall = clampStat(p.overall - d);
    // baseOverall só faz sentido enquanto AINDA houver alguma variante baked ativa.
    // A variante sendo removida ainda está em `p` aqui: ela não conta como "outra".
    const has = (flag: VariantFlag) => flag !== variant && !!p[flag as keyof T];
    const otherBaked = has('inForm') || has('lobo') || (has('martir') && !p.martirProgressive) || (has('fragil') && !p.fragilProgressive) || has('magnata');
    if (!otherBaked) delete p.baseOverall;
  }
  delete (p as unknown as Record<string, unknown>)[variant];
  if (variant === 'fragil') { delete p.fragilProgressive; delete p.fragilRecoveries; delete p.fragilRecovered; }
  if (variant === 'martir') {
    delete p.martirProgressive; delete p.martirWins; delete p.martirMatchIds; delete p.martirTargets; delete p.martirDistribution;
    if (p.baseOverall !== undefined && d === 0) {
      const otherBaked = !!(p.inForm || p.lobo || (p.fragil && !p.fragilProgressive) || p.magnata);
      if (!otherBaked) delete p.baseOverall;
    }
  }
  if (variant === 'prodigio') delete p.prodigioStarts;
  if (variant === 'magnata') { delete p.magnataStarts; delete p.magnataV2; }
  if (variant === 'pipoqueiro') { delete p.pipoqueiroLeagueStarts; delete p.pipoqueiroKoStarts; }
  if (variant === 'resiliente') delete p.resilienteDefeats;
  if (variant === 'goleador') { delete p.goleadorGoals; delete p.goleadorMatchIds; }
  if (variant === 'garcom') { delete p.garcomAssists; delete p.garcomMatchIds; }
  if (variant === 'arrogante') { delete p.arroganteGoals; delete p.arroganteMatchIds; }
  if (variant === 'mercenario') delete p.mercenarioMissions;
  if (variant === 'padrinho') { delete p.padrinhoTarget; delete p.padrinhoGoals; delete p.padrinhoMatchIds; }
  if (variant === 'lapidador') delete p.lapidadorMatchIds;
  if (variant === 'apostador') delete p.apostadorWins;
  if (variant === 'mentor') delete p.mentorMatchIds;
  if (variant === 'capitaoNato') { delete p.capitaoNatoWins; delete p.capitaoNatoMatchIds; }
  if (variant === 'fazTudo') { delete p.fazTudoStarts; delete p.fazTudoMastery; delete p.fazTudoMatchIds; delete p.learnedPositions; delete p.masteredPositions; }
  if (variant === 'fominha') { delete p.fominhaGoals; delete p.fominhaMatchIds; }
  if (variant === 'paciente') delete p.pacienteStarts;
  if (variant === 'encostado') { delete p.encostadoBenchGames; delete p.encostadoMatchIds; }
  return p;
}

export function getNeededPositions(
  formationId: string,
  drafted: (Player | null | undefined)[],
): string[] {
  const formation = FORMATIONS.find(f => f.id === formationId);
  if (!formation) return [];

  const missing: string[] = [];
  for (let i = 0; i < 11; i++) {
    if (drafted[i] == null) {
      missing.push(formation.positions[i].role);
    }
  }
  return missing;
}
