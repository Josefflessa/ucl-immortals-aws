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
  COLECIONADOR_PER_RESERVE, ESTRIBADO_CREDITS_PER_BOOST, AGREGADOR_STAT_BOOST_PER_TRAIT, DESENFREADO_CHEM_PER_BOOST,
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

/** This match so far: the team's goals (who scored, who assisted) and the goals it conceded. */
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

/** Goals scored by `teamId` (own goals carry no scorer) and goals conceded, from the events so far. */
export function masteryLiveFromEvents(teamId: string, events: readonly MatchEvent[]): MasteryLive {
  const goals = events.filter(event => event.type === 'goal');
  return {
    goals: goals.filter(event => event.teamId === teamId).map(event => ({ scorerId: event.playerId, assisterId: event.assisterId })),
    conceded: goals.filter(event => event.teamId !== teamId).length,
  };
}

/** Stable cache key of a live state (only the facts the Filosofia reads). */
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

/** Adds every active node's attribute deltas for this squad (XI first, then reserves). */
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
  const assists = live.filter(goal => goal.assisterId).length;
  const xiIds = new Set(xi.map(player => player.id));
  const byId = new Map(xi.map(player => [player.id, player]));
  const missions = Math.max(0, Math.floor(input.missionsCompleted ?? 0));
  const bets = Math.max(0, Math.floor(input.betsWon ?? 0));

  // ══ Princípios (uma característica cada) ══
  if (p('goleador')) for (const pl of squad) {
    if (pl.goleador) add(pl.id, pName('goleador'), Math.floor(Math.max(0, pl.goleadorGoals ?? 0) / MASTERY.goleadorGoalsPerBoost) - goleadorStatBoost(pl.goleadorGoals), undefined, { trait: 'goleador', forId: pl.id });
  }
  if (p('fominha')) for (const pl of xi) {
    if (pl.fominha) add(pl.id, pName('fominha'), Math.max(0, pl.fominhaGoals ?? 0) * (MASTERY.fominhaBoostPerGoal - 1), undefined, { trait: 'fominha', forId: pl.id });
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
  if (p('arrogante')) for (const pl of squad) {
    if (pl.arrogante) add(pl.id, pName('arrogante'), Math.max(0, pl.arroganteGoals ?? 0) * (MASTERY.arroganteBoostPerGoal - 2), undefined, { trait: 'arrogante', forId: pl.id });
  }
  if (c('vitrine')) for (const a of xi) {
    // Vitrine: assisted goals count half for the Arrogante's penalty on teammates.
    if (!a.arrogante) continue;
    const goals = Math.max(0, a.arroganteGoals ?? 0);
    const counted = Math.max(0, goals - Math.floor(Math.max(0, a.vitrineGoals ?? 0) / 2));
    const relief = arroganteTeamPenalty(goals) - arroganteTeamPenalty(counted);
    if (relief > 0) for (const mate of xi) if (mate.id !== a.id) add(mate.id, cName('vitrine'), relief, undefined,
      { trait: 'arrogante', forId: mate.id, fromId: a.id });
  }
  if (p('coringa') && misplaced > 0) for (const pl of xi) {
    if (pl.coringa) add(pl.id, pName('coringa'), misplaced * MASTERY.coringaExtra, undefined, { trait: 'coringa', forId: pl.id });
  }
  {
    const unbridled = xi.find(pl => pl.desenfreado);
    if (unbridled && (p('desenfreado') || c('rede_passes'))) {
      // Rede de Passes: each assist of the team counts as extra chemistry for the Desenfreado.
      const chem = (teamChemTotal ?? 0) + (c('rede_passes') ? assists * MASTERY.redePassesChemPerAssist : 0);
      const perBoost = p('desenfreado') ? MASTERY.desenfreadoChemPerBoost : DESENFREADO_CHEM_PER_BOOST;
      const extra = Math.floor(Math.max(0, chem - 100) / perBoost) - desenfreadoStatBoost(teamChemTotal);
      for (const mate of xi) add(mate.id, p('desenfreado') ? pName('desenfreado') : cName('rede_passes'), extra,
        undefined, mate.id === unbridled.id ? { trait: 'desenfreado', forId: unbridled.id, fromId: unbridled.id } : undefined);
    }
  }
  for (const pl of xi) {
    if (!pl.poliglota) continue;
    const nations = new Set(squad.filter(o => o.nation !== pl.nation).map(o => o.nation)).size;
    if (p('poliglota')) add(pl.id, pName('poliglota'), Math.floor(nations / MASTERY.poliglotaExtraEvery), undefined, { trait: 'poliglota', forId: pl.id });
    // Rotação: each misplaced starter counts as one more nationality.
    if (c('rotacao')) add(pl.id, cName('rotacao'), misplaced * POLIGLOTA_STAT_BOOST_PER_NATION, undefined,
      { trait: 'poliglota', forId: pl.id, fromId: pl.id });
  }
  if (p('idolo')) for (const idol of xi) {
    if (idol.idolo) for (const mate of xi) if (mate.id !== idol.id && sameClub(mate.club, idol.club)) add(mate.id, pName('idolo'), MASTERY.idoloExtra, undefined,
      { trait: 'idolo', forId: mate.id, fromId: idol.id });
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
      for (const mate of xi) add(mate.id, pName('capitaoNato'), 0, { [stat]: CAPTAIN_BOOST * (MASTERY.capitaoNatoMultiplier - 3) },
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
    for (const agg of xi) {
      if (!agg.agregador) continue;
      for (const mate of xi) {
        add(mate.id, pName('agregador'), fromReserves * AGREGADOR_STAT_BOOST_PER_TRAIT,
          undefined, { trait: 'agregador', forId: mate.id, fromId: agg.id });
        add(mate.id, cName('rotacao'), fromRotation * AGREGADOR_STAT_BOOST_PER_TRAIT, undefined,
          { trait: 'agregador', forId: mate.id, fromId: agg.id });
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
    if (pl.magnata && p('magnata')) add(pl.id, pName('magnata'), Math.min(MASTERY.magnataRelief, MAGNATA_STAT_PENALTY), undefined, { trait: 'magnata', forId: pl.id });
  }

  // ══ Conexões ══
  if (c('terceiro_homem')) {
    const tally = new Map<string, number>();
    for (const goal of live) {
      const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined;
      const assister = goal.assisterId ? byId.get(goal.assisterId) : undefined;
      if (!scorer || !assister || !misplacedIds.has(scorer.id) || !(assister.garcom || assister.padrinho)) continue;
      for (const id of [scorer.id, assister.id]) tally.set(id, (tally.get(id) ?? 0) + MASTERY.terceiroHomemBoost);
    }
    for (const [id, value] of Array.from(tally)) add(id, cName('terceiro_homem'), value);
  }
  if (c('tabela')) {
    const tally = new Map<string, number>();
    for (const goal of live) {
      const scorer = goal.scorerId ? byId.get(goal.scorerId) : undefined;
      const assister = goal.assisterId ? byId.get(goal.assisterId) : undefined;
      if (!scorer || !assister || !(scorer.goleador || scorer.fominha) || !(assister.garcom || assister.padrinho)) continue;
      for (const id of [scorer.id, assister.id]) tally.set(id, (tally.get(id) ?? 0) + MASTERY.tabelaBoost);
    }
    for (const [id, value] of Array.from(tally)) add(id, cName('tabela'), value);
  }
  if (c('fome_coletiva')) {
    const finishes = live.filter(goal => { const s = goal.scorerId ? byId.get(goal.scorerId) : undefined; return !!s && (s.goleador || s.fominha || s.arrogante); }).length;
    for (const pl of xi) if (pl.resiliente || pl.fragil || pl.pipoqueiro) add(pl.id, cName('fome_coletiva'), finishes * MASTERY.fomeColetivaBoost);
  }
  if (c('reacao_imediata') && conceded > 0) {
    for (const pl of xi) if (pl.garcom || pl.padrinho || pl.prodigio) add(pl.id, cName('reacao_imediata'), conceded * MASTERY.reacaoImediataBoost);
  }
  if (c('muro')) {
    const sacrifice = xi.reduce((sum, m) => sum + martirSacrifice(m, xiIds), 0);
    const def = Math.floor(sacrifice / MASTERY.muroMartirPointsPerDef) + Math.floor(xi.filter(pl => pl.resiliente).length / MASTERY.muroResilientesPerDef);
    for (const pl of backline) add(pl.id, cName('muro'), 0, { defending: def });
  }
  if (c('familia') && xi.some(pl => pl.humilde) && xi.some(pl => pl.noe)) {
    const count = xi.filter(pl => !hasVariant(pl)).length + reserves.filter(pl => pl.decimoHomem).length;
    for (const mate of xi) add(mate.id, cName('familia'), Math.floor(count / MASTERY.familiaPlainPerBoost));
  }
  if (c('catimba')) {
    const def = xi.filter(pl => pl.forasteiro).length * MASTERY.catimbaDefPerForasteiro;
    const phy = xi.filter(pl => pl.martir || pl.fragil).length * MASTERY.catimbaPhyPerSacrifice;
    for (const pl of backline) add(pl.id, cName('catimba'), 0, { defending: def, physical: phy });
  }
  if (c('camisa_10')) for (const pl of xi) {
    if (isStar(pl) && (pl.idolo || pl.capitaoNato || pl.arrogante)) add(pl.id, cName('camisa_10'), MASTERY.camisa10Boost);
  }
  if (c('voz_vestiario')) {
    const voices = xi.filter(pl => pl.capitaoNato || pl.mentor).length * MASTERY.vozVestiarioBoost;
    for (const pl of xi) if (pl.resiliente || pl.mercenario || pl.apostador) add(pl.id, cName('voz_vestiario'), voices);
  }
  if (c('elenco_fundo')) {
    const depth = reserves.filter(pl => hasVariant(pl)).length * MASTERY.elencoFundoPerReserve;
    for (const pl of xi) if (pl.resiliente || pl.mercenario || pl.apostador) add(pl.id, cName('elenco_fundo'), depth);
  }
  if (c('joia_rara')) for (const pl of squad) {
    if (isHumble(pl) && (pl.prodigio || pl.lapidador || pl.fragil)) add(pl.id, cName('joia_rara'), getEvolutionLevel(pl) * MASTERY.joiaRaraPerLevel);
  }
  if (c('segunda_chance')) for (const pl of xi) {
    if (isHumble(pl) && (pl.fragil || pl.pipoqueiro || pl.fazTudo)) add(pl.id, cName('segunda_chance'), MASTERY.segundaChanceBoost);
  }

  // ══ Doutrinas ══
  if (d('posse_total')) {
    const flags: readonly Flag[] = ['garcom', 'padrinho', 'mentor', 'coringa', 'improvisador', 'fazTudo', 'desenfreado', 'poliglota', 'agregador'];
    const boost = Math.floor(xi.filter(pl => hasAny(pl, flags)).length / MASTERY.posseTotalPerBoost);
    for (const mate of xi) add(mate.id, dName('posse_total'), boost);
  }
  if (d('asfixia') && live.length > 0) {
    const attackers = xi.filter(pl => hasAny(pl, ATTACK_FLAGS));
    const goalsBy = new Map<string, number>();
    for (const goal of live) if (goal.scorerId && attackers.some(pl => pl.id === goal.scorerId)) goalsBy.set(goal.scorerId, (goalsBy.get(goal.scorerId) ?? 0) + 1);
    const total = Array.from(goalsBy.values()).reduce((a, b) => a + b, 0);
    for (const pl of attackers) add(pl.id, dName('asfixia'), Math.floor((total - (goalsBy.get(pl.id) ?? 0)) / MASTERY.asfixiaGoalsPerBoost));
  }
  if (d('ferrolho')) {
    const flags: readonly Flag[] = ['martir', 'resiliente', 'fragil', 'humilde', 'noe', 'todosPorUm', 'forasteiro', 'capitaoNato'];
    const count = xi.filter(pl => hasAny(pl, flags)).length + reserves.filter(pl => pl.decimoHomem).length;
    for (const pl of backline) add(pl.id, dName('ferrolho'), Math.floor(count / MASTERY.ferrolhoPerBoost));
  }
  if (d('constelacao')) {
    const stars = xi.filter(isStar).length * MASTERY.constelacaoPerStar;
    for (const mate of xi) add(mate.id, dName('constelacao'), stars);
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
  const result: MasteryChemistryBreakdown = { improvisador: 0, forasteiroRelief: 0, decimoHomem: 0, vestiarioUnido: 0 };
  if (!nodes || nodes.size === 0) return result;
  if (hasPrinciple(nodes, 'improvisador') && xi.some(pl => pl.improvisador)) {
    result.improvisador += xi.filter(pl => positions.secondary[pl.id]).length * MASTERY.improvisadorSecondaryExtra
      + xi.filter(pl => positions.outOfPosition[pl.id]).length * MASTERY.improvisadorOopExtra;
  }
  if (hasPrinciple(nodes, 'forasteiro')) for (const f of xi) {
    if (f.forasteiro) result.forasteiroRelief += xi.filter(o => o.id !== f.id && o.nation !== f.nation && !sameClub(o.club, f.club)).length * MASTERY.forasteiroChemRelief;
  }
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
  return breakdown.improvisador + breakdown.forasteiroRelief + breakdown.decimoHomem + breakdown.vestiarioUnido;
}
