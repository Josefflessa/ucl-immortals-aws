import { SINTONIA_BOOST_PER_STARTER, LINHAGEM_BOOST_PER_STARTER } from '../traitBalance';
// Chemistry, effective stats, team-effect characteristics and possession.

import { Player, COACHES, FORMATIONS, getCompetitionAlbumBonus, getPositionGroup, type CoachEffectRule, type CoachCondition, type CoachAttribute } from '../gameData';
import { activePlayerTraits, AttrKey, getTraitAttributeBonus, hasPlayerTrait } from '../traits';
import { sameClub, sameCountry } from '../crests';
import { projectLevel } from '../clubProjects';
import type { Stadium } from '../stadium';
import { random } from '../random';
import { type PlayerCard, isExcludedPlayer, statKey, MAX_RESERVE_PLAYERS, type Team, formationRoleForPlayer, matchRoleForPlayer, padrinhoGodchildId, migrateLegacyMartirTeam, migrateLegacyFragilPlayer } from './teamModel';
import { getEffectiveAttribute, SECONDARY_STAT_MULT, naturalPositionFit, specializationAttributeBonus, individualChemMultiplier } from './attributes';
import { goalkeeperAptitudeDefending, tacticStatBonus } from './matchSim';
import { captainBoostForTeam } from './strength';
import { applyMasteryBoosts, masteryChemistryBreakdown, teamMasteryInput, type MasteryInput } from './mastery';
import { activeMasteryNodes, MASTERY, type MasteryNodeId } from '../coachMastery';
import { pipoqueiroStatBoost, HUMILDE_BRONZE_BOOST, HUMILDE_SILVER_BOOST, MARTIR_TARGET_BOOST, martirDistributionLimit, DECIMO_HOMEM_STAT_BOOST, DECIMO_HOMEM_CHEM_BONUS, CORINGA_SECONDARY_STAT_BOOST, CORINGA_OOP_STAT_BOOST, fragilStatBoost, NOE_STAT_BOOST, NOE_CHEM_BONUS, FORASTEIRO_STAT_BOOST, FORASTEIRO_CHEM_PENALTY_PER_PLAYER, IDOLO_STAT_BOOST, idoloSourceForTarget, COLECIONADOR_PER_RESERVE, estribadoStatBoost, LOBO_CHEM_PENALTY, PILAR_CHEM_BONUS, RESILIENTE_DEFEAT_BOOST, TODOS_POR_UM_STAT_BOOST, TODOS_POR_UM_CHEM_BONUS, prodigioStatBoost, goleadorStatBoost, garcomStatBoost, arroganteStatBoost, arroganteTeamPenalty, mercenarioStatBoost, padrinhoStatBoost, PADRINHO_AFILHADO_BOOST, hasVariant, VARIANT_FLAGS, AGREGADOR_STAT_BOOST_PER_TRAIT, apostadorStatBoost, IMPROVISADOR_SECONDARY_CHEM, IMPROVISADOR_OOP_CHEM, FOMINHA_CHEM_PENALTY_PER_GOAL, FOMINHA_STAT_BOOST_PER_GOAL, POLIGLOTA_STAT_BOOST_PER_NATION, desenfreadoStatBoost, pacienteChemBonus, pacienteStatBoost, encostadoStatBoost, minimalistaStatBoost } from './draft';
import { baseFormationId, getFormation } from '../formationVariants';

// The preferred formation adds chemistry for the whole team, which can move it into a
// higher team-chemistry bonus tier.
export const PREFERRED_FORMATION_CHEM_BONUS = 10;

/** What each source adds to (or takes from) the team chemistry total, so the UI can explain the number. */
export interface ChemistryBonuses {
  coachFormation: number;
  pilar: number;
  lobo: number;
  noe: number;
  decimoHomem: number;
  improvisador: number;
  forasteiro: number;
  fominha: number;
  /** Paciente: química geral por titularidade depois das primeiras 10, só com ele no XI. */
  paciente: number;
  /** Um por Todos: química geral quando os titulares carregam a característica (os 11, ou 10 com o nó). */
  todosPorUm: number;
  /** Chemistry from nodes without a dedicated trait source (currently Vestiário Unido). */
  maestria: number;
}

function forasteiroPartnerCount(forasteiro: Player, starters: Player[]): number {
  return starters.filter(other => other.id !== forasteiro.id
    && other.nation !== forasteiro.nation
    && !sameClub(other.club, forasteiro.club)).length;
}

