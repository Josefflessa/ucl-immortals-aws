// 🎓 Filosofia de Jogo — how a coach's school tree acts in the engine.
// Every node is a DELTA on top of the characteristic's own rule, so the base rules in
// chemistry.ts / attributes.ts stay untouched and the breakdown shows exactly what the coach added.
// Attribute deltas flow through the team-effect map (computeCharacteristicBoosts); chemistry deltas
// through calculateChemistry; post-match rules through the growth helpers (teamModel/attributes).

import { Player, getPositionGroup, getCompetitionAlbumBonus } from '../gameData';
import type { AttrKey } from '../traits';
import { sameClub } from '../crests';
import {
  MASTERY, PRINCIPLES, CONNECTIONS, DOCTRINES, COACH_SIGNATURE_VALUES as SV, COACH_SIGNATURE_BY_ID,
  activeMasteryNodes, activeCoachSignature, hasPrinciple,
  type CharacteristicKey, type ConnectionId, type DoctrineId, type MasteryNodeId, type CoachMasteryBook,
} from '../coachMastery';
import { padrinhoGodchildId, type MatchEvent } from './teamModel';
import { naturalPositionFit, getEvolutionLevel } from './attributes';
import { CAPTAIN_BOOST } from './strength';
import {
  goleadorStatBoost, arroganteTeamPenalty, desenfreadoStatBoost, estribadoStatBoost, martirDistributionLimit,
  hasVariant, VARIANT_FLAGS, MAGNATA_STAT_PENALTY, garcomStatBoost, POLIGLOTA_STAT_BOOST_PER_NATION,
  COLECIONADOR_PER_RESERVE, ESTRIBADO_CREDITS_PER_BOOST, AGREGADOR_STAT_BOOST_PER_TRAIT,
  idoloSourceForTarget, DESENFREADO_CHEM_PER_BOOST, ARROGANTE_GOALS_PER_PENALTY,
} from './draft';

export interface MasterySituation {
  isKnockout?: boolean;
  isFinal?: boolean;
  isLosing?: boolean;
  isLeading?: boolean;
  isDrawing?: boolean;
  teamHasScored?: boolean;
  teamHasAssisted?: boolean;
}

/** Match goals and conceded goals so combo nodes can react to the actual play. */
export interface MasteryLive {
  goals: { scorerId?: string; assisterId?: string }[];
  conceded: number;
}

export interface MasteryInput {
  nodes: ReadonlySet<MasteryNodeId>;
  /** Coach whose Assinatura is active (Técnico Prime). */
  signature?: string;
  coachId: string;
  formationId?: string;
  captainId?: string;
  credits?: number;
  /** Missions completed / bets won in this competition (Patrocínio). */
  missionsCompleted?: number;
  betsWon?: number;
  situation?: MasterySituation;
  live?: MasteryLive;
}

interface MasteryTeamLike {
  coachId: string;
  coachPrime?: boolean;
  coachMastery?: CoachMasteryBook;
  formationId?: string;
  captain?: string;
  penaltyTaker?: string;
  freeKickTaker?: string;
  credits?: number;
  competitionMissions?: number;
  competitionBetsWon?: number;
}

/** Filosofia context of a team, or undefined when nothing is active (bots, teams without a tree). */
export function teamMasteryInput(team: MasteryTeamLike, extra: { situation?: MasterySituation; live?: MasteryLive } = {}): MasteryInput | undefined {
  const nodes = activeMasteryNodes(team);
  const signature = activeCoachSignature(team)?.coachId;
  if (nodes.size === 0 && !signature) return undefined;
  return {
    nodes, signature, coachId: team.coachId, formationId: team.formationId, captainId: team.captain, credits: team.credits,
    missionsCompleted: team.competitionMissions, betsWon: team.competitionBetsWon, ...extra,
  };
}

/** Goals scored by `teamId` (own goals have no scorer) and goals conceded so far. */
export function masteryLiveFromEvents(teamId: string, events: readonly MatchEvent[]): MasteryLive {
  const goals = events.filter(event => event.type === 'goal');
  return {
    goals: goals.filter(event => event.teamId === teamId).map(event => ({ scorerId: event.playerId, assisterId: event.assisterId })),
    conceded: goals.filter(event => event.teamId !== teamId).length,
  };
}

/** Stable cache key for the facts read by live Philosophy effects. */
export function masteryLiveKey(live?: MasteryLive): string {
  return live ? `${live.goals.map(goal => `${goal.scorerId ?? ''}>${goal.assisterId ?? ''}`).join(',')}|${live.conceded}` : '';
}

type Flag = (typeof VARIANT_FLAGS)[number];
const has = (player: Player, flag: Flag) => !!(player as unknown as Record<string, unknown>)[flag];
const hasAny = (player: Player, flags: readonly Flag[]) => flags.some(flag => has(player, flag));
const ATTACK_FLAGS: readonly Flag[] = ['goleador', 'fominha', 'garcom', 'padrinho', 'arrogante', 'midiatico'];
/** Characteristics that make a starter count for the Celeiro de Craques. */
export const FORMACAO_FLAGS: readonly Flag[] = ['prodigio', 'resiliente', 'fragil', 'pipoqueiro', 'lapidador', 'mentor', 'mercenario', 'apostador'];
const isStar = (player: Player) => player.rarity === 'legendary' || player.rarity === 'immortal';
const isHumble = (player: Player) => player.rarity === 'bronze' || player.rarity === 'silver';

