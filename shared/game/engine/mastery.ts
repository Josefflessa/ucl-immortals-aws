// 🎓 Filosofia de Jogo — how a coach's school tree acts in the engine.
// Princípios are DELTAS on top of the characteristic's own rule, so the base rules in
// chemistry.ts / attributes.ts stay untouched and the breakdown shows exactly what the coach added.
// Conexões, Doutrinas and Assinaturas read only the squad at kickoff (starters, reserves, rarity,
// position, evolution): nothing here reacts to plays during the match.
// Attribute deltas flow through the team-effect map (computeCharacteristicBoosts); chemistry deltas
// through calculateChemistry; post-match rules through the growth helpers (teamModel/attributes).

import { Player, getPositionGroup, getCompetitionAlbumBonus } from '../gameData';
import type { AttrKey } from '../traits';
import { sameClub } from '../crests';
import {
  MASTERY, PRINCIPLES, CONNECTION_RULES, DOCTRINES, CHARACTERISTIC_LABELS, COACH_SIGNATURE_VALUES as SV, COACH_SIGNATURE_BY_ID,
  activeMasteryNodes, activeCoachSignature, hasPrinciple,
  type CharacteristicKey, type ConnectionSector, type DoctrineId, type MasteryNodeId, type CoachMasteryBook,
} from '../coachMastery';
import { padrinhoGodchildId, MAX_RESERVE_PLAYERS } from './teamModel';
import { naturalPositionFit, getEvolutionLevel } from './attributes';
import { CAPTAIN_BOOST } from './strength';
import {
  goleadorStatBoost, arroganteTeamPenalty, desenfreadoStatBoost, estribadoStatBoost, martirDistributionLimit,
  hasVariant, VARIANT_FLAGS, AGREGADOR_STAT_BOOST_PER_TRAIT, idoloSourceForTarget, ARROGANTE_GOALS_PER_PENALTY,
  PACIENTE_FREE_STARTS, pacienteStatBoost, pacienteChemBonus, minimalistaStatBoost,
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

export interface MasteryInput {
  nodes: ReadonlySet<MasteryNodeId>;
  /** Coach whose Assinatura is active (Técnico Prime). */
  signature?: string;
  coachId: string;
  formationId?: string;
  captainId?: string;
  credits?: number;
  situation?: MasterySituation;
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
}

/** Filosofia context of a team, or undefined when nothing is active (bots, teams without a tree). */
export function teamMasteryInput(team: MasteryTeamLike, extra: { situation?: MasterySituation } = {}): MasteryInput | undefined {
  const nodes = activeMasteryNodes(team);
  const signature = activeCoachSignature(team)?.coachId;
  if (nodes.size === 0 && !signature) return undefined;
  return {
    nodes, signature, coachId: team.coachId, formationId: team.formationId, captainId: team.captain, credits: team.credits, ...extra,
  };
}

type Flag = (typeof VARIANT_FLAGS)[number];
const SPECIAL_KEYS = Object.keys(CHARACTERISTIC_LABELS) as CharacteristicKey[];
const hasTrait = (player: Player, key: string) => !!(player as unknown as Record<string, unknown>)[key];
const hasAnyTrait = (player: Player, keys: readonly string[]) => keys.some(key => hasTrait(player, key));
/** Whether the card carries any of the 32 active special characteristics. */
const isSpecial = (player: Player) => hasAnyTrait(player, SPECIAL_KEYS);
const distinctTraits = (players: readonly Player[], keys: readonly string[]) => keys.filter(key => players.some(player => hasTrait(player, key))).length;
const isStar = (player: Player) => player.rarity === 'legendary' || player.rarity === 'immortal';
const isHumble = (player: Player) => player.rarity === 'bronze' || player.rarity === 'silver';
const SECTOR_GROUPS: Record<ConnectionSector, readonly string[]> = { defense: ['GK', 'DEF'], midAttack: ['MID', 'ATT'], attack: ['ATT'] };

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
  return VARIANT_FLAGS.filter(flag => players.some(player => (player as unknown as Record<string, unknown>)[flag as Flag])).length;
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
  const pName = (key: CharacteristicKey) => PRINCIPLES[key].name;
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
  const groupById = new Map(xi.map((player, index) => [player.id, getPositionGroup(roleOf(index, player))]));
  const groupOf = (player: Player) => groupById.get(player.id) ?? getPositionGroup(player.position);
  const backline = xi.filter(player => SECTOR_GROUPS.defense.includes(groupOf(player)));
  const xiIds = new Set(xi.map(player => player.id));

  // ══ Princípios (uma característica cada) ══
  if (p('goleador')) for (const pl of squad) {
    if (pl.goleador) add(pl.id, pName('goleador'), Math.floor(Math.max(0, pl.goleadorGoals ?? 0) / MASTERY.goleadorGoalsPerBoost) - goleadorStatBoost(pl.goleadorGoals), undefined, { trait: 'goleador', forId: pl.id });
  }
  if (p('garcom')) for (const pl of squad) {
    if (pl.garcom) add(pl.id, pName('garcom'), Math.floor(Math.max(0, pl.garcomAssists ?? 0) / MASTERY.garcomExtraEvery), undefined,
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
  if (p('arrogante')) for (const a of xi) {
    if (!a.arrogante) continue;
    const relief = arroganteTeamPenalty(a.arroganteGoals) - arroganteTeamPenalty(a.arroganteGoals, MASTERY.arroganteGoalsPerPenalty);
    if (relief > 0) for (const mate of xi) if (mate.id !== a.id) add(mate.id, pName('arrogante'), relief, undefined,
      { trait: 'arrogante', forId: mate.id, fromId: a.id });
  }
  if (p('coringa') && misplaced > 0) for (const pl of xi) {
    if (pl.coringa) add(pl.id, pName('coringa'), misplaced * MASTERY.coringaExtra, undefined, { trait: 'coringa', forId: pl.id });
  }
  {
    const unbridled = xi.find(pl => pl.desenfreado);
    if (unbridled && p('desenfreado')) {
      const extra = Math.floor(Math.max(0, (teamChemTotal ?? 0) - 100) / MASTERY.desenfreadoChemPerBoost) - desenfreadoStatBoost(teamChemTotal);
      for (const mate of xi) add(mate.id, pName('desenfreado'), extra,
        undefined, mate.id === unbridled.id ? { trait: 'desenfreado', forId: unbridled.id, fromId: unbridled.id } : undefined);
    }
  }
  if (p('poliglota')) for (const pl of xi) {
    if (!pl.poliglota) continue;
    const nations = new Set(squad.filter(o => o.nation !== pl.nation).map(o => o.nation)).size;
    add(pl.id, pName('poliglota'), Math.floor(nations / MASTERY.poliglotaExtraEvery), undefined, { trait: 'poliglota', forId: pl.id });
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
  if (p('colecionador')) for (const pl of xi) {
    if (pl.colecionador) add(pl.id, pName('colecionador'), Math.floor(reserves.length / MASTERY.colecionadorExtraEvery), undefined, { trait: 'colecionador', forId: pl.id });
  }
  if (p('humilde') && xi.some(pl => pl.humilde)) {
    const humble = Math.floor(xi.filter(isHumble).length / MASTERY.humildeExtraEvery);
    const source = xi.find(pl => pl.humilde)!;
    for (const mate of xi) add(mate.id, pName('humilde'), humble,
      undefined, { trait: 'humilde', forId: mate.id, fromId: source.id });
  }
  if (p('agregador') && xi.some(pl => pl.agregador)) {
    const fromReserves = Math.floor((distinctFlags(squad) - distinctFlags(xi)) / MASTERY.agregadorReserveTypesPerBoost);
    for (const agregador of xi.filter(pl => pl.agregador)) {
      for (const mate of xi) {
        add(mate.id, pName('agregador'), fromReserves * AGREGADOR_STAT_BOOST_PER_TRAIT,
          undefined, { trait: 'agregador', forId: mate.id, fromId: agregador.id });
      }
    }
  }
  if (p('sintonia')) {
    const sources = xi.filter(pl => pl.sintonia);
    if (sources.length) {
      const largest = Math.max(0, ...VARIANT_FLAGS.filter(flag => flag !== 'sintonia').map(flag => xi.filter(pl => pl[flag]).length));
      const extra = Math.floor(largest / MASTERY.sintoniaExtraEvery);
      for (const source of sources) for (const mate of xi) add(mate.id, pName('sintonia'), extra,
        undefined, { trait: 'sintonia', forId: mate.id, fromId: source.id });
    }
  }
  if (p('linhagem')) {
    const seen = new Set<string>();
    for (const source of xi.filter(pl => pl.linhagem)) {
      if (seen.has(source.rarity)) continue;
      seen.add(source.rarity);
      const extra = Math.floor(xi.filter(pl => pl.rarity === source.rarity).length / MASTERY.linhagemExtraEvery);
      for (const mate of xi) add(mate.id, pName('linhagem'), extra,
        undefined, { trait: 'linhagem', forId: mate.id, fromId: source.id });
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
  // 🧘 Maturação: o bônus do Paciente começa 3 titularidades antes. 🦺 Aquecimento: +1 por partida no banco.
  // 🪑 Menos é Mais: +1 por vaga vazia no banco para o Minimalista titular.
  if (p('paciente')) for (const pl of squad) {
    if (pl.paciente) add(pl.id, pName('paciente'), pacienteStatBoost(pl.pacienteStarts, PACIENTE_FREE_STARTS - MASTERY.pacienteFreeStartsRelief) - pacienteStatBoost(pl.pacienteStarts), undefined, { trait: 'paciente', forId: pl.id });
  }
  if (p('encostado')) for (const pl of squad) {
    if (pl.encostado) add(pl.id, pName('encostado'), Math.max(0, Math.floor(pl.encostadoBenchGames ?? 0)) * MASTERY.encostadoExtra, undefined, { trait: 'encostado', forId: pl.id });
  }
  if (p('minimalista')) {
    const emptySlots = minimalistaStatBoost(reserves.length, MAX_RESERVE_PLAYERS, 1)
    for (const pl of xi) if (pl.minimalista) add(pl.id, pName('minimalista'), emptySlots * MASTERY.minimalistaExtra, undefined, { trait: 'minimalista', forId: pl.id });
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
    if (pl.mercenario && p('mercenario')) add(pl.id, pName('mercenario'), Math.max(0, Math.floor(pl.mercenarioMissions ?? 0)) * MASTERY.mercenarioExtra, undefined, { trait: 'mercenario', forId: pl.id });
    if (pl.apostador && p('apostador')) add(pl.id, pName('apostador'), Math.max(0, Math.floor(pl.apostadorWins ?? 0)) * MASTERY.apostadorExtra, undefined, { trait: 'apostador', forId: pl.id });
    if (pl.estribado && p('estribado')) {
      const credits = Math.max(0, input.credits ?? 0);
      add(pl.id, pName('estribado'), Math.floor(credits / MASTERY.estribadoCreditsPerBoost) - estribadoStatBoost(credits),
        undefined, { trait: 'estribado', forId: pl.id, fromId: pl.id });
    }
  }

  // ══ Conexões: ligam dois pilares e exigem um titular em cada um ══
  for (const rule of Object.values(CONNECTION_RULES)) {
    if (!input.nodes.has(rule.id)) continue;
    const { spec } = rule;
    const inA = xi.filter(pl => hasAnyTrait(pl, rule.a.principles));
    const inB = xi.filter(pl => hasAnyTrait(pl, rule.b.principles));
    const members = xi.filter(pl => hasAnyTrait(pl, rule.traits));
    if (inA.length === 0 || inB.length === 0 || members.length < 2) continue;
    switch (spec.form) {
      case 'ponte': {
        const amount = MASTERY.ponteBase + Math.max(0, members.length - 2) * MASTERY.ponteExtraPerHolder;
        for (const member of members) add(member.id, spec.name, amount + (spec.outOfPosition && misplacedIds.has(member.id) ? MASTERY.ponteOutOfPosition : 0));
        break;
      }
      case 'heranca': {
        const [giverSide, receiverSide] = spec.giver === 0 ? [rule.a, rule.b] : [rule.b, rule.a];
        const givers = xi.filter(pl => hasAnyTrait(pl, giverSide.principles));
        for (const receiver of xi.filter(pl => hasAnyTrait(pl, receiverSide.principles))) {
          add(receiver.id, spec.name, givers.filter(giver => giver.id !== receiver.id).length * MASTERY.herancaPerGiver);
        }
        break;
      }
      case 'setor': {
        const rate = spec.sector === 'attack' ? MASTERY.setorAttackPerHolder : MASTERY.setorPerHolder;
        for (const pl of xi) if (SECTOR_GROUPS[spec.sector].includes(groupOf(pl))) add(pl.id, spec.name, members.length * rate);
        break;
      }
      case 'banco': {
        const depth = reserves.filter(isSpecial).length * MASTERY.bancoPerReserve;
        for (const member of members) add(member.id, spec.name, depth);
        break;
      }
      case 'elite':
        for (const member of members) add(member.id, spec.name, isStar(member) ? MASTERY.eliteTop : member.rarity === 'gold' ? MASTERY.eliteGold : 0);
        break;
      case 'carreira':
        for (const pl of squad) if (isHumble(pl)) add(pl.id, spec.name, getEvolutionLevel(pl) * MASTERY.carreiraPerLevel);
        break;
      case 'fixo':
        for (const pl of xi) if (isHumble(pl)) add(pl.id, spec.name, MASTERY.fixoBoost);
        break;
    }
  }

  // ══ Doutrinas: a identidade da Escola, sobre os titulares com característica especial dela ══
  const doctrineHolders = (id: DoctrineId) => xi.filter(pl => hasAnyTrait(pl, DOCTRINES[id].tags));
  const doctrine = (id: DoctrineId) => (input.nodes.has(id) ? DOCTRINES[id] : undefined);
  const posseTotal = doctrine('posse_total');
  if (posseTotal) {
    const boost = Math.floor(doctrineHolders('posse_total').length / MASTERY.posseTotalHoldersPerBoost);
    for (const pl of xi) add(pl.id, posseTotal.name, boost);
  }
  const asfixia = doctrine('asfixia');
  if (asfixia) {
    const boost = doctrineHolders('asfixia').length * MASTERY.asfixiaPerHolder;
    for (const pl of xi) if (SECTOR_GROUPS.midAttack.includes(groupOf(pl))) add(pl.id, asfixia.name, boost);
  }
  const ferrolho = doctrine('ferrolho');
  if (ferrolho) {
    const boost = (doctrineHolders('ferrolho').length + reserves.filter(pl => pl.decimoHomem).length) * MASTERY.ferrolhoPerHolder;
    for (const pl of backline) add(pl.id, ferrolho.name, boost);
  }
  const constelacao = doctrine('constelacao');
  if (constelacao) {
    const eligible = (pl: Player) => hasAnyTrait(pl, constelacao.tags);
    const boost = xi.filter(pl => isStar(pl) && eligible(pl)).length * MASTERY.constelacaoPerStar
      + xi.filter(pl => pl.rarity === 'gold' && eligible(pl)).length * MASTERY.constelacaoPerGold;
    for (const pl of xi) add(pl.id, constelacao.name, boost);
  }
  const vestiario = doctrine('vestiario_unido');
  if (vestiario) {
    const boost = Math.floor(distinctTraits(squad, vestiario.tags) / MASTERY.vestiarioTypesPerBoost);
    for (const pl of xi) add(pl.id, vestiario.name, boost);
  }
  const celeiro = doctrine('celeiro');
  if (celeiro) {
    const boost = doctrineHolders('celeiro').length * MASTERY.celeiroPerHolder;
    for (const pl of xi) if (isHumble(pl)) add(pl.id, celeiro.name, boost);
  }
  const dinastia = doctrine('dinastia');
  if (dinastia) {
    const count = doctrineHolders('dinastia').length;
    const boost = Math.floor(count / MASTERY.dinastiaHoldersPerBoost);
    for (const pl of xi) add(pl.id, dinastia.name, boost);
    const captain = captainOf(xi, input.captainId);
    if (captain) add(captain.id, dinastia.name, count * MASTERY.dinastiaCaptainPerHolder);
  }
  const vertical = doctrine('ataque_vertical');
  if (vertical) {
    const boost = doctrineHolders('ataque_vertical').length * MASTERY.verticalAttackPerHolder;
    for (const pl of xi) if (groupOf(pl) === 'ATT') add(pl.id, vertical.name, boost);
  }
  const futebolArte = doctrine('futebol_arte');
  if (futebolArte) {
    const holders = doctrineHolders('futebol_arte');
    const rest = Math.floor(holders.length / MASTERY.futebolArteRestPerHolders);
    for (const pl of xi) add(pl.id, futebolArte.name, holders.includes(pl) ? (holders.length - 1) * MASTERY.futebolArteHolderPerOther : rest);
  }
  const cholismo = doctrine('cholismo');
  if (cholismo) {
    const holders = doctrineHolders('cholismo');
    const defense = Math.floor(holders.length / MASTERY.cholismoDefensePerHolders);
    for (const pl of xi) add(pl.id, cholismo.name, (holders.includes(pl) ? (holders.length - 1) * MASTERY.cholismoHolderPerOther : 0)
      + (SECTOR_GROUPS.defense.includes(groupOf(pl)) ? defense : 0));
  }

  // ══ Assinatura do técnico (Técnico Prime): vale o tempo todo ══
  const signature = input.signature ? COACH_SIGNATURE_BY_ID.get(input.signature) : undefined;
  if (!signature) return;
  const name = signature.name;
  const inLines = (pl: Player, groups: readonly string[]) => groups.includes(groupOf(pl));
  switch (signature.coachId) {
    case 'guardiola': {
      // Jogo de Posição: versatility is the plan, not a patch.
      const away = xi.filter(pl => misplacedIds.has(pl.id));
      const team = away.length * SV.guardiolaTeamPerOutOfPosition;
      for (const pl of away) add(pl.id, name, SV.guardiolaOutOfPositionBoost);
      for (const pl of xi) add(pl.id, name, 0, { passing: team, vision: team });
      break;
    }
    case 'klopp': {
      // Heavy Metal: the finishers set the tempo for everyone.
      const strikers = xi.filter(pl => pl.goleador || pl.fominha || pl.arrogante);
      const tempo = strikers.length * SV.kloppTeamPerStriker;
      for (const pl of xi) add(pl.id, name, 0, { pace: tempo, physical: tempo });
      for (const pl of strikers) add(pl.id, name, SV.kloppStrikerBoost);
      break;
    }
    case 'mourinho': {
      // Nós Contra Eles: the siege squad closes the box.
      const soldiers = xi.filter(pl => pl.resiliente || pl.martir || pl.forasteiro);
      const wall = soldiers.length * SV.mourinhoBacklinePerSoldier;
      for (const pl of backline) add(pl.id, name, 0, { defending: wall, physical: wall });
      for (const pl of soldiers) add(pl.id, name, SV.mourinhoSoldierBoost);
      break;
    }
    case 'ancelotti': {
      // Concorrência Interna: each bench card pushes a different starter of its sector, weakest first.
      const weakestFirst = new Map<string, Player[]>();
      const pushed = new Map<string, number>();
      const bench = reserves.filter(isSpecial);
      for (const reserve of bench) {
        const sector = getPositionGroup(reserve.position);
        if (!weakestFirst.has(sector)) weakestFirst.set(sector, xi.filter(pl => groupOf(pl) === sector).sort((a, b) => a.overall - b.overall));
        const line = weakestFirst.get(sector)!;
        if (line.length === 0) continue;
        const turn = pushed.get(sector) ?? 0;
        pushed.set(sector, turn + 1);
        add(line[turn % line.length].id, name, SV.ancelottiBenchPush);
      }
      const team = Math.floor(bench.length / SV.ancelottiBenchPerTeamPoint);
      for (const pl of xi) add(pl.id, name, team);
      break;
    }
    case 'zidane': {
      // Galácticos: stars shine brighter together.
      const stars = xi.filter(isStar).length;
      for (const pl of xi) {
        if (isStar(pl) || pl.rarity === 'gold') add(pl.id, name, SV.zidaneStarBoost + (stars - (isStar(pl) ? 1 : 0)) * SV.zidanePerStar);
      }
      break;
    }
    case 'ferguson': {
      // Cultura Vencedora: a dressing room of winners lifts each of them.
      const isWinner = (pl: Player) => pl.resiliente || pl.mercenario || pl.apostador;
      const team = squad.filter(isWinner).length * SV.fergusonPerWinner;
      for (const pl of xi) add(pl.id, name, team + (isWinner(pl) ? SV.fergusonWinnerBoost : 0));
      break;
    }
    case 'luis_enrique': {
      // Tridente: every creator feeds the front players.
      const creators = xi.filter(pl => pl.garcom || pl.padrinho);
      const feed = creators.length * SV.luisEnriquePerCreator;
      for (const pl of xi) if (inLines(pl, SECTOR_GROUPS.midAttack)) add(pl.id, name, 0, { pace: feed, shooting: feed });
      for (const pl of creators) add(pl.id, name, SV.luisEnriqueCreatorBoost);
      break;
    }
    case 'tele_santana': {
      // Futebol-Arte: a midfield of different talents.
      const mids = xi.filter(pl => groupOf(pl) === 'MID');
      const variety = distinctTraits(mids, SPECIAL_KEYS);
      for (const pl of mids) add(pl.id, name, variety * SV.telePerMidfieldTrait);
      for (const pl of xi) if (groupOf(pl) === 'ATT') add(pl.id, name, variety * SV.teleAttackPerMidfieldTrait);
      break;
    }
    case 'arsene_wenger':
      // Le Professeur: modest cards grow into players.
      for (const pl of xi) if (isHumble(pl)) add(pl.id, name, SV.wengerHumbleBoost + getEvolutionLevel(pl) * SV.wengerPerLevel);
      break;
    case 'diego_simeone': {
      // Partido a Partido: the warriors lift the whole block.
      const warriors = xi.filter(pl => pl.martir || pl.forasteiro || pl.fragil);
      const block = warriors.length * SV.simeonePerWarrior;
      for (const pl of xi) add(pl.id, name, 0, { defending: block, physical: block });
      for (const pl of warriors) add(pl.id, name, SV.simeoneWarriorBoost);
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
  /** Extra chemistry from Paciente's Maturação (the bonus starts earlier). */
  paciente: number;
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
  const result: MasteryChemistryBreakdown = { improvisador: 0, forasteiroRelief: 0, fominhaRelief: 0, paciente: 0, todosPorUmTen: 0, decimoHomem: 0, vestiarioUnido: 0 };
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
  if (hasPrinciple(nodes, 'paciente')) for (const pl of xi) {
    if (pl.paciente) result.paciente += pacienteChemBonus(pl.pacienteStarts, PACIENTE_FREE_STARTS - MASTERY.pacienteFreeStartsRelief) - pacienteChemBonus(pl.pacienteStarts);
  }
  if (hasPrinciple(nodes, 'todosPorUm') && xi.length === 11 && xi.filter(pl => pl.todosPorUm).length === 10) result.todosPorUmTen += MASTERY.todosPorUmTenChem;
  if (hasPrinciple(nodes, 'decimoHomem')) result.decimoHomem += reserves.filter(pl => pl.decimoHomem).length * MASTERY.decimoHomemChemExtra;
  if (nodes.has('vestiario_unido')) result.vestiarioUnido += Math.floor(distinctTraits([...xi, ...reserves], DOCTRINES.vestiario_unido.tags) / MASTERY.vestiarioTypesPerChem);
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
  return breakdown.improvisador + breakdown.forasteiroRelief + breakdown.fominhaRelief + breakdown.paciente + breakdown.todosPorUmTen + breakdown.decimoHomem + breakdown.vestiarioUnido;
}