export function calculateChemistry(
  players: Player[],
  coachId: string,
  formationRoles?: string[], // ordered list matching players array
  formationId?: string,      // the team's formation id — enables the coach-preference bonus
  reservePlayers: Player[] = [], // reserve characteristics that affect the team's chemistry
  masteryNodes?: ReadonlySet<MasteryNodeId>, // 🎓 active coach's mastery nodes (chemistry deltas)
): {
  individual: Record<string, number>;
  total: number;
  outOfPosition: Record<string, boolean>;
  secondaryPos: Record<string, boolean>;
  bonuses: ChemistryBonuses;
} {
  const individual: Record<string, number> = {};
  const points: Record<string, number> = {};
  const outOfPosition: Record<string, boolean> = {};
  const secondaryPos: Record<string, boolean> = {};

  for (let i = 0; i < players.length; i++) {
    const player = players[i];
    const formationRole = formationRoles?.[i];

    // Classifica a posição natural para os gatilhos (como Improvisador). 🃏 Coringa
    // mantém essa classificação, mas sua imunidade é aplicada apenas às penalidades.
    const fit = formationRole ? naturalPositionFit(player, formationRole) : 'native';
    const isOOP = fit === 'off';
    outOfPosition[player.id] = isOOP;
    secondaryPos[player.id] = fit === 'secondary';

    // Fora de posição zera a química individual, exceto para Coringa, que ignora a penalidade.
    if (isOOP && !player.coringa) {
      individual[player.id] = 0;
      points[player.id] = 0;
      continue;
    }

    let score = 0;
    for (const other of players) {
      if (other.id === player.id) continue;
      score += CHEMISTRY_LINK_POINTS[chemistryLinkBetween(player, other) ?? 'none'] ?? 0;
    }
    points[player.id] = score;
    individual[player.id] = Math.min(3, Math.floor(score / CHEMISTRY_POINTS_PER_LEVEL));
  }

  // Base da química geral: a soma dos pontos de cada titular, com teto de 9 por jogador (11 titulares = 99).
  // Os bônus somam por cima, então o total pode passar de 100.
  const baseTotal = Object.values(points).reduce((sum, v) => sum + Math.min(CHEMISTRY_MAX_POINTS_PER_PLAYER, v), 0);

  // Coach-preference bonus: the formation the manager is known for lifts team chemistry.
  const coachFormBonus = (formationId && COACHES.find(c => c.id === coachId)?.preferredFormation === baseFormationId(formationId))
    ? PREFERRED_FORMATION_CHEM_BONUS : 0;

  // 🧱 Pilar lifts the team's chemistry · 🐺 Lobo Solitário drains it (per such player in the XI).
  const pilarBonus = players.filter(p => p.pilar).length * PILAR_CHEM_BONUS;
  const loboPenalty = players.filter(p => p.lobo).length * LOBO_CHEM_PENALTY;
  // 🪑 12º Homem — each copy in the reserve adds +DECIMO_HOMEM_CHEM_BONUS to the team's general chemistry.
  const decimoHomemBonus = reservePlayers.filter(p => p.decimoHomem).length * DECIMO_HOMEM_CHEM_BONUS;
  // 🛟 Noé — +5 de química geral por titular SEM característica (cada Noé titular soma o seu).
  const xi = players.slice(0, 11).filter((p): p is Player => !!p);
  const plainStarters = xi.filter(p => !hasVariant(p)).length;
  const noeBonus = xi.filter(p => p.noe).length * plainStarters * (NOE_CHEM_BONUS + (masteryNodes?.has('p_noe') ? MASTERY.noeExtra : 0));
  // 🔀 Improvisador — +8 por titular na secundária, +12 por titular fora de posição (não acumula).
  const improvisadorBonus = xi.some(p => p.improvisador)
    ? xi.filter(p => secondaryPos[p.id]).length * IMPROVISADOR_SECONDARY_CHEM
      + xi.filter(p => outOfPosition[p.id]).length * IMPROVISADOR_OOP_CHEM
    : 0;
  // 🧳 Forasteiro — each starter with both a different club and nationality costs −2 chemistry.
  const forasteiroPenalty = xi.reduce((sum, p) => p.forasteiro
    ? sum + forasteiroPartnerCount(p, xi) * FORASTEIRO_CHEM_PENALTY_PER_PLAYER
    : sum, 0);
  // 🍽️ Fominha — cada gol dele (como titular) tira −2 da química geral.
  const fominhaPenalty = xi.reduce((sum, p) => sum + (p.fominha ? Math.max(0, p.fominhaGoals ?? 0) * FOMINHA_CHEM_PENALTY_PER_GOAL : 0), 0);
  // 🧘 Paciente — +8 de química geral por titularidade além das primeiras 10 (o Princípio reduz as livres).
  const pacienteBonus = xi.reduce((sum, p) => sum + (p.paciente ? pacienteChemBonus(p.pacienteStarts) : 0), 0);
  const masteryChemistry = masteryChemistryBreakdown(xi, reservePlayers.filter((p): p is Player => !!p), masteryNodes, { secondary: secondaryPos, outOfPosition });
  const effectiveForasteiroPenalty = Math.max(0, forasteiroPenalty - masteryChemistry.forasteiroRelief);
  const effectiveFominhaPenalty = Math.max(0, fominhaPenalty - masteryChemistry.fominhaRelief);
  // 🤝 Um por Todos — com os 11 titulares com a característica, +100 de química geral (10 titulares com o nó: +75).
  const todosPorUmBonus = (xi.length === 11 && xi.every(p => p.todosPorUm) ? TODOS_POR_UM_CHEM_BONUS : 0) + masteryChemistry.todosPorUmTen;
  const total = Math.max(0,
    baseTotal + coachFormBonus + pilarBonus - loboPenalty + noeBonus
    + (improvisadorBonus + masteryChemistry.improvisador) - effectiveForasteiroPenalty - effectiveFominhaPenalty + todosPorUmBonus
    + pacienteBonus + masteryChemistry.paciente
    + decimoHomemBonus + masteryChemistry.decimoHomem + masteryChemistry.vestiarioUnido);

  const bonuses: ChemistryBonuses = {
    coachFormation: coachFormBonus, pilar: pilarBonus, lobo: loboPenalty, noe: noeBonus,
    decimoHomem: decimoHomemBonus + masteryChemistry.decimoHomem,
    improvisador: improvisadorBonus + masteryChemistry.improvisador,
    forasteiro: effectiveForasteiroPenalty,
    fominha: effectiveFominhaPenalty,
    paciente: pacienteBonus + masteryChemistry.paciente,
    todosPorUm: todosPorUmBonus,
    maestria: masteryChemistry.vestiarioUnido,
  };
  return { individual, total, outOfPosition, secondaryPos, bonuses };
}

// Vínculos de química entre titulares. Cada dupla conta só o vínculo mais forte:
// clube > nacionalidade > país do clube. Usado na conta da química individual e no desenho do campo.
export type ChemLinkType = 'club' | 'nation' | 'country';
export interface ChemLink { aIndex: number; bIndex: number; type: ChemLinkType }
export const CHEMISTRY_LINK_POINTS: Record<ChemLinkType | 'none', number> = { club: 3, nation: 2, country: 1, none: 0 };
export const CHEMISTRY_POINTS_PER_LEVEL = 3;
/** Teto de pontos de um titular na química geral (3 níveis × 3 pontos). */
export const CHEMISTRY_MAX_POINTS_PER_PLAYER = 9;

function chemistryLinkBetween(a: Player, b: Player): ChemLinkType | null {
  if (sameClub(a.club, b.club)) return 'club';
  if (a.nation === b.nation) return 'nation';
  if (sameCountry(a.club, b.club)) return 'country';
  return null;
}

export function getChemistryLinks(players: (Player | undefined)[]): ChemLink[] {
  const links: ChemLink[] = [];
  for (let i = 0; i < players.length; i++) {
    const a = players[i]; if (!a) continue;
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j]; if (!b) continue;
      const type = chemistryLinkBetween(a, b);
      if (type) links.push({ aIndex: i, bIndex: j, type });
    }
  }
  return links;
}

// ============================================================
// EFFECTIVE STATS CALCULATOR (for display in UI)
// ============================================================
export interface StatBreakdown {
  base: number;       // raw attribute
  album: number;      // ⭐ locked competition Album bonus applied to every attribute
  chem: number;       // delta from the individual-chemistry multiplier (pura, sem penalidade de posição)
  position: number;   // 🔁 penalidade de posição (2ª = −10% / fora = −15%; 0 na nativa)
  goalkeeper: number; // 🧤 aptidão no gol — ajuste exclusivo da DEF de jogadores de linha
  coach: number;      // coach per-attribute modifier
  trait: number;      // sum of always-on trait bonuses
  tactic: number;     // play-style (tactic) bonus
  globalChem: number; // team-wide chemistry bonus (passing/pace only)
  captain: number;    // captain leadership bonus (+CAPTAIN_BOOST on the captain's best stat, for everyone)
  train: number;      // 💪 shop "Treino" — permanent, stacking per-attribute boost
  evolve: number;     // ⭐ Carta Evoluída — bônus do atributo escolhido
  prodigio: number;   // 📈 Prodígio — +3 a cada titularidade desde que a carta recebeu a característica
  paciente: number;   // 🧘 Paciente — +6 por titularidade depois das 10 primeiras
  encostado: number;  // 🦺 Encostado — +3 por partida passada no banco
  resiliente: number; // 🔥 Resiliente — +8 em tudo por derrota do time
  goleador: number;   // ⚽ Goleador — +1 em tudo a cada 3 gols marcados
  garcom: number;     // 🎯 Garçom — +1 em tudo por assistência dada
  arrogante: number;  // 👑 Arrogante — +2 em tudo por gol; −1 nos outros titulares a cada 2 gols
  estribado: number;  // 💰 Estribado — +1 em tudo a cada 100 créditos disponíveis
  mercenario: number; // 🏆 Conquistador — +2 em tudo por missão concluída
  padrinho: number; // 🤵 Padrinho — +1 permanente a cada 2 gols do afilhado
  lapidado: number; // 💎 bônus permanente recebido de Lapidadores enquanto estava na reserva
  char: number;       // 🩸❤️🪑🤝 team-effect characteristics buffing THIS player
  fragil: number;     // 🩹 Frágil — +6 permanente por recuperação completa
  pipoqueiro: number; // 🍿 Pipoqueiro — +N em tudo na fase de liga, −N no mata-mata
  specialization: number; // ⭐ Especialização do nível 4 — +6 nos dois atributos da área
}