export type MasteryContribute = (playerId: string, source: {
  name: string;
  flatAll: number;
  perStat?: Partial<Record<AttrKey, number>>;
  /** A node effect that belongs inside the named trait's existing breakdown row. */
  integratedTrait?: string;
  /** Card whose breakdown row should receive the integrated delta. */
  integratedForId?: string;
  /** Specific trait source being upgraded when the effect comes from a teammate. */
  integratedFromId?: string;
}) => void;

function distinctFlags(players: readonly Player[]): number {
  return VARIANT_FLAGS.filter(flag => players.some(player => has(player, flag))).length;
}

function captainOf(xi: readonly Player[], captainId?: string): Player | undefined {
  return (captainId ? xi.find(p => p.id === captainId) : undefined)
    ?? [...xi].sort((a, b) => (b.overall + getCompetitionAlbumBonus(b)) - (a.overall + getCompetitionAlbumBonus(a)))[0];
}

/** Points a progressive Mártir is transferring right now (same rule as the base characteristic). */
function martirSacrifice(m: Player, xiIds: ReadonlySet<string>): number {
  if (!m.martir || !m.martirProgressive) return 0;
  let remaining = martirDistributionLimit(m.martirWins);
  let sacrifice = 0;
  for (const id of (m.martirTargets ?? []).filter(id => id !== m.id && xiIds.has(id)).slice(0, 2)) {
    const amount = Math.min(Math.max(0, Math.floor(m.martirDistribution?.[id] ?? 0)), remaining);
    remaining -= amount;
    sacrifice += amount;
  }
  return sacrifice;
}