export interface EffectiveStats {
  overall: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  vision: number;
  composure: number;
  chemScore: number;
  isOOP: boolean;
  overallMod: number; // positive or negative delta vs base
  activeCoachEffects: string[];
  // Per-source breakdown so the UI can explain WHERE each buff comes from.
  chemMult: number;                                   // individual-chem multiplier (1.00–1.15; OOP lives in posMult)
  globalChemBonus: { passing: number; pace: number; special: number }; // team-wide bonus in stat points (special = +2/+3/+5/+7 to every attr by chem tier)
  breakdown: Record<'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'vision' | 'composure', StatBreakdown>;
}

export function getCoachModifiersForPlayer(
  player: Player,
  coachId: string,
  context?: {
    isKnockout?: boolean;
    isFinal?: boolean;
    isLosing?: boolean;
    isLeading?: boolean;
    isDrawing?: boolean;
    teamHasScored?: boolean;
    teamHasAssisted?: boolean;
    formationId?: string;
    coachPrime?: boolean;
    role?: string;
  }
): {
  // No `overall` here: the effective overall is DERIVED from the per-attribute deltas
  // (see getPlayerEffectiveStats), so a coach never carries a bespoke overall modifier.
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  composure: number;
  vision: number;
  activeEffects: string[];
} {
  const isKnockout = context?.isKnockout ?? false;
  const isFinal = context?.isFinal ?? false;
  const isLosing = context?.isLosing ?? false;
  const isLeading = context?.isLeading ?? false;
  const isDrawing = context?.isDrawing ?? false;
  const teamHasScored = context?.teamHasScored ?? false;
  const teamHasAssisted = context?.teamHasAssisted ?? false;
  const formationId = context?.formationId;
  const coachPrime = context?.coachPrime ?? false;
  const role = context?.role ?? player.position;

  const modifiers = {
    pace: 0,
    shooting: 0,
    passing: 0,
    dribbling: 0,
    defending: 0,
    physical: 0,
    composure: 0,
    vision: 0,
    activeEffects: [] as string[],
  };

  const coach = COACHES.find(c => c.id === coachId);
  if (!coach) return modifiers;

  const pos = role || player.position;
  const positionGroup = getPositionGroup(pos);
  const allAttributes: Exclude<CoachAttribute, 'all'>[] = [
    'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'composure', 'vision',
  ];

  const conditionMatches = (condition: CoachCondition): boolean => {
    switch (condition.type) {
      case 'losing': return isLosing;
      case 'leading': return isLeading;
      case 'knockout': return isKnockout || isFinal;
      case 'final': return isFinal;
      case 'drawing': return isDrawing;
      case 'scored': return teamHasScored;
      case 'assisted': return teamHasAssisted;
      case 'formationIs': return formationId !== undefined && baseFormationId(formationId) === condition.value;
      case 'rarityIn': return condition.rarities.includes(player.rarity);
    }
  };

  const applyRules = (rules: CoachEffectRule[]) => {
    for (const rule of rules) {
      const targetMatches = rule.target === 'ALL'
        || (rule.target === 'BACKLINE' ? positionGroup === 'DEF' || positionGroup === 'GK' : rule.target === positionGroup);
      if (!targetMatches || rule.conditions?.some(condition => !conditionMatches(condition))) continue;

      const bonuses = coachPrime && rule.primeBonuses ? rule.primeBonuses : rule.bonuses;
      const allBonus = bonuses.all ?? 0;
      for (const attribute of allAttributes) modifiers[attribute] += allBonus + (bonuses[attribute] ?? 0);

      const description = coachPrime && rule.primeDescription ? rule.primeDescription : rule.description;
      if (description) modifiers.activeEffects.push(`${rule.name}: ${description}`);
    }
  };

  applyRules(coach.baseEffects);
  applyRules(coach.specialEffects);

  return modifiers;
}

export function getPlayerEffectiveStats(
  player: Player,
  chemScore: number, // 0-3 individual chem
  isOOP: boolean,
  coachId: string,
  teamChemTotal: number,
  playStyle: string = 'balanced',
  context?: {
    isKnockout?: boolean;
    isFinal?: boolean;
    isLosing?: boolean;
    isLeading?: boolean;
    isDrawing?: boolean;
    teamHasScored?: boolean;
    teamHasAssisted?: boolean;
    formationId?: string;
    coachPrime?: boolean;
    role?: string;
    // The captain's single best attribute is boosted by +amount for EVERY teammate
    // (and the captain himself). Mirrors getEffectiveAttribute so the modal matches the engine.
    captainBoost?: { stat: string; amount: number };
    // 🩸❤️🪑 per-player boosts from team-effect characteristics (keyed by player id).
    charBoosts?: CharBoostMap;
    // 💰 Estribado reads the owner's current shop-credit balance at runtime.
    credits?: number;
    // 🔎 Núcleo de Análise: cumulative tactic-buff tier for this team.
    analysisLevel?: number;
    // 🔁 jogando numa posição SECUNDÁRIA (−10%). Mantém a química (só o OOP zera).
    isSecondary?: boolean;
  }
): EffectiveStats {
  player = migrateLegacyFragilPlayer(player);
  const isSecondary = context?.isSecondary ?? false;
  const positionOOPPenalty = isOOP && !player.coringa;
  const positionSecondaryPenalty = isSecondary && !player.coringa;
  const effectiveChem = positionOOPPenalty ? 0 : chemScore;
  // Química PURA (OOP tem chem 0 → 1.00). A penalidade de POSIÇÃO é separada em posMult.
  const chemMult = individualChemMultiplier(effectiveChem);
  const oopMult = 0.85;
  // Penalidade de posição: fora = −15%; secundária = −10%; nativa = 0%.
  const posMult = positionOOPPenalty ? oopMult : (positionSecondaryPenalty ? SECONDARY_STAT_MULT : 1);

  const albumBonus = getCompetitionAlbumBonus(player);
  const withAlbum = (base: number) => base + albumBonus;
  const applyMult = (base: number) => Math.round(withAlbum(base) * chemMult * posMult);
  const chemOnly = (base: number) => Math.round(withAlbum(base) * chemMult);

  const modifiers = getCoachModifiersForPlayer(player, coachId, {
    ...context,
  });
  const chemBonus = getChemistryBonus(teamChemTotal);

  // Unconditional trait bonuses (no context → only 'always' boosts count; conditional
  // traits like "na final" are shown separately, not summed here).
  const traitBonus = (attr: AttrKey) => getTraitAttributeBonus(activePlayerTraits(player.traits), attr);

  // Play-style (tactic) modifiers — same rules as getEffectiveAttribute.
  const styleBonus = (attr: AttrKey): number => tacticStatBonus(playStyle, attr, context?.analysisLevel);

  // Global chemistry bonus, same as the engine: +passing/+pace by tier, PLUS a flat
  // +2/+3/+5/+7 to every attribute by chemistry tier (50/65/80/95, chemBonus.special).
  const globalChem = (attr: AttrKey): number => {
    let v = chemBonus.special;
    if (attr === 'passing') v += chemBonus.passing;
    if (attr === 'pace') v += chemBonus.pace;
    return v;
  };

  // Captain leadership: +amount on the captain's single best stat, for the whole team
  // (the captain included). Same rule the match engine applies in getEffectiveAttribute.
  const captainBonus = (attr: AttrKey): number =>
    context?.captainBoost && attr === context.captainBoost.stat ? context.captainBoost.amount : 0;

  // 💪 Shop "Treino": a permanent, stacking per-attribute boost (no cap), same nature as the
  // other additive buffs — it feeds the per-attribute delta and therefore the effective overall.
  const trainBonus = (attr: AttrKey): number => player.trainBoosts?.[attr] ?? 0;
  const evolveBonus = (attr: AttrKey): number => player.evolvePoints?.[attr] ?? 0;
  const specializationBonus = (attr: AttrKey): number => specializationAttributeBonus(player, attr);
  // 📈 Prodígio: +3 a cada partida iniciada como titular desde que a carta recebeu a característica.
  const prodigioBonus = (_attr: AttrKey): number => player.prodigio ? prodigioStatBoost(player.prodigioStarts) : 0;
  const pacienteBonus = (_attr: AttrKey): number => player.paciente ? pacienteStatBoost(player.pacienteStarts) : 0;
  const encostadoBonus = (_attr: AttrKey): number => player.encostado ? encostadoStatBoost(player.encostadoBenchGames) : 0;
  // 🔥 Resiliente: cresce por cada derrota do time na competição.
  const resilienteBonus = (_attr: AttrKey): number => player.resiliente
    ? (player.resilienteDefeats ?? 0) * RESILIENTE_DEFEAT_BOOST
    : 0;
  // ⚽ Goleador / 🎯 Garçom: permanent all-attribute bonuses earned from the
  // authoritative cumulative match stats.
  const goleadorBonus = (_attr: AttrKey): number => player.goleador ? goleadorStatBoost(player.goleadorGoals) : 0;
  const garcomBonus = (_attr: AttrKey): number => player.garcom ? garcomStatBoost(player.garcomAssists) : 0;
  const arroganteBonus = (_attr: AttrKey): number => player.arrogante ? arroganteStatBoost(player.arroganteGoals) : 0;
  const estribadoBonus = (_attr: AttrKey): number => player.estribado ? estribadoStatBoost(context?.credits) : 0;
  const mercenarioBonus = (_attr: AttrKey): number => player.mercenario ? mercenarioStatBoost(player.mercenarioMissions) : 0;
  const padrinhoBonus = (_attr: AttrKey): number => player.padrinho ? padrinhoStatBoost(player.padrinhoGoals) : 0;
  const lapidadoBonus = (_attr: AttrKey): number => Math.max(0, player.lapidadoBoost ?? 0);
  const apostadorBonus = (_attr: AttrKey): number => player.apostador ? apostadorStatBoost(player.apostadorWins) : 0;
  const fragilBonus = (_attr: AttrKey): number => player.fragil ? fragilStatBoost(player.fragilRecoveries ?? (player.fragilRecovered ? 1 : 0)) : 0;

  // 🩸❤️🪑🤝 Team-effect characteristics buffing THIS player.
  const charB = context?.charBoosts?.[player.id];
  const charBonus = (attr: AttrKey): number => charB ? (charB.flatAll + (charB.perStat[attr] ?? 0)) : 0;

  // 🍿 Pipoqueiro — acumulado por titularidade (mesma regra do getEffectiveAttribute).
  const pipoqBonus = (_attr: AttrKey): number => player.pipoqueiro ? pipoqueiroStatBoost(player) : 0;

  // All additive bonuses beyond chemistry-multiplier and the coach's per-attribute mod.
  const extra = (attr: AttrKey) => traitBonus(attr) + styleBonus(attr) + globalChem(attr) + captainBonus(attr) + trainBonus(attr) + evolveBonus(attr) + specializationBonus(attr) + prodigioBonus(attr) + pacienteBonus(attr) + encostadoBonus(attr) + resilienteBonus(attr) + goleadorBonus(attr) + garcomBonus(attr) + arroganteBonus(attr) + estribadoBonus(attr) + mercenarioBonus(attr) + padrinhoBonus(attr) + lapidadoBonus(attr) + apostadorBonus(attr) + fragilBonus(attr) + charBonus(attr) + pipoqBonus(attr);

  const eff = (base: number, mod: number, attr: AttrKey) =>
    Math.max(1, applyMult(base) + mod + extra(attr));

  const pace      = eff(player.pace, modifiers.pace, 'pace');
  const shooting  = eff(player.shooting, modifiers.shooting, 'shooting');
  const passing   = eff(player.passing, modifiers.passing, 'passing');
  const dribbling = eff(player.dribbling, modifiers.dribbling, 'dribbling');
  const defendingBeforeGoalkeeper = eff(player.defending, modifiers.defending, 'defending');
  // A falta de aptidão para o gol é uma limitação da DEF para fazer defesas — não
  // uma penalidade geral na carta. Assim, FIS/RIT e os demais atributos continuam
  // exatamente como calculados pela posição e pela química.
  const defending = goalkeeperAptitudeDefending(player, defendingBeforeGoalkeeper, context?.role);
  const physical  = eff(player.physical, modifiers.physical, 'physical');
  // Vision & composure are full attributes too (they drive possession, playmaking and
  // penalties), so they go through the exact same pipeline and surface in the breakdown.
  const vision    = eff(player.vision, modifiers.vision, 'vision');
  const composure = eff(player.composure, modifiers.composure, 'composure');

  // Per-source breakdown (base + chem + coach + trait + tactic + globalChem = effective,
  // barring the rare Math.max(1, …) floor). Lets the UI show where each point comes from.
  const mkBreak = (base: number, mod: number, attr: AttrKey, goalkeeper = 0): StatBreakdown => ({
    base,
    album: albumBonus,
    chem: chemOnly(base) - withAlbum(base),       // só química (sem penalidade de posição)
    position: applyMult(base) - chemOnly(base),  // 🔁 penalidade de posição (2ª = −10% / fora = −15%)
    goalkeeper,
    coach: mod,
    trait: traitBonus(attr),
    tactic: styleBonus(attr),
    globalChem: globalChem(attr),
    captain: captainBonus(attr),
    train: trainBonus(attr),
    evolve: evolveBonus(attr),
    specialization: specializationBonus(attr),
    prodigio: prodigioBonus(attr),
    paciente: pacienteBonus(attr),
    encostado: encostadoBonus(attr),
    resiliente: resilienteBonus(attr),
    goleador: goleadorBonus(attr),
    garcom: garcomBonus(attr),
    arrogante: arroganteBonus(attr),
    estribado: estribadoBonus(attr),
    mercenario: mercenarioBonus(attr),
    padrinho: padrinhoBonus(attr),
    lapidado: lapidadoBonus(attr),
    fragil: fragilBonus(attr),
    char: charBonus(attr),
    pipoqueiro: pipoqBonus(attr),
  });

  // Effective overall = base overall + the MEAN change across ALL EIGHT attributes (the six
  // core + vision + composure, now first-class). ONE rule for every modifier (chemistry,
  // coach, traits, tactic, global chem): each already surfaces as a per-attribute delta, and
  // overall is simply their average — so nothing needs a bespoke "overall mod".
  // The "em alta" upgrade lives in the BASE (the six stats + player.overall), so it is already
  // reflected here without being a delta.
  const avgAttrDelta = Math.round(
    ((pace - player.pace) + (shooting - player.shooting) + (passing - player.passing)
      + (dribbling - player.dribbling) + (defending - player.defending) + (physical - player.physical)
      + (vision - player.vision) + (composure - player.composure)) / 8
  );
  const effectiveOverall = Math.max(1, player.overall + avgAttrDelta);
  const baseOverall = player.overall;
  const overallMod = effectiveOverall - baseOverall;

  return {
    overall: effectiveOverall,
    pace,
    shooting,
    passing,
    dribbling,
    defending,
    physical,
    vision,
    composure,
    chemScore: effectiveChem,
    isOOP: positionOOPPenalty,
    overallMod,
    activeCoachEffects: modifiers.activeEffects,
    chemMult,
    globalChemBonus: { passing: chemBonus.passing, pace: chemBonus.pace, special: chemBonus.special },
    breakdown: {
      pace: mkBreak(player.pace, modifiers.pace, 'pace'),
      shooting: mkBreak(player.shooting, modifiers.shooting, 'shooting'),
      passing: mkBreak(player.passing, modifiers.passing, 'passing'),
      dribbling: mkBreak(player.dribbling, modifiers.dribbling, 'dribbling'),
      defending: mkBreak(player.defending, modifiers.defending, 'defending', defending - defendingBeforeGoalkeeper),
      physical: mkBreak(player.physical, modifiers.physical, 'physical'),
      vision: mkBreak(player.vision, modifiers.vision, 'vision'),
      composure: mkBreak(player.composure, modifiers.composure, 'composure'),
    },
  };
}