/** Applies active Philosophy effects and coach signatures to this squad. */
export function applyMasteryBoosts(
  players: readonly (Player | undefined)[],
  formationRoles: readonly string[] | undefined,
  teamChemTotal: number | undefined,
  input: MasteryInput,
  contribute: MasteryContribute,
): void {
  const xi = players.slice(0, 11).filter((p): p is Player => !!p);
  const squad = players.filter((p): p is Player => !!p);
  const reserves = players.slice(11).filter((p): p is Player => !!p);
  const p = (key: CharacteristicKey) => hasPrinciple(input.nodes, key);
  const c = (id: ConnectionId) => input.nodes.has(id);
  const d = (id: DoctrineId) => input.nodes.has(id);
  const pName = (key: CharacteristicKey) => PRINCIPLES[key].name;
  const cName = (id: ConnectionId) => CONNECTIONS[id].name;
  const dName = (id: DoctrineId) => DOCTRINES[id].name;
  const add = (
    playerId: string,
    name: string,
    flatAll: number,
    perStat?: Partial<Record<AttrKey, number>>,
    integration?: { trait: string; forId: string; fromId?: string },
  ) => {
    if (flatAll !== 0 || (perStat && Object.values(perStat).some(Boolean))) {
      contribute(playerId, {
        name, flatAll, perStat,
        ...(integration ? { integratedTrait: integration.trait, integratedForId: integration.forId } : {}),
        ...(integration?.fromId ? { integratedFromId: integration.fromId } : {}),
      });
    }
  };
  const roleOf = (index: number, player: Player) => formationRoles?.[index] ?? player.position;
  const fits = xi.map((player, index) => naturalPositionFit(player, roleOf(index, player)));
  const misplacedIds = new Set(xi.filter((_, index) => fits[index] !== 'native').map(player => player.id));
  const misplaced = misplacedIds.size;
  const backline = xi.filter((player, index) => ['GK', 'DEF'].includes(getPositionGroup(roleOf(index, player))));
  const live = input.live?.goals ?? [];
  const conceded = input.live?.conceded ?? 0;
  const xiIds = new Set(xi.map(player => player.id));
  const byId = new Map(xi.map(player => [player.id, player]));
  const missions = Math.max(0, Math.floor(input.missionsCompleted ?? 0));
  const bets = Math.max(0, Math.floor(input.betsWon ?? 0));

  // ══ Princípios (uma característica cada) ══
  if (p('goleador')) for (const pl of squad) {
    if (pl.goleador) add(pl.id, pName('goleador'), Math.floor(Math.max(0, pl.goleadorGoals ?? 0) / MASTERY.goleadorGoalsPerBoost) - goleadorStatBoost(pl.goleadorGoals), undefined, { trait: 'goleador', forId: pl.id });
  }
  for (const pl of squad) {
    if (!pl.garcom) continue;
    const base = Math.max(0, pl.garcomAssists ?? 0);
    // Vitrine: assists to Arrogante/Midiático goals count twice for the milestone.
    const showcase = c('vitrine') ? Math.max(0, pl.vitrineAssists ?? 0) * MASTERY.vitrineAssistExtra : 0;
    if (showcase > 0) add(pl.id, cName('vitrine'), garcomStatBoost(base + showcase) - garcomStatBoost(base), undefined,
      { trait: 'garcom', forId: pl.id, fromId: pl.id });
    if (p('garcom')) add(pl.id, pName('garcom'), Math.floor((base + showcase) / MASTERY.garcomExtraEvery), undefined,
      { trait: 'garcom', forId: pl.id, fromId: pl.id });
  }
  if (p('padrinho')) {
    for (const pl of xi) {
      const godchildId = pl.padrinho ? padrinhoGodchildId(xi, pl.id) : undefined;
      if (godchildId) add(godchildId, pName('padrinho'), MASTERY.padrinhoGodchildExtra, undefined,
        { trait: 'padrinho', forId: godchildId, fromId: pl.id });
    }
    for (const pl of squad) {
      if (pl.padrinho) add(pl.id, pName('padrinho'), Math.floor(Math.max(0, pl.padrinhoGoals ?? 0) / MASTERY.padrinhoSelfExtraEvery), undefined, { trait: 'padrinho', forId: pl.id });
    }
  }
  // Holofote lowers the Arrogante's penalty on his teammates: −1 comes every 3 goals instead of every 2.
  const arroganteGoalsPerPenalty = p('arrogante') ? MASTERY.arroganteGoalsPerPenalty : ARROGANTE_GOALS_PER_PENALTY;
  if (p('arrogante')) for (const a of xi) {
    if (!a.arrogante) continue;
    const relief = arroganteTeamPenalty(a.arroganteGoals) - arroganteTeamPenalty(a.arroganteGoals, arroganteGoalsPerPenalty);
    if (relief > 0) for (const mate of xi) if (mate.id !== a.id) add(mate.id, pName('arrogante'), relief, undefined,
      { trait: 'arrogante', forId: mate.id, fromId: a.id });
  }
  if (c('vitrine')) for (const a of xi) {
    // Vitrine: assisted goals count half for the Arrogante's penalty on teammates.
    if (!a.arrogante) continue;
    const goals = Math.max(0, a.arroganteGoals ?? 0);
    const counted = Math.max(0, goals - Math.floor(Math.max(0, a.vitrineGoals ?? 0) / 2));
    const relief = arroganteTeamPenalty(goals, arroganteGoalsPerPenalty) - arroganteTeamPenalty(counted, arroganteGoalsPerPenalty);
    if (relief > 0) for (const mate of xi) if (mate.id !== a.id) add(mate.id, cName('vitrine'), relief, undefined,
      { trait: 'arrogante', forId: mate.id, fromId: a.id });
  }
  if (p('coringa') && misplaced > 0) for (const pl of xi) {
    if (pl.coringa) add(pl.id, pName('coringa'), misplaced * MASTERY.coringaExtra, undefined, { trait: 'coringa', forId: pl.id });
  }
  {
    const unbridled = xi.find(pl => pl.desenfreado);
    if (unbridled && (p('desenfreado') || c('rede_passes'))) {
      const creatorCount = xi.filter(player => player.garcom || player.padrinho).length;
      const chemistryWithPasses = (teamChemTotal ?? 0) + (c('rede_passes') ? creatorCount * MASTERY.redePassesChemPerCreator : 0);
      const perBoost = p('desenfreado') ? MASTERY.desenfreadoChemPerBoost : DESENFREADO_CHEM_PER_BOOST;
      const extra = Math.floor(Math.max(0, chemistryWithPasses - 100) / perBoost) - desenfreadoStatBoost(teamChemTotal);
      for (const mate of xi) add(mate.id, p('desenfreado') ? pName('desenfreado') : cName('rede_passes'), extra,
        undefined, mate.id === unbridled.id ? { trait: 'desenfreado', forId: unbridled.id, fromId: unbridled.id } : undefined);
    }
  }
  for (const pl of xi) {
    if (!pl.poliglota) continue;
    const nations = new Set(squad.filter(o => o.nation !== pl.nation).map(o => o.nation)).size;
    if (p('poliglota')) add(pl.id, pName('poliglota'), Math.floor(nations / MASTERY.poliglotaExtraEvery), undefined, { trait: 'poliglota', forId: pl.id });
    if (c('rotacao')) add(pl.id, cName('rotacao'), misplaced * POLIGLOTA_STAT_BOOST_PER_NATION, undefined,
      { trait: 'poliglota', forId: pl.id, fromId: pl.id });
  }
  if (p('idolo')) for (const mate of xi) {
    const source = idoloSourceForTarget(xi, mate.id);
    if (source && source.sameClubTeammates > 0) add(mate.id, pName('idolo'), source.sameClubTeammates * MASTERY.idoloExtra, undefined,
      { trait: 'idolo', forId: mate.id, fromId: source.player.id });
  }
  if (p('noe')) {
    const plain = xi.filter(pl => !hasVariant(pl)).length;
    for (const pl of xi) if (pl.noe && plain > 0) add(pl.id, pName('noe'), plain * MASTERY.noeExtra, undefined, { trait: 'noe', forId: pl.id });
  }
  if (p('capitaoNato')) {
    const captain = captainOf(xi, input.captainId);
    if (captain?.capitaoNato) {
      const stat = (['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const)
        .reduce((best, s) => (captain[s] > captain[best] ? s : best), 'pace' as AttrKey);
      for (const mate of xi) add(mate.id, pName('capitaoNato'), 0, { [stat]: CAPTAIN_BOOST * MASTERY.capitaoNatoBaseExtra },
        { trait: 'capitaoNato', forId: mate.id, fromId: captain.id });
    }
  }
  for (const pl of xi) {
    if (!pl.colecionador) continue;
    if (p('colecionador')) add(pl.id, pName('colecionador'), Math.floor(reserves.length / MASTERY.colecionadorExtraEvery), undefined, { trait: 'colecionador', forId: pl.id });
    // Casa Cheia: reserves from an Ídolo's club count twice.
    if (c('casa_cheia')) {
      const idols = xi.filter(o => o.idolo);
      const clubReserves = reserves.filter(r => idols.some(idol => sameClub(r.club, idol.club))).length;
      add(pl.id, cName('casa_cheia'), clubReserves * COLECIONADOR_PER_RESERVE, undefined,
        { trait: 'colecionador', forId: pl.id, fromId: pl.id });
    }
  }
  if (p('humilde') && xi.some(pl => pl.humilde)) {
    const humble = Math.floor(xi.filter(isHumble).length / MASTERY.humildeExtraEvery);
    const source = xi.find(pl => pl.humilde)!;
    for (const mate of xi) add(mate.id, pName('humilde'), humble,
      undefined, { trait: 'humilde', forId: mate.id, fromId: source.id });
  }
  if (xi.some(pl => pl.agregador) && (p('agregador') || c('rotacao'))) {
    const fromReserves = p('agregador') ? Math.floor((distinctFlags(squad) - distinctFlags(xi)) / MASTERY.agregadorReserveTypesPerBoost) : 0;
    const fromRotation = c('rotacao') ? Math.floor(misplaced / MASTERY.rotacaoMisplacedPerType) : 0;
    for (const agregador of xi.filter(pl => pl.agregador)) {
      for (const mate of xi) {
        add(mate.id, pName('agregador'), fromReserves * AGREGADOR_STAT_BOOST_PER_TRAIT,
          undefined, { trait: 'agregador', forId: mate.id, fromId: agregador.id });
        add(mate.id, cName('rotacao'), fromRotation * AGREGADOR_STAT_BOOST_PER_TRAIT, undefined,
          { trait: 'agregador', forId: mate.id, fromId: agregador.id });
      }
    }
  }
  if (p('todosPorUm') && xi.length === 11 && xi.filter(pl => pl.todosPorUm).length === 10) {
    for (const mate of xi) add(mate.id, pName('todosPorUm'), MASTERY.todosPorUmTen,
      undefined, mate.todosPorUm ? { trait: 'todosPorUm', forId: mate.id, fromId: 'todos-por-um' } : undefined);
  }
  if (p('martir')) for (const m of xi) add(m.id, pName('martir'), Math.floor(martirSacrifice(m, xiIds) / MASTERY.martirReliefEvery), undefined, { trait: 'martir', forId: m.id });
  if (p('prodigio')) for (const pl of squad) {
    if (pl.prodigio) add(pl.id, pName('prodigio'), Math.floor(Math.max(0, pl.prodigioStarts ?? 0) / MASTERY.prodigioExtraEvery), undefined, { trait: 'prodigio', forId: pl.id });
  }
  if (p('resiliente')) for (const pl of squad) {
    if (pl.resiliente) add(pl.id, pName('resiliente'), Math.max(0, pl.resilienteDefeats ?? 0) * MASTERY.resilienteExtra, undefined, { trait: 'resiliente', forId: pl.id });
  }
  if (p('fragil')) for (const pl of squad) {
    if (pl.fragil) add(pl.id, pName('fragil'), Math.max(0, Math.floor(pl.fragilRecoveries ?? (pl.fragilRecovered ? 1 : 0))) * MASTERY.fragilExtra, undefined, { trait: 'fragil', forId: pl.id });
  }
  if (p('pipoqueiro')) for (const pl of squad) {
    if (pl.pipoqueiro) add(pl.id, pName('pipoqueiro'), Math.max(0, Math.floor(pl.pipoqueiroKoStarts ?? 0)) * MASTERY.pipoqueiroKoRelief, undefined, { trait: 'pipoqueiro', forId: pl.id });
  }
  if (p('lapidador')) for (const pl of squad) {
    if ((pl.lapidadoBoost ?? 0) > 0) add(pl.id, pName('lapidador'), Math.floor((pl.lapidadoBoost ?? 0) / MASTERY.lapidadoExtraEvery), undefined, { trait: 'lapidador', forId: pl.id });
  }
  for (const pl of squad) {
    if (pl.mercenario) {
      if (p('mercenario')) add(pl.id, pName('mercenario'), Math.max(0, Math.floor(pl.mercenarioMissions ?? 0)) * MASTERY.mercenarioExtra, undefined, { trait: 'mercenario', forId: pl.id });
      if (c('patrocinio') && bets > 0) add(pl.id, cName('patrocinio'), bets * MASTERY.patrocinioPerEvent, undefined,
        { trait: 'mercenario', forId: pl.id, fromId: pl.id });
    }
    if (pl.apostador) {
      if (p('apostador')) add(pl.id, pName('apostador'), Math.max(0, Math.floor(pl.apostadorWins ?? 0)) * MASTERY.apostadorExtra, undefined, { trait: 'apostador', forId: pl.id });
      if (c('patrocinio') && missions > 0) add(pl.id, cName('patrocinio'), missions * MASTERY.patrocinioPerEvent, undefined,
        { trait: 'apostador', forId: pl.id, fromId: pl.id });
    }
    if (pl.estribado && (p('estribado') || c('patrocinio'))) {
      const credits = Math.max(0, input.credits ?? 0);
      const sponsored = c('patrocinio') ? (missions + bets) * MASTERY.patrocinioCreditsPerEvent : 0;
      const perBoost = p('estribado') ? MASTERY.estribadoCreditsPerBoost : ESTRIBADO_CREDITS_PER_BOOST;
      add(pl.id, p('estribado') ? pName('estribado') : cName('patrocinio'), Math.floor((credits + sponsored) / perBoost) - estribadoStatBoost(credits),
        undefined, { trait: 'estribado', forId: pl.id, fromId: pl.id });
    }
  }

  const addTraitSynergy = (nodeName: string, player: Player, trait: CharacteristicKey, amount: number, sourceId = player.id) => {
    if (amount <= 0) return;
    add(player.id, nodeName, amount, undefined, { trait, forId: player.id, fromId: sourceId });
  };
  const isLeader = (player: Player) => player.capitaoNato || player.mentor;
  const leaders = xi.filter(isLeader);
  const creators = xi.filter(player => player.garcom || player.padrinho);
  const runners = xi.filter(player => player.desenfreado || player.improvisador || player.fazTudo);
  const addTraitGroup = (node: ConnectionId, flags: readonly CharacteristicKey[], amount: number) => {
    for (const player of xi) {
      const trait = flags.find(flag => Boolean(player[flag]));
      if (trait) addTraitSynergy(cName(node), player, trait, amount);
    }
  };

  // ══ Conexões: bônus gerais ativados por combinações de características ══
  if (c('terceiro_homem')) {
    const tally = new Map<string, number>();
    for (const goal of live) {
      const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined;
      const assister = goal.assisterId ? byId.get(goal.assisterId) : undefined;
      if (!scorer || !assister || !misplacedIds.has(scorer.id) || !(assister.garcom || assister.padrinho)) continue;
      for (const id of [scorer.id, assister.id]) tally.set(id, (tally.get(id) ?? 0) + MASTERY.terceiroHomemBoost);
    }
    tally.forEach((value, id) => {
      const player = byId.get(id)!;
      const trait: CharacteristicKey = player.goleador ? 'goleador' : player.fominha ? 'fominha' : player.prodigio ? 'prodigio'
        : player.garcom ? 'garcom' : 'padrinho';
      addTraitSynergy(cName('terceiro_homem'), player, trait, value);
    });
  }
  if (c('tabela')) {
    const tally = new Map<string, number>();
    for (const goal of live) {
      const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined;
      const assister = goal.assisterId ? byId.get(goal.assisterId) : undefined;
      if (!scorer || !assister || !(scorer.goleador || scorer.fominha) || !(assister.garcom || assister.padrinho)) continue;
      for (const id of [scorer.id, assister.id]) tally.set(id, (tally.get(id) ?? 0) + MASTERY.tabelaBoost);
    }
    tally.forEach((value, id) => {
      const player = byId.get(id)!;
      const trait: CharacteristicKey = player.goleador ? 'goleador' : player.fominha ? 'fominha' : player.garcom ? 'garcom' : 'padrinho';
      addTraitSynergy(cName('tabela'), player, trait, value);
    });
  }
  if (c('fome_coletiva')) {
    const finishes = live.filter(goal => { const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined; return !!scorer && (scorer.goleador || scorer.fominha || scorer.arrogante); }).length;
    for (const player of xi) {
      if (player.resiliente) addTraitSynergy(cName('fome_coletiva'), player, 'resiliente', finishes * MASTERY.fomeColetivaBoost);
      else if (player.fragil) addTraitSynergy(cName('fome_coletiva'), player, 'fragil', finishes * MASTERY.fomeColetivaBoost);
      else if (player.pipoqueiro) addTraitSynergy(cName('fome_coletiva'), player, 'pipoqueiro', finishes * MASTERY.fomeColetivaBoost);
    }
  }
  if (c('reacao_imediata') && conceded > 0 && xi.some(player => player.resiliente || player.fragil || player.pipoqueiro)) {
    for (const player of xi) {
      if (player.garcom) addTraitSynergy(cName('reacao_imediata'), player, 'garcom', conceded * MASTERY.reacaoImediataBoost);
      else if (player.padrinho) addTraitSynergy(cName('reacao_imediata'), player, 'padrinho', conceded * MASTERY.reacaoImediataBoost);
      else if (player.prodigio) addTraitSynergy(cName('reacao_imediata'), player, 'prodigio', conceded * MASTERY.reacaoImediataBoost);
    }
  }
  if (c('muro')) {
    const sacrifice = xi.reduce((sum, martyr) => sum + martirSacrifice(martyr, xiIds), 0);
    const all = Math.floor(sacrifice / MASTERY.muroMartirPointsPerBoost) + Math.floor(xi.filter(player => player.resiliente).length / MASTERY.muroResilientesPerBoost);
    for (const player of backline) {
      const trait: CharacteristicKey | undefined = player.resiliente ? 'resiliente' : player.martir ? 'martir' : undefined;
      if (trait) addTraitSynergy(cName('muro'), player, trait, all);
      else add(player.id, cName('muro'), all);
    }
  }
  if (c('familia') && xi.some(player => player.humilde) && xi.some(player => player.noe)) {
    const plain = xi.filter(player => !hasVariant(player)).length + reserves.filter(player => player.decimoHomem).length;
    for (const player of xi) add(player.id, cName('familia'), Math.floor(plain / MASTERY.familiaPlainPerBoost));
  }
  if (c('catimba')) {
    const all = xi.filter(player => player.forasteiro).length * MASTERY.catimbaPerForasteiro
      + xi.filter(player => player.martir || player.fragil).length * MASTERY.catimbaPerMartirOrFragil;
    for (const player of backline) {
      const trait: CharacteristicKey | undefined = player.forasteiro ? 'forasteiro' : player.martir ? 'martir' : player.fragil ? 'fragil' : undefined;
      if (trait) addTraitSynergy(cName('catimba'), player, trait, all);
      else add(player.id, cName('catimba'), all);
    }
  }
  if (c('camisa_10')) for (const player of xi) {
    if (isStar(player) && (player.idolo || player.capitaoNato || player.arrogante)) add(player.id, cName('camisa_10'), MASTERY.camisa10Boost);
  }
  if (c('voz_vestiario')) {
    const voices = xi.filter(player => player.capitaoNato || player.mentor).length * MASTERY.vozVestiarioBoost;
    for (const player of xi) if (player.resiliente || player.mercenario || player.apostador) add(player.id, cName('voz_vestiario'), voices);
  }
  if (c('elenco_fundo')) {
    const depth = reserves.filter(hasVariant).length * MASTERY.elencoFundoPerReserve;
    for (const player of xi) if (player.resiliente || player.mercenario || player.apostador) add(player.id, cName('elenco_fundo'), depth);
  }
  if (c('joia_rara')) for (const player of squad) {
    if (isHumble(player) && (player.prodigio || player.lapidador || player.fragil)) add(player.id, cName('joia_rara'), getEvolutionLevel(player) * MASTERY.joiaRaraPerLevel);
  }
  if (c('segunda_chance')) for (const player of xi) {
    if (isHumble(player) && (player.fragil || player.pipoqueiro || player.fazTudo)) add(player.id, cName('segunda_chance'), MASTERY.segundaChanceBoost);
  }
  // New event-school connections keep their reward inside the characteristic they combine.
  if (c('legado_vencedor')) for (const player of xi) {
    if (player.resiliente) addTraitSynergy(cName('legado_vencedor'), player, 'resiliente', leaders.length * MASTERY.synergyBoost, leaders[0]?.id ?? player.id);
    else if (player.mercenario) addTraitSynergy(cName('legado_vencedor'), player, 'mercenario', leaders.length * MASTERY.synergyBoost, leaders[0]?.id ?? player.id);
  }
  if (c('lideranca_compartilhada')) for (const player of xi) {
    if (player.prodigio) addTraitSynergy(cName('lideranca_compartilhada'), player, 'prodigio', leaders.length * MASTERY.synergyBoost, leaders[0]?.id ?? player.id);
    else if (player.lapidador) addTraitSynergy(cName('lideranca_compartilhada'), player, 'lapidador', leaders.length * MASTERY.synergyBoost, leaders[0]?.id ?? player.id);
  }
  if (c('sucessao_vencedora')) {
    const winners = xi.filter(player => player.resiliente || player.mercenario).length;
    for (const player of xi) {
      if (player.prodigio) addTraitSynergy(cName('sucessao_vencedora'), player, 'prodigio', winners * MASTERY.synergyBoost);
      else if (player.lapidador) addTraitSynergy(cName('sucessao_vencedora'), player, 'lapidador', winners * MASTERY.synergyBoost);
    }
  }
  if (c('ruptura_vertical') && runners.length > 0) {
    for (const player of xi) {
      if (player.goleador && (player.goleadorGoals ?? 0) > 0) addTraitSynergy(cName('ruptura_vertical'), player, 'goleador', runners.length * MASTERY.synergyBoost, runners[0].id);
      else if (player.fominha && (player.fominhaGoals ?? 0) > 0) addTraitSynergy(cName('ruptura_vertical'), player, 'fominha', runners.length * MASTERY.synergyBoost, runners[0].id);
    }
  }
  if (c('apoio_em_profundidade')) {
    const participants = new Map<string, { count: number; trait: CharacteristicKey }>();
    for (const goal of live) {
      const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined;
      const assister = goal.assisterId ? byId.get(goal.assisterId) : undefined;
      if (!scorer || !assister || !(scorer.goleador || scorer.fominha || scorer.prodigio) || !(assister.garcom || assister.padrinho)) continue;
      const scorerTrait: CharacteristicKey = scorer.goleador ? 'goleador' : scorer.fominha ? 'fominha' : 'prodigio';
      const assisterTrait: CharacteristicKey = assister.garcom ? 'garcom' : 'padrinho';
      for (const [player, trait] of [[scorer, scorerTrait], [assister, assisterTrait]] as const) {
        const current = participants.get(player.id);
        participants.set(player.id, { count: (current?.count ?? 0) + 1, trait });
      }
    }
    participants.forEach((participant, playerId) => {
      const player = byId.get(playerId)!;
      addTraitSynergy(cName('apoio_em_profundidade'), player, participant.trait, participant.count * MASTERY.synergyBoost);
    });
  }
  if (c('corredor_vertical') && creators.length > 0) addTraitGroup('corredor_vertical', ['desenfreado', 'improvisador', 'fazTudo'], creators.length * MASTERY.synergyBoost);
  if (c('toque_curto')) {
    const count = xi.filter(player => player.garcom || player.padrinho || player.poliglota).length;
    if (count >= 2) addTraitGroup('toque_curto', ['garcom', 'padrinho', 'poliglota'], MASTERY.synergyBoost);
  }
  if (c('liberdade_criativa') && leaders.length + creators.length > 0) {
    addTraitGroup('liberdade_criativa', ['coringa', 'improvisador', 'fazTudo'], (leaders.length + creators.length) * MASTERY.synergyBoost);
  }
  if (c('arte_coletiva')) {
    const artists = xi.filter(player => player.garcom || player.padrinho || player.mentor || player.coringa || player.improvisador || player.poliglota || player.goleador || player.idolo);
    if (artists.length >= MASTERY.futebolArtePlayersPerBoost) addTraitGroup('arte_coletiva', ['garcom', 'padrinho', 'mentor', 'goleador', 'idolo'], MASTERY.synergyBoost);
  }
  if (c('bloco_compacto')) {
    const defenders = xi.filter(player => player.resiliente || player.martir || player.forasteiro).length;
    addTraitGroup('bloco_compacto', ['resiliente', 'martir', 'forasteiro'], defenders * MASTERY.synergyBoost);
  }
  if (c('contra_ataque') && xi.some(player => player.resiliente || player.martir)) {
    const counterGoals = live.filter(goal => {
      const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined;
      return !!scorer && (scorer.goleador || scorer.fominha || scorer.pipoqueiro || scorer.forasteiro);
    }).length;
    addTraitGroup('contra_ataque', ['goleador', 'fominha', 'pipoqueiro', 'forasteiro'], counterGoals * MASTERY.synergyBoost);
  }
  if (c('compromisso_total')) {
    const committed = xi.filter(player => player.resiliente || player.martir || player.todosPorUm || player.noe).length;
    if (committed >= MASTERY.cholismoCommitmentPlayers) addTraitGroup('compromisso_total', ['resiliente', 'martir', 'todosPorUm', 'noe'], MASTERY.synergyBoost);
  }

  // Doutrinas existentes: cada bônus continua condicionado às características que definem a escola.
  if (d('posse_total')) {
    const flags: readonly Flag[] = ['garcom', 'padrinho', 'mentor', 'coringa', 'improvisador', 'fazTudo', 'desenfreado', 'poliglota', 'agregador'];
    const boost = Math.floor(xi.filter(player => hasAny(player, flags)).length / MASTERY.posseTotalPerBoost);
    for (const player of xi) add(player.id, dName('posse_total'), boost);
  }
  if (d('asfixia') && live.length > 0) {
    const attackers = xi.filter(player => hasAny(player, ATTACK_FLAGS));
    const goalsBy = new Map<string, number>();
    for (const goal of live) if (goal.scorerId && attackers.some(player => player.id === goal.scorerId)) goalsBy.set(goal.scorerId, (goalsBy.get(goal.scorerId) ?? 0) + 1);
    let total = 0;
    goalsBy.forEach(count => { total += count; });
    for (const player of attackers) add(player.id, dName('asfixia'), Math.floor((total - (goalsBy.get(player.id) ?? 0)) / Math.max(1, MASTERY.asfixiaGoalsPerBoost)));
  }
  if (d('ferrolho')) {
    const flags: readonly Flag[] = ['martir', 'resiliente', 'fragil', 'humilde', 'noe', 'todosPorUm', 'forasteiro', 'capitaoNato'];
    const total = xi.filter(player => hasAny(player, flags)).length + reserves.filter(player => player.decimoHomem).length;
    const boost = Math.floor(total / MASTERY.ferrolhoPerBoost);
    for (const player of backline) add(player.id, dName('ferrolho'), boost);
  }
  if (d('constelacao')) {
    const stars = xi.filter(player => isStar(player) && (player.idolo || player.capitaoNato || player.arrogante)).length
      * MASTERY.constelacaoPerStar;
    for (const player of xi) add(player.id, dName('constelacao'), stars);
  }
  if (d('dinastia')) {
    const winners = xi.filter(player => player.resiliente || player.mercenario || player.prodigio).length;
    const boost = Math.floor(winners / MASTERY.dinastiaWinnersPerBoost);
    for (const player of xi) if (player.resiliente || player.mercenario || player.prodigio) add(player.id, dName('dinastia'), boost);
  }
  if (d('ataque_vertical')) {
    const vertical = xi.filter(player => player.goleador || player.fominha || player.prodigio || player.garcom || player.padrinho || player.coringa || player.improvisador || player.fazTudo || player.desenfreado).length;
    const boost = Math.floor(vertical / MASTERY.verticalDoctrinePlayersPerBoost);
    for (const player of xi) if (player.goleador || player.fominha || player.prodigio) add(player.id, dName('ataque_vertical'), boost);
  }
  if (d('futebol_arte')) {
    const artists = xi.filter(player => player.garcom || player.padrinho || player.mentor || player.coringa || player.improvisador || player.poliglota || player.goleador || player.idolo);
    const boost = Math.floor(artists.length / MASTERY.futebolArteDoctrinePlayersPerBoost);
    for (const player of artists) add(player.id, dName('futebol_arte'), boost);
  }
  if (d('cholismo')) {
    const warriors = xi.filter(player => player.resiliente || player.martir || player.humilde || player.todosPorUm || player.noe);
    const boost = Math.floor(warriors.length / MASTERY.cholismoWarriorsPerBoost);
    for (const player of warriors) add(player.id, dName('cholismo'), boost);
  }

  // ══ Assinatura do técnico (Técnico Prime): vale o tempo todo ══
  const signature = input.signature ? COACH_SIGNATURE_BY_ID.get(input.signature) : undefined;
  if (!signature) return;
  const name = signature.name;
  const groupOf = (pl: Player) => getPositionGroup(roleOf(xi.indexOf(pl), pl));
  switch (signature.coachId) {
    case 'guardiola':
      // Jogo de Posição: versatility is the plan, not a patch.
      xi.forEach((pl, index) => {
        if (fits[index] === 'secondary') add(pl.id, name, 0, { passing: SV.guardiolaSecondaryBoost, dribbling: SV.guardiolaSecondaryBoost });
        if (pl.coringa || pl.improvisador || pl.fazTudo) add(pl.id, name, misplaced * SV.guardiolaVersatilePerMisplaced);
      });
      break;
    case 'klopp': {
      // Heavy Metal: the finishers set the tempo for everyone.
      const strikers = xi.filter(pl => pl.goleador || pl.fominha || pl.arrogante);
      const intensity = strikers.length * SV.kloppIntensityPerStriker;
      for (const pl of xi) add(pl.id, name, 0, { pace: intensity, physical: intensity });
      for (const pl of strikers) {
        const goals = Math.max(pl.goleadorGoals ?? 0, pl.fominhaGoals ?? 0, pl.arroganteGoals ?? 0);
        add(pl.id, name, Math.floor(Math.max(0, goals) / SV.kloppGoalsPerBoost));
      }
      break;
    }
    case 'mourinho': {
      // Nós Contra Eles: the siege squad closes the box.
      const soldiers = xi.filter(pl => pl.resiliente || pl.martir || pl.forasteiro).length * SV.mourinhoBacklinePerSoldier;
      for (const pl of backline) add(pl.id, name, 0, { defending: soldiers, physical: soldiers });
      for (const pl of xi) if (pl.resiliente || pl.martir) add(pl.id, name, SV.mourinhoSoldierBoost);
      break;
    }
    case 'ancelotti':
      // Concorrência Interna: each bench card pushes the weakest starter of its sector.
      for (const reserve of reserves) {
        if (!hasVariant(reserve)) continue;
        const sector = getPositionGroup(reserve.position);
        const target = xi.filter(pl => groupOf(pl) === sector).sort((a, b) => a.overall - b.overall)[0];
        if (target) add(target.id, name, SV.ancelottiBenchPush);
      }
      break;
    case 'zidane': {
      // Galácticos: stars shine brighter together.
      const weight = (pl: Player) => (isStar(pl) ? (pl.idolo ? 2 : 1) : 0);
      const stars = xi.reduce((sum, pl) => sum + weight(pl), 0);
      for (const pl of xi) if (isStar(pl) || pl.rarity === 'gold') add(pl.id, name, (stars - weight(pl)) * SV.zidanePerStar);
      break;
    }
    case 'ferguson': {
      // Cultura Vencedora: a dressing room of winners lifts each of them.
      const isWinner = (pl: Player) => pl.resiliente || pl.mercenario || pl.apostador;
      const winners = squad.filter(isWinner).length;
      for (const pl of xi) if (isWinner(pl)) add(pl.id, name, winners * SV.fergusonPerWinner);
      break;
    }
    case 'luis_enrique': {
      // Tridente: every creator feeds the front line.
      const creators = xi.filter(pl => pl.garcom || pl.padrinho);
      const feed = creators.length * SV.luisEnriquePerCreator;
      for (const pl of xi) if (groupOf(pl) === 'ATT') add(pl.id, name, 0, { pace: feed, shooting: feed });
      for (const pl of creators) add(pl.id, name, SV.luisEnriqueCreatorBoost);
      break;
    }
    case 'tele_santana': {
      // Futebol-Arte: a midfield of different talents.
      const mids = xi.filter(pl => groupOf(pl) === 'MID');
      const variety = distinctFlags(mids) * SV.telePerMidfieldTrait;
      for (const pl of mids) add(pl.id, name, variety);
      break;
    }
    case 'arsene_wenger':
      // Le Professeur: modest cards grow into players.
      for (const pl of xi) if (isHumble(pl)) add(pl.id, name, getEvolutionLevel(pl) * SV.wengerPerLevel);
      break;
    case 'diego_simeone': {
      // Partido a Partido: the warriors lift the whole block.
      const warriors = xi.filter(pl => pl.martir || pl.forasteiro || pl.fragil).length * SV.simeonePerWarrior;
      for (const pl of xi) add(pl.id, name, 0, { defending: warriors, physical: warriors });
      break;
    }
  }
}

export interface MasteryChemistryBreakdown {
  improvisador: number;
  /** Chemistry penalty removed from Forasteiros. */
  forasteiroRelief: number;
  /** Chemistry penalty removed from Fominhas (Fome de Bola). */
  fominhaRelief: number;
  /** Chemistry from Um por Todos when exactly 10 starters carry the trait. */
  todosPorUmTen: number;
  decimoHomem: number;
  vestiarioUnido: number;
}

/** Per-characteristic chemistry deltas from Filosofia, kept separate for accurate UI attribution. */
export function masteryChemistryBreakdown(
  xi: readonly Player[],
  reserves: readonly Player[],
  nodes: ReadonlySet<MasteryNodeId> | undefined,
  positions: { secondary: Record<string, boolean>; outOfPosition: Record<string, boolean> },
): MasteryChemistryBreakdown {
  const result: MasteryChemistryBreakdown = { improvisador: 0, forasteiroRelief: 0, fominhaRelief: 0, todosPorUmTen: 0, decimoHomem: 0, vestiarioUnido: 0 };
  if (!nodes || nodes.size === 0) return result;
  if (hasPrinciple(nodes, 'improvisador') && xi.some(pl => pl.improvisador)) {
    result.improvisador += xi.filter(pl => positions.secondary[pl.id]).length * MASTERY.improvisadorSecondaryExtra
      + xi.filter(pl => positions.outOfPosition[pl.id]).length * MASTERY.improvisadorOopExtra;
  }
  if (hasPrinciple(nodes, 'forasteiro')) for (const f of xi) {
    if (f.forasteiro) result.forasteiroRelief += xi.filter(o => o.id !== f.id && o.nation !== f.nation && !sameClub(o.club, f.club)).length * MASTERY.forasteiroChemRelief;
  }
  if (hasPrinciple(nodes, 'fominha')) for (const f of xi) {
    if (f.fominha) result.fominhaRelief += Math.max(0, f.fominhaGoals ?? 0) * MASTERY.fominhaChemRelief;
  }
  if (hasPrinciple(nodes, 'todosPorUm') && xi.length === 11 && xi.filter(pl => pl.todosPorUm).length === 10) result.todosPorUmTen += MASTERY.todosPorUmTenChem;
  if (hasPrinciple(nodes, 'decimoHomem')) result.decimoHomem += reserves.filter(pl => pl.decimoHomem).length * MASTERY.decimoHomemChemExtra;
  if (nodes.has('vestiario_unido')) result.vestiarioUnido += Math.floor(distinctFlags([...xi, ...reserves]) / MASTERY.vestiarioTypesPerChem);
  return result;
}

/** Total general-chemistry delta, retained for callers that only need the final number. */
export function masteryChemistryBonus(
  xi: readonly Player[],
  reserves: readonly Player[],
  nodes: ReadonlySet<MasteryNodeId> | undefined,
  positions: { secondary: Record<string, boolean>; outOfPosition: Record<string, boolean> },
): number {
  const breakdown = masteryChemistryBreakdown(xi, reserves, nodes, positions);
  return breakdown.improvisador + breakdown.forasteiroRelief + breakdown.fominhaRelief + breakdown.todosPorUmTen + breakdown.decimoHomem + breakdown.vestiarioUnido;
}