// `passing` and `pace` are final attribute points for every starter; `special` adds to every stat.
export function getChemistryBonus(total: number): { passing: number; pace: number; special: number } {
  if (total >= 95) return { passing: 8, pace: 4, special: 7 };
  if (total >= 80) return { passing: 6, pace: 3, special: 5 };
  if (total >= 65) return { passing: 4, pace: 2, special: 3 };
  if (total >= 50) return { passing: 2, pace: 1, special: 2 };
  return { passing: 0, pace: 0, special: 0 };
}

// ── Team-effect characteristics (Mártir 🩸 / Ídolo ❤️ / 12º Homem 🪑 / Todos por um 🤝) ──
// These effects can benefit teammates and/or their own card. Copy stacking is trait-specific.
// computeCharacteristicBoosts returns the final extra attribute points per XI player; the buffs
// then flow through getEffectiveAttribute / getPlayerEffectiveStats like the captain boost.
// Cada contribuição individual (pra mostrar SEPARADO no painel: quem deu e quanto).
export type CharSource = {
  type: 'idolo' | 'martir' | 'decimoHomem' | 'coringa' | 'noe' | 'forasteiro' | 'colecionador' | 'todosPorUm' | 'arrogante' | 'padrinho' | 'agregador' | 'humilde' | 'fominha' | 'poliglota' | 'desenfreado' | 'minimalista' | 'sintonia' | 'linhagem' | 'maestria';
  fromId: string;
  fromName: string;
  flatAll: number;
  perStat: Partial<Record<AttrKey, number>>;
  chemistryPenalty?: number;
  self?: boolean;
  /** Allows the player sheet to fold a philosophy delta into its matching trait entry. */
  integratedTrait?: string;
  /** Card whose breakdown row should receive the integrated delta. */
  integratedForId?: string;
  /** Specific trait source being upgraded when the effect comes from a teammate. */
  integratedFromId?: string;
};
export type CharBoost = { flatAll: number; perStat: Partial<Record<AttrKey, number>>; sources: CharSource[] };
export type CharBoostMap = Record<string, CharBoost>;

/**
 * `teamChemTotal` (química geral do XI) só é usado pelo 🚀 Desenfreado; sem ele, o bônus é zero.
 */
export function computeCharacteristicBoosts(players: (Player | undefined)[], teamChemTotal?: number, formationRoles?: string[], mastery?: MasteryInput): CharBoostMap {
  const map: CharBoostMap = {};
  const xi = players.slice(0, 11).filter((p): p is Player => !!p);
  const slot = (id: string) => map[id] ?? (map[id] = { flatAll: 0, perStat: {}, sources: [] });
  // Registra uma contribuição: soma no total (flatAll/perStat, que o motor lê) E guarda a fonte.
  const contribute = (id: string, src: CharSource) => {
    const b = slot(id);
    b.flatAll += src.flatAll;
    for (const k in src.perStat) b.perStat[k as AttrKey] = (b.perStat[k as AttrKey] ?? 0) + (src.perStat[k as AttrKey] ?? 0);
    b.sources.push(src);
  };
  // 🃏 Coringa — retains immunity to positional penalties and gains +1 to all
  // attributes per naturally secondary-position starter and +2 per naturally
  // out-of-position starter. Count the natural fit even for Coringas: immunity
  // removes the penalty, not the role occupied in the formation.
  const positionalFits = xi.map((player, index) => naturalPositionFit(player, formationRoles?.[index] ?? player.position));
  const secondaryCount = positionalFits.filter(fit => fit === 'secondary').length;
  const outOfPositionCount = positionalFits.filter(fit => fit === 'off').length;
  const coringaBoost = secondaryCount * CORINGA_SECONDARY_STAT_BOOST + outOfPositionCount * CORINGA_OOP_STAT_BOOST;
  if (coringaBoost > 0) {
    for (const p of xi) {
      if (p.coringa) contribute(p.id, { type: 'coringa', fromId: p.id, fromName: p.shortName, flatAll: coringaBoost, perStat: {}, self: true });
    }
  }
  // ❤️ Ídolo — cada outro titular do mesmo clube vale +2 para todo o XI,
  // incluindo o Ídolo. Por jogador, só vale a fonte mais forte.
  for (const mate of xi) {
    const source = idoloSourceForTarget(xi, mate.id);
    if (source && source.sameClubTeammates > 0) contribute(mate.id, {
      type: 'idolo', fromId: source.player.id, fromName: source.player.shortName,
      flatAll: source.sameClubTeammates * IDOLO_STAT_BOOST, perStat: {},
    });
  }
  // 🩸 Mártir — each allocated point transfers −1 in every attribute from him to
  // +1 in every attribute on one of at most two chosen starters. Old saves are
  // migrated before normal squad/match calculations; keep the legacy branch as
  // a safe fallback for historical snapshots that still carry the old shape.
  for (const m of xi) {
    if (!m.martir) continue;
    if (!m.martirProgressive) {
      let targets = (m.martirTargets ?? []).filter(id => id !== m.id && xi.some(p => p.id === id)).slice(0, 2);
      if (targets.length < 2) {
        const fill = xi.filter(p => p.id !== m.id && !targets.includes(p.id))
          .sort((a, b) => (b.overall + getCompetitionAlbumBonus(b)) - (a.overall + getCompetitionAlbumBonus(a)))
          .map(p => p.id);
        targets = [...targets, ...fill].slice(0, 2);
      }
      for (const id of targets) contribute(id, { type: 'martir', fromId: m.id, fromName: m.shortName, flatAll: MARTIR_TARGET_BOOST, perStat: {} });
      continue;
    }

    const targets = (m.martirTargets ?? []).filter(id => id !== m.id && xi.some(p => p.id === id)).slice(0, 2);
    let remaining = martirDistributionLimit(m.martirWins);
    const allocations = targets.map(id => {
      const requested = Math.max(0, Math.floor(m.martirDistribution?.[id] ?? 0));
      const amount = Math.min(requested, remaining);
      remaining -= amount;
      return { id, amount };
    });
    const totalSacrifice = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
    if (totalSacrifice > 0) contribute(m.id, {
      type: 'martir', fromId: m.id, fromName: m.shortName, flatAll: -totalSacrifice, perStat: {}, self: true,
    });
    for (const allocation of allocations) {
      if (allocation.amount > 0) contribute(allocation.id, {
        type: 'martir', fromId: m.id, fromName: m.shortName, flatAll: allocation.amount, perStat: {},
      });
    }
  }
  // 🤵 Padrinho — o afilhado escolhido (ou o titular de maior overall além dele) ganha +3 em tudo
  // enquanto os dois são titulares. Vários Padrinhos podem apadrinhar o mesmo jogador (acumula).
  for (const godfather of xi) {
    if (!godfather.padrinho) continue;
    const godchildId = padrinhoGodchildId(xi, godfather.id);
    if (godchildId) contribute(godchildId, { type: 'padrinho', fromId: godfather.id, fromName: godfather.shortName, flatAll: PADRINHO_AFILHADO_BOOST, perStat: {} });
  }
  // 🪑 12º Homem — no BANCO (índice ≥11): +1 em todos os atributos a todo o XI.
  for (let i = 11; i < players.length; i++) {
    const p = players[i];
    if (!p?.decimoHomem) continue;
    for (const mate of xi) contribute(mate.id, { type: 'decimoHomem', fromId: p.id, fromName: p.shortName, flatAll: DECIMO_HOMEM_STAT_BOOST, perStat: {} });
  }
  // 🧩 Colecionador — titular recebe +1 em tudo por cada jogador que estiver na reserva.
  const reservePlayerCount = players.slice(11).filter((p): p is Player => !!p).length;
  for (const c of xi) {
    if (!c.colecionador) continue;
    contribute(c.id, { type: 'colecionador', fromId: c.id, fromName: c.shortName, flatAll: reservePlayerCount * COLECIONADOR_PER_RESERVE, perStat: {}, self: true });
  }
  // 🪑 Minimalista — titular recebe +1 em tudo por vaga vazia no banco (o banco comporta MAX_RESERVE_PLAYERS).
  const minimalistaBoost = minimalistaStatBoost(reservePlayerCount, MAX_RESERVE_PLAYERS);
  for (const m of xi) {
    if (!m.minimalista || minimalistaBoost <= 0) continue;
    contribute(m.id, { type: 'minimalista', fromId: m.id, fromName: m.shortName, flatAll: minimalistaBoost, perStat: {}, self: true });
  }
  // 🤝 Todos por um — a característica só existe de verdade quando o XI inteiro
  // a carrega. Cada titular recebe a mesma fonte para o breakdown explicar o +30.
  if (xi.length === 11 && xi.every(player => player.todosPorUm)) {
    for (const mate of xi) {
      contribute(mate.id, {
        type: 'todosPorUm',
        fromId: 'todos-por-um',
        fromName: 'Todos por um',
        flatAll: TODOS_POR_UM_STAT_BOOST,
        perStat: {},
        self: true,
      });
    }
  }
  // 👑 Arrogante — brilha individualmente, mas a cada 2 gols cobra −1 em tudo
  // dos OUTROS titulares (a cada 3 com o nó Holofote, ver mastery.ts). O próprio arrogante nunca recebe essa penalidade.
  for (const a of xi) {
    if (!a.arrogante) continue;
    const penalty = arroganteTeamPenalty(a.arroganteGoals);
    if (penalty === 0) continue;
    for (const mate of xi) {
      if (mate.id !== a.id) {
        contribute(mate.id, { type: 'arrogante', fromId: a.id, fromName: a.shortName, flatAll: -penalty, perStat: {} });
      }
    }
  }
  // 🧩 Agregador — +2 em tudo ao XI por tipo diferente de característica entre titulares.
  // O efeito é coletivo e só se aplica uma vez, mesmo com vários Agregadores.
  const distinctTraits = VARIANT_FLAGS.filter(flag => xi.some(p => (p as unknown as Record<string, unknown>)[flag])).length;
  const agregador = xi.find(player => player.agregador);
  if (agregador && distinctTraits > 0) {
    for (const mate of xi) contribute(mate.id, {
      type: 'agregador', fromId: agregador.id, fromName: agregador.shortName,
      flatAll: distinctTraits * AGREGADOR_STAT_BOOST_PER_TRAIT, perStat: {},
    });
  }
  // Sintonia conta a característica mais frequente entre os titulares, exceto ela própria.
  const sintonias = xi.filter(p => p.sintonia);
  const largestGroup = sintonias.length ? Math.max(0, ...VARIANT_FLAGS.filter(flag => flag !== 'sintonia').map(flag => xi.filter(p => p[flag]).length)) : 0;
  if (largestGroup > 0) for (const source of sintonias) {
    for (const mate of xi) contribute(mate.id, { type: 'sintonia', fromId: source.id, fromName: source.shortName, flatAll: largestGroup * SINTONIA_BOOST_PER_STARTER, perStat: {} });
  }
  // Linhagem aplica uma fonte por raridade, somando raridades diferentes.
  const lineageRarities = new Set<string>();
  for (const source of xi.filter(p => p.linhagem)) {
    if (lineageRarities.has(source.rarity)) continue;
    lineageRarities.add(source.rarity);
    const boost = xi.filter(p => p.rarity === source.rarity).length * LINHAGEM_BOOST_PER_STARTER;
    for (const mate of xi) contribute(mate.id, { type: 'linhagem', fromId: source.id, fromName: source.shortName, flatAll: boost, perStat: {} });
  }
  // 🌱 Humilde — titular: Bronze e Prata titulares reforçam todos os titulares.
  // Qualquer Bronze/Prata do XI conta, não só os com a característica. Não acumula: com mais de
  // um Humilde titular, o bônus vale uma vez só (atribuído ao primeiro).
  const humildeBoost = xi.reduce((sum, p) => sum + (p.rarity === 'bronze' ? HUMILDE_BRONZE_BOOST : p.rarity === 'silver' ? HUMILDE_SILVER_BOOST : 0), 0);
  const humilde = humildeBoost > 0 ? xi.find(p => p.humilde) : undefined;
  if (humilde) {
    for (const mate of xi) {
      contribute(mate.id, { type: 'humilde', fromId: humilde.id, fromName: humilde.shortName, flatAll: humildeBoost, perStat: {} });
    }
  }
  // 🛟 Noé — +5 em tudo ao Noé por titular SEM característica (a química vive em calculateChemistry).
  const plainStarters = xi.filter(p => !hasVariant(p)).length;
  for (const n of xi) {
    if (!n.noe || plainStarters === 0) continue;
    contribute(n.id, { type: 'noe', fromId: n.id, fromName: n.shortName, flatAll: plainStarters * NOE_STAT_BOOST, perStat: {}, self: true });
  }
  // 🍽️ Fominha — titular: +1 em tudo NELE por gol (a perda de química vive em calculateChemistry).
  for (const f of xi) {
    const goals = Math.max(0, f.fominhaGoals ?? 0);
    if (!f.fominha || goals === 0) continue;
    contribute(f.id, { type: 'fominha', fromId: f.id, fromName: f.shortName, flatAll: goals * FOMINHA_STAT_BOOST_PER_GOAL, perStat: {}, self: true });
  }
  // 🌐 Poliglota — titular: +1 em tudo NELE por nacionalidade distinta da sua no XI e no banco.
  for (const pl of xi) {
    if (!pl.poliglota) continue;
    const otherNations = new Set(players.filter((p): p is Player => !!p && p.nation !== pl.nation).map(p => p.nation)).size;
    if (otherNations === 0) continue;
    contribute(pl.id, { type: 'poliglota', fromId: pl.id, fromName: pl.shortName, flatAll: otherNations * POLIGLOTA_STAT_BOOST_PER_NATION, perStat: {}, self: true });
  }
  // 🚀 Desenfreado — +1 em tudo ao XI a cada 4 de química geral acima de 100 (não acumula).
  const unbridled = xi.find(p => p.desenfreado);
  const perfectBoost = unbridled ? desenfreadoStatBoost(teamChemTotal) : 0;
  if (unbridled && perfectBoost > 0) {
    for (const mate of xi) contribute(mate.id, { type: 'desenfreado', fromId: unbridled.id, fromName: unbridled.shortName, flatAll: perfectBoost, perStat: {} });
  }
  // 🧳 Forasteiro — each titular with a different club and nationality adds +4 and costs −2 chemistry.
  for (const f of xi) {
    if (!f.forasteiro) continue;
    const partners = forasteiroPartnerCount(f, xi);
    if (partners > 0) contribute(f.id, {
      type: 'forasteiro', fromId: f.id, fromName: f.shortName,
      flatAll: partners * FORASTEIRO_STAT_BOOST, perStat: {},
      chemistryPenalty: partners * FORASTEIRO_CHEM_PENALTY_PER_PLAYER, self: true,
    });
  }
  // 🎓 Maestria Tática — deltas on top of the rules above (only with the coach's tree active).
  if (mastery) applyMasteryBoosts(players, formationRoles, teamChemTotal, mastery, (id, source) => contribute(id, {
    type: 'maestria', fromId: 'maestria', fromName: source.name, flatAll: source.flatAll, perStat: source.perStat ?? {}, self: true,
    ...(source.integratedTrait ? { integratedTrait: source.integratedTrait } : {}),
    ...(source.integratedForId ? { integratedForId: source.integratedForId } : {}),
    ...(source.integratedFromId ? { integratedFromId: source.integratedFromId } : {}),
  }));
  return map;
}

interface TeamEffectiveStatsOptions {
  playStyle?: string;
  isKnockout?: boolean;
  isFinal?: boolean;
  isLosing?: boolean;
  isLeading?: boolean;
  isDrawing?: boolean;
  teamHasScored?: boolean;
  teamHasAssisted?: boolean;
  // Match-only role changes, e.g. a line player taking the goal after a red card.
  roleOverrides?: Record<string, string>;
}

/**
 * Builds one effective-stat snapshot for every card in a team.
 *
 * This is deliberately team-scoped: the card value remains the source of truth
 * in Draft/shop/album/reinforcement pickers, while squad and match views can ask
 * for the same complete calculation (chemistry, coach, traits, tactic, captain
 * and team-effect characteristics) without duplicating the rules in each screen.
 * Reserves keep the team's global context, but do not receive an XI-only
 * individual chemistry, position or captain assignment.
 */
export function getTeamEffectiveStats(
  team: Team,
  options: TeamEffectiveStatsOptions = {},
): Record<string, EffectiveStats> {
  team = migrateLegacyMartirTeam(team);
  const formation = getFormation(team.formationId);
  const formationRoles = formation?.positions.map(position => position.role) ?? [];
  const starters = team.players.slice(0, 11);
  const activeRoles = starters.map((player, index) => options.roleOverrides?.[player.id] ?? formationRoles[index] ?? player.position);
  const chemistry = calculateChemistry(starters, team.coachId, activeRoles, team.formationId, team.players.slice(11), activeMasteryNodes(team));
  const chemTotal = team.chemistryDisabled ? 0 : chemistry.total;
  const captainBoost = captainBoostForTeam(team) ?? undefined;
  const charBoosts = computeCharacteristicBoosts(team.players, chemTotal, activeRoles, teamMasteryInput(team, {
    situation: {
      isKnockout: options.isKnockout, isFinal: options.isFinal, isLosing: options.isLosing,
      isLeading: options.isLeading, isDrawing: options.isDrawing,
      teamHasScored: options.teamHasScored, teamHasAssisted: options.teamHasAssisted,
    },
  }));
  const playStyle = options.playStyle ?? team.playStyle ?? 'balanced';
  return Object.fromEntries(team.players.map((player, index) => {
    const isStarter = index < 11;
    const effective = getPlayerEffectiveStats(
      player,
      isStarter && !team.chemistryDisabled ? (chemistry.individual[player.id] ?? 0) : 0,
      isStarter ? (chemistry.outOfPosition[player.id] ?? false) : false,
      team.coachId,
      // Chemistry's global tier is a team-wide effect, including for the bench.
      chemTotal,
      playStyle,
      {
        captainBoost: isStarter ? captainBoost : undefined,
        charBoosts,
        isKnockout: options.isKnockout,
        isFinal: options.isFinal,
        isLosing: options.isLosing,
        isLeading: options.isLeading,
        isDrawing: options.isDrawing,
        teamHasScored: options.teamHasScored,
        teamHasAssisted: options.teamHasAssisted,
        formationId: team.formationId,
        coachPrime: team.coachPrime,
        analysisLevel: projectLevel(team.clubProjects, 'analysis'),
        role: options.roleOverrides?.[player.id]
          ?? (isStarter ? (formationRoles[index] ?? player.position) : player.position),
        isSecondary: isStarter ? (chemistry.secondaryPos[player.id] ?? false) : false,
        credits: team.credits,
      },
    );
    return [player.id, effective];
  }));
}

/**
 * Bonuses a card carries wherever it goes (they live on the card itself).
 * Everything else — chemistry, position, coach, tactic, captain, teammates'
 * characteristics, the owner's credits (Estribado) and the owner's mission
 * count (Conquistador) — belongs to the team and is recalculated on a new one.
 */
const CARD_INTRINSIC_SOURCES = [
  'album', 'trait', 'train', 'evolve', 'specialization', 'fragil', 'prodigio', 'paciente', 'encostado', 'resiliente', 'goleador',
  'garcom', 'arrogante', 'padrinho', 'lapidado', 'pipoqueiro',
] as const;
const CARD_ATTRS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'vision', 'composure'] as const;

/** A card's own value, as shown to anyone outside its team (market, trades). */
export function getCardIntrinsicStats(player: Player, options: { isKnockout?: boolean } = {}): {
  overall: number; pace: number; shooting: number; passing: number; dribbling: number;
  defending: number; physical: number; vision: number; composure: number;
} {
  player = migrateLegacyFragilPlayer(player);
  const eff = getPlayerEffectiveStats(player, 0, false, '', 0, 'balanced', {
    isKnockout: options.isKnockout,
    role: player.position,
  });
  const values = Object.fromEntries(CARD_ATTRS.map(attr => {
    const breakdown = eff.breakdown[attr] as unknown as Record<string, number>;
    const bonus = CARD_INTRINSIC_SOURCES.reduce((sum, key) => sum + (breakdown[key] ?? 0), 0);
    return [attr, Math.max(1, player[attr] + bonus)];
  })) as Record<(typeof CARD_ATTRS)[number], number>;
  const meanDelta = Math.round(CARD_ATTRS.reduce((sum, attr) => sum + values[attr] - player[attr], 0) / CARD_ATTRS.length);
  return { overall: Math.max(1, player.overall + meanDelta), ...values };
}

/**
 * What a card in the draft shows: its own values plus the owner's frozen Album bonus. The card, the pick
 * history and the boards read this, so the same pick never shows two different numbers.
 */
export function getDraftCardStats(player: Player): { overall: number; vision: number; composure: number } {
  return getCompetitionAlbumBonus(player) > 0 ? getCardIntrinsicStats(player) : player;
}

// Average passing of a team's midfield (central + wide mids) — a proxy for who
// controls the middle of the pitch. Used so a side that out-passes the opponent's
// midfield manufactures BETTER chances (passing finally feeds chance creation, not
// just assist selection). Falls back to the whole XI if no midfielders are fielded.
// Midfield build-up rating: passing (execution) blended with vision (the incisive idea /
// final ball). Vision is ~35% so a true playmaker lifts chance creation noticeably, without
// overshadowing pure passing. Feeds midfieldBuildUpEdge → the QUALITY of chances created.
export function teamPlaymaking(
  team: Team,
  playStyleOverride = team.playStyle,
  situation: { isDrawing?: boolean; isLeading?: boolean; isLosing?: boolean; isKnockout?: boolean; isFinal?: boolean; teamHasScored?: boolean; teamHasAssisted?: boolean; sentOff?: ReadonlySet<string>; injuredDebuff?: Readonly<Record<string, number>>; homeStadium?: Stadium; stadiumProjectLevel?: number } = {},
): number {
  const xi = team.players.slice(0, 11);
  const active = xi.filter(p => !isExcludedPlayer(team, p, situation.sentOff));
  const mids = active.filter(p => ['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(matchRoleForPlayer(team, p)));
  const pool = mids.length > 0 ? mids : active;
  if (pool.length === 0) return 70;
  // EFFECTIVE passing/vision (coach, chemistry, traits, training, captain, tactic) — so a buffed
  // midfield really does create better chances, matching the attributes the duels already use.
  const coach = COACHES.find(c => c.id === team.coachId)!;
  const chemBonus = getChemistryBonus(team.totalChemistry);
  const captainBoost = captainBoostForTeam(team) ?? undefined;
  const roles = xi.map(player => matchRoleForPlayer(team, player));
  const charBoosts = computeCharacteristicBoosts(team.players, team.totalChemistry, roles, teamMasteryInput(team, { situation }));
  const eff = (p: PlayerCard, attr: 'passing' | 'vision') =>
    getEffectiveAttribute(p, attr, coach, chemBonus, playStyleOverride ?? 'balanced', {
      captainBoost,
      charBoosts,
      coachPrime: team.coachPrime,
      analysisLevel: projectLevel(team.clubProjects, 'analysis'),
      role: formationRoleForPlayer(team, p),
      credits: team.credits,
      formationId: team.formationId,
      isDrawing: situation.isDrawing,
      isLeading: situation.isLeading,
      isLosing: situation.isLosing,
      isKnockout: situation.isKnockout,
      isFinal: situation.isFinal,
      homeStadium: situation.homeStadium,
      stadiumProjectLevel: situation.stadiumProjectLevel,
      injuryMultiplier: 1 - (situation.injuredDebuff?.[statKey(team.id, p.id)] ?? 0),
      teamHasScored: situation.teamHasScored,
      teamHasAssisted: situation.teamHasAssisted,
    });
  return pool.reduce((s, p) => s + eff(p as PlayerCard, 'passing') * 0.65 + eff(p as PlayerCard, 'vision') * 0.35, 0) / pool.length;
}

// Build-up edge added to the attacker's chance-creation score: midfield-control gap plus a
// nudge for the possession tactic. Weighted (0.3) so squad/tactic quality tilts the duel, with
// no ceiling — a better midfield always helps a little more.
export function midfieldBuildUpEdge(atkMid: number, defMid: number, attackPlayStyle: string): number {
  const gap = (atkMid - defMid) * 0.3;
  return gap + (attackPlayStyle === 'possession' ? 2 : 0);
}

// Realistic ball possession from squad strength + how the chances actually split,
// with a tactic tilt. Compressed toward the centre with a smooth curve so it stays believable
// (approaches but never reaches 28/72): a stronger side always keeps a little more of the ball.
export function computePossession(
  homeStrength: number, awayStrength: number,
  homeShots: number, awayShots: number,
  homePlayStyle: string, awayPlayStyle: string,
  homeControl: number = 0, awayControl: number = 0,
): number {
  const strShare = homeStrength / (homeStrength + awayStrength || 1);
  const shotShare = (homeShots + 1) / (homeShots + awayShots + 2);
  let p = 0.55 * strShare + 0.45 * shotShare;
  if (homePlayStyle === 'possession') p += 0.05;
  if (awayPlayStyle === 'possession') p -= 0.05;
  if (homePlayStyle === 'counter') p -= 0.04;       // a side sitting deep sees less of the ball
  if (awayPlayStyle === 'counter') p += 0.04;
  p += (homeControl - awayControl) * 0.02;           // a midfield-heavy SHAPE owns more of the ball
  p = 0.5 + 0.22 * Math.tanh(((p - 0.5) * 0.85) / 0.22); // compress toward the centre (≈ linear near 50%)
  return Math.round(p * 100);
}

// ── Free kick (direct) ────────────────────────────────────────────────────────
// Best dead-ball taker: a "Cobrador de Falta" specialist first, else the highest
// shooting+composure outfielder. A goalkeeper is eligible only when the card
// explicitly has that specialist trait (Rogério Ceni is the intentional case).
// During a match, excludedIds prevents an already sent-off player from taking a later free kick.
export function getFreeKickTaker(team: Team, excludedIds?: ReadonlySet<string>): PlayerCard {
  const starters = team.players.slice(0, 11);
  const available = starters.filter(p => !isExcludedPlayer(team, p, excludedIds));
  const availableOutfield = available.filter(p => matchRoleForPlayer(team, p) !== 'GK');
  const outfield = starters.filter(p => matchRoleForPlayer(team, p) !== 'GK');
  const isSpecialist = (p: PlayerCard) => hasPlayerTrait(p.traits, 'Cobrador de Falta') || hasPlayerTrait(p.traits, 'Cobrança de Falta');
  // A normal match always leaves an available outfielder. Keep a defensive
  // fallback for malformed/legacy lineups so this helper never returns undefined.
  const pool = availableOutfield.length > 0 ? availableOutfield : outfield.length > 0 ? outfield : starters;
  // A taker chosen by the player always takes it, goalkeeper included.
  // Only the automatic pick avoids the keeper.
  if (team.freeKickTaker) {
    const chosen = available.find(p => p.id === team.freeKickTaker);
    if (chosen) return chosen;
  }
  const specialist = available.find(isSpecialist);
  if (specialist) return specialist;
  return [...pool].sort((a, b) =>
    (b.shooting + b.composure + 2 * getCompetitionAlbumBonus(b))
      - (a.shooting + a.composure + 2 * getCompetitionAlbumBonus(a))
  )[0];
}

// Who gets on the end of a corner — a WEIGHTED RANDOM pick, not a fixed player.
// Strong/tall players (CBs, strikers) and heading specialists go up far more often,
// but a corner is a scramble, so it genuinely varies who heads it each time.
export function getHeaderTarget(team: Team, excludedIds?: ReadonlySet<string>): PlayerCard {
  const xi = team.players.slice(0, 11);
  const available = xi.filter(p => !isExcludedPlayer(team, p, excludedIds));
  const active = available.length > 0 ? available : xi;
  const pool = active.filter(p => matchRoleForPlayer(team, p) !== 'GK');
  const cand = pool.length > 0 ? pool : active;
  const weighted = cand.map(p => {
    let w = (p.physical + p.shooting + 2 * getCompetitionAlbumBonus(p)) / 2; // base aerial threat
    const role = matchRoleForPlayer(team, p);
    if (['CB', 'ST'].includes(role)) w *= 1.8; // these crash the box
    else if (['LB', 'RB', 'CDM', 'CM'].includes(role)) w *= 0.7;
    else w *= 0.4;                                                   // wingers/playmakers rarely head it
    if (hasPlayerTrait(p.traits, 'Cabeceador Implacável')) w += 40;
    else if (hasPlayerTrait(p.traits, 'Cabeceador')) w += 25;
    return { p, w: Math.max(1, w) };
  });
  const total = weighted.reduce((s, x) => s + x.w, 0);
  let r = random() * total;
  for (const x of weighted) { r -= x.w; if (r <= 0) return x.p; }
  return weighted[weighted.length - 1].p;
}
