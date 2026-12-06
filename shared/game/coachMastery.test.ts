import { describe, expect, it } from 'vitest';
import {
  applyApostadorWins, applyMatchStatGrowth, applyMercenarioProgress, applyPostMatchCardProgress, calculateChemistry,
  CAPTAIN_BOOST, computeCharacteristicBoosts, DECIMO_HOMEM_CHEM_BONUS, generateBotTeam, MAX_RESERVE_PLAYERS, PACIENTE_CHEM_PER_START, PACIENTE_STAT_BOOST_PER_START, midiaticoCredits, positionFit, statKey, stampMatchStartingLineups, stripVariant,
  type MatchEvent, type MatchResult, type PlayerCard, type Team,
} from './gameEngine';
import { COACHES, FORMATIONS, getPositionGroup } from './gameData';
import { COMPETITION_FORMAT_PRESETS } from './competition';
import { VARIANT_FLAGS } from './engine/draft';
import {
  CHARACTERISTIC_LABELS, COACH_SIGNATURE_VALUES, CONNECTION_COST, MASTERY_RESET_COST, PHILOSOPHY_REFERENCE_GAMES, expectedCampaignGames, philosophyPoints, philosophyScaleFor, DOCTRINE_COST, MASTERY, PRINCIPLE_COSTS, SCHOOLS, activeCoachSignature, canBuyMasteryNode,
  coachMasteryOf, masterySpentCredits, sanitizeCoachMasteryBook, schoolOf, schoolTree, validateMasteryAllocation,
  type MasteryNodeId, type SchoolId,
} from './coachMastery';
import { changeCoach, evolveCoachPrime, resetMastery, setMatchPlan, setPlayStyle, unlockMasteryNode, type PlayerSeat } from './seatRules';
import { teamMasteryInput } from './engine/mastery';
import { coachPrimeAllowed, createStandardRules, defaultTacticFor, philosophyRuleFor, tacticAllowed } from './ruleset';
import { shopItemCost } from './shop';
import { MIDIATICO_CREDITS_PER_GOAL, garcomStatBoost } from './engine/draft';
import { seededRandom, withRandomSource } from './random';

/** One coach per school, so each test reads like the school it exercises. */
const COACH_OF: Record<SchoolId, string> = {
  posse: 'guardiola', pressao: 'klopp', ferrolho: 'mourinho', galactica: 'zidane', gestao: 'ancelotti', formacao: 'arsene_wenger',
  dinastia: 'ferguson', verticalidade: 'luis_enrique', futebol_arte: 'tele_santana', cholismo: 'diego_simeone',
};

function plainTeam(school: SchoolId = 'posse'): Team {
  const team = withRandomSource(seededRandom(0xC0AC), () => generateBotTeam('Filosofia FC', 0.7));
  return { ...team, isBot: false, coachId: COACH_OF[school], players: team.players.map(player => stripVariant(player)) };
}
const withCard = (team: Team, index: number, patch: Partial<PlayerCard>): Team =>
  ({ ...team, players: team.players.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
const withNodes = (team: Team, nodes: MasteryNodeId[]): Team => ({
  ...team,
  coachMastery: { [team.coachId]: { nodes, schoolId: schoolOf(team.coachId).id } },
});
const roles = (team: Team) => FORMATIONS.find(f => f.id === team.formationId)!.positions.map(p => p.role);
const boosts = (team: Team) =>
  computeCharacteristicBoosts(team.players, team.totalChemistry, roles(team), teamMasteryInput(team));
const masteryOf = (map: ReturnType<typeof boosts>, id: string) =>
  (map[id]?.sources ?? []).filter(source => source.type === 'maestria').reduce((sum, source) => sum + source.flatAll, 0);

function result(team: Team, homeGoals: number, awayGoals: number, events: MatchEvent[] = []): MatchResult {
  const playerStats = Object.fromEntries(team.players.map(p => [statKey(team.id, p.id), { goals: 0, assists: 0 }]));
  for (const event of events) {
    if (event.type !== 'goal' || event.teamId !== team.id) continue;
    if (event.playerId) playerStats[statKey(team.id, event.playerId)].goals++;
    if (event.assisterId) playerStats[statKey(team.id, event.assisterId)].assists++;
  }
  return stampMatchStartingLineups({
    homeTeamId: team.id, awayTeamId: 'rival', homeGoals, awayGoals, playerStats, events,
    startingLineups: { home: team.players.slice(0, 11).map(p => p.id), away: [] },
  } as unknown as MatchResult, team, { ...team, id: 'rival' });
}
const goal = (team: Team, scorer: number, assister: number, minute = 10): MatchEvent =>
  ({ minute, type: 'goal', description: '', teamId: team.id, playerId: team.players[scorer].id, assisterId: team.players[assister].id });

describe('Escolas', () => {
  it('every coach teaches a school and every active characteristic is a Princípio of some school', () => {
    for (const coach of COACHES) expect(SCHOOLS[coach.school]).toBeDefined();
    const taught = new Set(Object.values(SCHOOLS).flatMap(school => school.pillars.flatMap(pillar => pillar.principles)));
    for (const key of Object.keys(CHARACTERISTIC_LABELS).filter(key => key !== 'fazTudo')) expect(taught.has(key as never)).toBe(true);
    expect(taught.has('fazTudo')).toBe(false);
    for (const key of Object.keys(CHARACTERISTIC_LABELS)) expect(VARIANT_FLAGS as readonly string[]).toContain(key);
  });

  it('each school has 3 pillars × 3 distinct Princípios, 3 Conexões and 1 Doutrina, priced in pontos de filosofia', () => {
    for (const id of Object.keys(SCHOOLS) as SchoolId[]) {
      const tree = schoolTree(id);
      const principles = tree.filter(node => node.kind === 'principle');
      expect(new Set(principles.map(node => node.id)).size).toBe(9);
      expect(principles.map(node => node.cost)).toEqual([0, 1, 2].flatMap(() => [...PRINCIPLE_COSTS]));
      expect(tree.filter(node => node.kind === 'connection').map(node => node.cost)).toEqual([CONNECTION_COST, CONNECTION_COST, CONNECTION_COST]);
      expect(tree.filter(node => node.kind === 'doctrine').map(node => node.cost)).toEqual([DOCTRINE_COST]);
      expect(masterySpentCredits(id, tree.map(node => node.id))).toBe(3 * (1 + 2 + 3) + 3 * 3 + 5);
    }
  });

  it('every coach has a distinct philosophy tree', () => {
    expect(new Set(COACHES.map(coach => schoolOf(coach.id).id)).size).toBe(COACHES.length);
  });
});

describe('purchase order', () => {
  it('Princípios follow the pillar, Conexões need the two pillars started, the Doutrina needs 2 Conexões', () => {
    // Pressão: Finalização [goleador, fominha, arrogante], Transição [garcom, padrinho, prodigio].
    expect(canBuyMasteryNode('pressao', [], 'p_fominha', 1000)).toEqual({ ok: false, error: 'missing_prerequisite' });
    expect(canBuyMasteryNode('pressao', ['p_goleador'], 'p_fominha', 1000)).toEqual({ ok: true });
    expect(canBuyMasteryNode('pressao', ['p_goleador'], 'p_fominha', 1)).toEqual({ ok: false, error: 'not_enough_points' });
    expect(canBuyMasteryNode('pressao', ['p_goleador'], 'tabela', 1000)).toEqual({ ok: false, error: 'missing_prerequisite' });
    expect(canBuyMasteryNode('pressao', ['p_goleador', 'p_garcom'], 'tabela', 1000)).toEqual({ ok: true });
    expect(canBuyMasteryNode('pressao', ['p_goleador', 'p_garcom', 'tabela'], 'asfixia', 1000)).toEqual({ ok: false, error: 'missing_prerequisite' });
    const two: MasteryNodeId[] = ['p_goleador', 'p_garcom', 'p_resiliente', 'tabela', 'fome_coletiva'];
    expect(canBuyMasteryNode('pressao', two, 'asfixia', 1000)).toEqual({ ok: true });
  });

  it('rejects nodes of another school and cleans a loaded save per coach', () => {
    expect(canBuyMasteryNode('pressao', [], 'p_coringa', 1000)).toEqual({ ok: false, error: 'unknown_node' });
    expect(validateMasteryAllocation('posse', ['nope'])).toEqual({ ok: false, error: 'unknown_node' });
    expect(sanitizeCoachMasteryBook({ guardiola: { nodes: ['p_garcom'] }, fake: { nodes: [] }, klopp: { nodes: ['p_coringa'] } }))
      .toEqual({ guardiola: { nodes: ['p_garcom'], schoolId: 'posse' }, klopp: { nodes: [], schoolId: 'pressao' } });
  });
});

describe('pontos de filosofia', () => {
  const seat = (team: Team, points: number): PlayerSeat => ({
    team, points, pendingPack: null, pendingPackReveal: null, pendingUniquePack: null,
  } as PlayerSeat);
  const open = { shopOpen: true, roundKey: 'L1' };

  it('each match is worth 1 point and a win 2, once per match, only for human teams', () => {
    const team = plainTeam();
    const won = applyPostMatchCardProgress(team, result(team, 2, 0), 'L1');
    expect(philosophyPoints(won).earned).toBe(2);
    const lost = applyPostMatchCardProgress(won, result(won, 0, 1), 'L2');
    expect(philosophyPoints(lost).earned).toBe(3);
    expect(philosophyPoints(applyPostMatchCardProgress(lost, result(lost, 0, 1), 'L2')).earned).toBe(3);
    expect(applyPostMatchCardProgress({ ...team, isBot: true }, result(team, 2, 0), 'L1').philosophyRaw).toBeUndefined();
  });

  it('the format scale makes a full campaign worth about the same in every format', () => {
    const presets = COMPETITION_FORMAT_PRESETS;
    expect(philosophyScaleFor(presets.league_knockout.format)).toBe(1);
    expect(philosophyScaleFor(presets.league.format)).toBeLessThan(1);
    expect(philosophyScaleFor(presets.knockout.format)).toBeGreaterThan(1);
    for (const preset of Object.values(presets)) {
      const fullRun = expectedCampaignGames(preset.format) * philosophyScaleFor(preset.format);
      expect(Math.abs(fullRun - PHILOSOPHY_REFERENCE_GAMES)).toBeLessThan(1);
    }
    // 3 wins in a long league count less than 3 wins in a short knockout.
    const team = { ...plainTeam(), philosophyRaw: 6 };
    expect(philosophyPoints({ ...team, philosophyScale: philosophyScaleFor(presets.league.format) }).earned)
      .toBeLessThan(philosophyPoints({ ...team, philosophyScale: philosophyScaleFor(presets.knockout.format) }).earned);
  });

  it('em competição personalizada, os pontos por partida e por vitória vêm das regras, e a filosofia desligada não rende nem compra', () => {
    const team = { ...plainTeam('posse'), philosophyRule: { match: 3, win: 7 } };
    const won = applyPostMatchCardProgress(team, result(team, 2, 0), 'L1');
    expect(philosophyPoints(won).earned).toBe(7);
    expect(philosophyPoints(applyPostMatchCardProgress(won, result(won, 0, 1), 'L2')).earned).toBe(10);
    const off = createStandardRules();
    off.build.philosophy = false;
    expect(philosophyRuleFor(off)).toEqual({ match: 0, win: 0 });
    expect(philosophyRuleFor(null)).toBeUndefined();
    const dead = { ...plainTeam('posse'), philosophyRaw: 9, philosophyRule: philosophyRuleFor(off) };
    expect(applyPostMatchCardProgress(dead, result(dead, 2, 0), 'L1').philosophyRaw).toBe(9);
    // Mesmo com pontos de sobra, comprar e resetar a árvore são recusados.
    expect(unlockMasteryNode(seat(dead, 500), { ...open, rules: off }, 'p_garcom').ok).toBe(false);
    expect(resetMastery(seat({ ...dead, coachMastery: { guardiola: { nodes: ['p_garcom'], schoolId: 'posse' } } }, 500), { ...open, rules: off }).ok).toBe(false);
    // Ligada nas regras, compra normalmente.
    expect(unlockMasteryNode(seat(dead, 500), { ...open, rules: createStandardRules() }, 'p_garcom').ok).toBe(true);
  });

  it('em competição personalizada, só as táticas liberadas valem no time e no plano da partida, e o Prime pode ser desligado', () => {
    const rules = createStandardRules();
    rules.build.tactics = ['possession', 'defensive', 'counter'];
    expect(defaultTacticFor(rules)).toBe('possession');
    expect(tacticAllowed(rules, 'balanced')).toBe(false);
    expect(defaultTacticFor(createStandardRules())).toBe('balanced');
    const team = { ...plainTeam('posse'), playStyle: 'possession' };
    expect(setPlayStyle(seat(team, 0), 'defensive', rules).ok).toBe(true);
    expect(setPlayStyle(seat(team, 0), 'high_press', rules).ok).toBe(false);
    expect(setPlayStyle(seat(team, 0), 'high_press', null).ok).toBe(true);
    // Quem já está numa tática que deixou de valer pode ficar nela (como nas formações), mas não escolher outra bloqueada.
    expect(setPlayStyle(seat({ ...team, playStyle: 'balanced' }, 0), 'balanced', rules).ok).toBe(true);
    const planWith = (action: string) => ({ triggers: [{ id: 'a', condition: 'losing', minute: 60, action }] });
    expect(setMatchPlan(seat(team, 0), planWith('counter'), rules).ok).toBe(true);
    expect(setMatchPlan(seat(team, 0), planWith('all_out_attack'), rules).ok).toBe(false);
    expect(setMatchPlan(seat(team, 0), planWith('all_out_attack'), null).ok).toBe(true);
    // Prime desligado: nem com 5 vitórias e créditos.
    const noPrime = createStandardRules();
    noPrime.build.coachPrime = false;
    expect(evolveCoachPrime(seat(team, 900), { ...open, rules: noPrime }, 5).ok).toBe(false);
    expect(evolveCoachPrime(seat(team, 900), { ...open, rules: createStandardRules() }, 5).ok).toBe(true);
    expect(coachPrimeAllowed(noPrime)).toBe(false);
    expect(coachPrimeAllowed(null)).toBe(true);
  });

  it('buys nodes with points, in order, only between matches, without touching credits', () => {
    const team = { ...plainTeam('posse'), philosophyRaw: 3 };
    expect(unlockMasteryNode(seat(team, 500), { ...open, shopOpen: false }, 'p_garcom').ok).toBe(false);
    expect(unlockMasteryNode(seat(team, 500), open, 'p_padrinho').ok).toBe(false);
    expect(unlockMasteryNode(seat({ ...team, philosophyRaw: 0 }, 500), open, 'p_garcom').ok).toBe(false);
    expect(unlockMasteryNode(seat(team, 500), open, 'p_goleador').ok).toBe(false);
    const first = unlockMasteryNode(seat(team, 500), open, 'p_garcom');
    if (!first.ok) throw new Error('unlock');
    expect(first.seat.points).toBe(500);
    expect(philosophyPoints(first.seat.team)).toEqual({ earned: 3, spent: 1, available: 2 });
    expect(coachMasteryOf(first.seat.team).nodes).toEqual(['p_garcom']);
    expect(coachMasteryOf({ ...first.seat.team, coachId: 'tele_santana' }).nodes).toEqual([]);
    const second = unlockMasteryNode(first.seat, open, 'p_padrinho');
    if (!second.ok) throw new Error('unlock 2');
    expect(unlockMasteryNode(second.seat, open, 'p_mentor').ok).toBe(false);
  });

  it('resetting costs 250 credits, clears only the current coach and gives the points back', () => {
    const team = { ...plainTeam('posse'), philosophyRaw: 6, coachMastery: { guardiola: { nodes: ['p_garcom', 'p_padrinho'] as MasteryNodeId[] }, klopp: { nodes: ['p_goleador'] as MasteryNodeId[] } } };
    expect(philosophyPoints(team).available).toBe(6 - 3 - 1);
    expect(resetMastery(seat(team, MASTERY_RESET_COST - 1), open).ok).toBe(false);
    expect(resetMastery(seat(team, 1000), { ...open, shopOpen: false }).ok).toBe(false);
    const reset = resetMastery(seat(team, 1000), open);
    if (!reset.ok) throw new Error('reset');
    expect(reset.seat.points).toBe(1000 - MASTERY_RESET_COST);
    expect(coachMasteryOf(reset.seat.team).nodes).toEqual([]);
    expect(coachMasteryOf(reset.seat.team, 'klopp').nodes).toEqual(['p_goleador']);
    expect(philosophyPoints(reset.seat.team).available).toBe(6 - 1);
    expect(resetMastery(reset.seat, open).ok).toBe(false);
  });

  it('Prime stays with the coach who evolved it', () => {
    const prime = changeCoach(seat({ ...plainTeam('posse'), coachPrime: true }, 1000), open, 'klopp');
    if (!prime.ok) throw new Error('change');
    expect(prime.seat.team.coachPrime).toBe(false);
    const back = changeCoach(prime.seat, open, 'guardiola');
    if (!back.ok) throw new Error('back');
    expect(back.seat.team.coachPrime).toBe(true);
    const evolved = evolveCoachPrime(prime.seat, open, 10);
    if (!evolved.ok) throw new Error('evolve');
    expect(evolved.seat.team.primeCoachIds?.sort()).toEqual(['guardiola', 'klopp']);
  });
});

describe('Princípios improve the characteristic itself', () => {
  it('Faro de Gol: Goleador reaches its milestone every 2 goals', () => {
    const team = withCard(plainTeam('pressao'), 9, { goleador: true, goleadorGoals: 6 });
    const id = team.players[9].id;
    expect(masteryOf(boosts(team), id)).toBe(0);
    expect(masteryOf(boosts(withNodes(team, ['p_goleador'])), id)).toBe(3 - 2);
  });

  it('only acts with the coach that owns the tree', () => {
    const team = withCard(plainTeam('pressao'), 9, { goleador: true, goleadorGoals: 6 });
    expect(teamMasteryInput({ ...team, coachMastery: { guardiola: { nodes: ['p_garcom'] } } })).toBeUndefined();
  });

  it('Improviso reports its upgraded chemistry in the Improvisador source', () => {
    const team = withCard(plainTeam('posse'), 5, { improvisador: true });
    const r = roles(team);
    const xi = team.players.slice(0, 11).map((p, i) => (i === 0 ? { ...p, position: 'ST', secondaryPositions: [] } : p));
    const base = calculateChemistry(xi, team.coachId, r, team.formationId);
    const amped = calculateChemistry(xi, team.coachId, r, team.formationId, [], new Set<MasteryNodeId>(['p_coringa', 'p_improvisador']));
    const secondary = xi.filter(p => base.secondaryPos[p.id]).length;
    const off = xi.filter(p => base.outOfPosition[p.id]).length;
    expect(amped.bonuses.improvisador).toBe(base.bonuses.improvisador + secondary * MASTERY.improvisadorSecondaryExtra + off * MASTERY.improvisadorOopExtra);
    expect(amped.bonuses.maestria).toBe(0);
  });

  it('Banco Forte upgrades the reserve 12º Homem from +4 to +6 chemistry without double-counting', () => {
    const team = withCard(plainTeam('ferrolho'), 11, { decimoHomem: true });
    const squad = team.players.slice(0, 11);
    const reserve = team.players.slice(11);
    const base = calculateChemistry(squad, team.coachId, roles(team), team.formationId, reserve);
    const upgraded = calculateChemistry(squad, team.coachId, roles(team), team.formationId, reserve, new Set<MasteryNodeId>(['p_decimoHomem']));
    expect(DECIMO_HOMEM_CHEM_BONUS).toBe(4);
    expect(MASTERY.decimoHomemChemExtra).toBe(2);
    expect(base.bonuses.decimoHomem).toBe(4);
    expect(upgraded.bonuses.decimoHomem).toBe(6);
    expect(upgraded.bonuses.decimoHomem).toBe(DECIMO_HOMEM_CHEM_BONUS + MASTERY.decimoHomemChemExtra);
    expect(upgraded.total - base.total).toBe(2);
  });

  it('Pechincha raises the Pechincheiro discount and Negócio da Bola the Midiático credits', () => {
    const team = withCard(plainTeam('formacao'), 9, { pechincheiro: true, midiatico: true });
    expect(shopItemCost(100, team.players, team)).toBe(85);
    expect(shopItemCost(100, team.players, withNodes(team, ['p_humilde', 'p_pechincheiro']))).toBe(80);
    const scored = result(team, 2, 0);
    scored.playerStats![statKey(team.id, team.players[9].id)].goals = 2;
    expect(midiaticoCredits(team, scored)).toBe(120);
    expect(midiaticoCredits(withNodes({ ...team, coachId: 'zidane' }, ['p_midiatico']), scored)).toBe(160);
  });

  it('trait nodes strengthen Garçom and reduce only the Arrogante/Fominha penalties', () => {
    const creator = withCard(plainTeam('pressao'), 7, { garcom: true, garcomAssists: 4 });
    const creatorWithNode = withNodes(creator, ['p_garcom']);
    expect(garcomStatBoost(creator.players[7].garcomAssists)).toBe(4);
    expect(masteryOf(boosts(creator), creator.players[7].id)).toBe(0);
    expect(masteryOf(boosts(creatorWithNode), creator.players[7].id)).toBe(4);
    expect(garcomStatBoost(creator.players[7].garcomAssists) + masteryOf(boosts(creatorWithNode), creator.players[7].id)).toBe(8);

    const arrogant = withCard(plainTeam('pressao'), 9, { arrogante: true, arroganteGoals: 4 });
    expect(boosts(arrogant)[arrogant.players[0].id]?.flatAll).toBe(-2);
    expect(boosts(withNodes(arrogant, ['p_arrogante']))[arrogant.players[0].id]?.flatAll).toBe(-1);

    const hungry = withCard(plainTeam('pressao'), 9, { fominha: true, fominhaGoals: 3 });
    const hungryWithNode = withNodes(hungry, ['p_fominha']);
    const chemistry = (team: Team) => calculateChemistry(
      team.players.slice(0, 11), team.coachId, roles(team), team.formationId, team.players.slice(11), teamMasteryInput(team)?.nodes,
    );
    expect(chemistry(hungry).bonuses.fominha).toBe(6);
    expect(chemistry(hungryWithNode).bonuses.fominha).toBe(3);
    expect(boosts(hungryWithNode)[hungry.players[9].id]?.flatAll).toBe(boosts(hungry)[hungry.players[9].id]?.flatAll);
  });

  it('Maturação, Aquecimento e Menos é Mais fortalecem Paciente, Encostado e Minimalista', () => {
    // Paciente: com 11 titularidades, o bônus de atributos e de química começa 3 antes (+3 partidas de +6 e +8).
    const patient = withCard(plainTeam('dinastia'), 4, { paciente: true, pacienteStarts: 11 });
    const patientWithNode = withNodes(patient, ['p_paciente']);
    const chemistry = (team: Team) => calculateChemistry(
      team.players.slice(0, 11), team.coachId, roles(team), team.formationId, team.players.slice(11), teamMasteryInput(team)?.nodes,
    );
    expect(masteryOf(boosts(patient), patient.players[4].id)).toBe(0);
    expect(masteryOf(boosts(patientWithNode), patient.players[4].id)).toBe(3 * PACIENTE_STAT_BOOST_PER_START);
    expect(chemistry(patientWithNode).total - chemistry(patient).total).toBe(3 * PACIENTE_CHEM_PER_START);
    // Com o nó o bônus começa na 8ª titularidade: 8 partidas já rendem uma.
    const early = withNodes(withCard(plainTeam('dinastia'), 4, { paciente: true, pacienteStarts: 8 }), ['p_paciente']);
    expect(masteryOf(boosts(early), early.players[4].id)).toBe(PACIENTE_STAT_BOOST_PER_START);

    // Encostado: +4 em vez de +3 por partida no banco (o nó soma +1 por partida).
    const benched = withCard(plainTeam('gestao'), 12, { encostado: true, encostadoBenchGames: 5 });
    expect(masteryOf(boosts(withNodes(benched, ['p_encostado'])), benched.players[12].id)).toBe(5);
    expect(masteryOf(boosts(benched), benched.players[12].id)).toBe(0);

    // Minimalista: +2 em vez de +1 por vaga vazia (o nó soma +1 por vaga), só como titular.
    const minimal = withCard(plainTeam('cholismo'), 3, { minimalista: true });
    const emptySlots = MAX_RESERVE_PLAYERS - (minimal.players.length - 11);
    expect(masteryOf(boosts(minimal), minimal.players[3].id)).toBe(0);
    expect(masteryOf(boosts(withNodes(minimal, ['p_minimalista'])), minimal.players[3].id)).toBe(emptySlots * MASTERY.minimalistaExtra);
    const onBench = withNodes(withCard(plainTeam('cholismo'), 12, { minimalista: true }), ['p_minimalista']);
    expect(masteryOf(boosts(onBench), onBench.players[12].id)).toBe(0);
  });

  it('the Capitão Nato node adds one base multiplier and Forasteiro loses one less chemistry per partner', () => {
    const captain = withCard(plainTeam('ferrolho'), 0, { capitaoNato: true, pace: 99 });
    const captainTeam = { ...captain, captain: captain.players[0].id };
    const baseCaptain = boosts(captainTeam)[captain.players[0].id]?.perStat.pace ?? 0;
    const upgradedCaptain = boosts(withNodes(captainTeam, ['p_capitaoNato']))[captain.players[0].id]?.perStat.pace ?? 0;
    expect(upgradedCaptain - baseCaptain).toBe(CAPTAIN_BOOST * MASTERY.capitaoNatoBaseExtra);

    const base = plainTeam('ferrolho');
    const players = base.players.slice(0, 11).map((player, index) => ({ ...player, club: `Club ${index}`, nation: `Nation ${index}` }));
    players[0] = { ...players[0], forasteiro: true };
    const team = { ...base, players: [...players, ...base.players.slice(11)] };
    const chemistry = (source: Team) => calculateChemistry(
      source.players.slice(0, 11), source.coachId, roles(source), source.formationId, source.players.slice(11), teamMasteryInput(source)?.nodes,
    ).bonuses.forasteiro;
    expect(chemistry(team)).toBe(10 * 2);
    expect(chemistry(withNodes(team, ['p_forasteiro']))).toBe(10);
  });

  it('ensina Repetidor em duas filosofias e Embaixador em duas, e tira o Humilde que saiu da Dinastia sem zerar o resto', () => {
    const teachers = (key: string) => Object.values(SCHOOLS).filter(school => school.pillars.some(pillar => (pillar.principles as readonly string[]).includes(key))).map(school => school.id).sort();
    expect(teachers('sintonia')).toEqual(['posse', 'verticalidade']);
    expect(teachers('linhagem')).toEqual(['dinastia', 'formacao']);
    const book = sanitizeCoachMasteryBook({ ferguson: { schoolId: 'dinastia', nodes: ['p_prodigio', 'p_humilde'] } });
    expect(book?.ferguson.nodes).toEqual(['p_prodigio']);
    expect(coachMasteryOf({ coachId: 'ferguson', coachMastery: { ferguson: { schoolId: 'dinastia', nodes: ['p_prodigio', 'p_humilde'] } } }).nodes).toEqual(['p_prodigio']);
  });

  it('amplia Repetidor por portador e Embaixador uma vez por raridade', () => {
    // Cada Princípio só vale na filosofia que o ensina, então cada um usa uma escola dessas.
    const build = (school: SchoolId, node: string) => {
      let team = plainTeam(school);
      team = { ...team, players: team.players.map(player => ({ ...player, rarity: 'bronze' as const })) };
      team = withCard(team, 0, { sintonia: true, rarity: 'immortal', linhagem: true });
      team = withCard(team, 1, { sintonia: true, rarity: 'immortal', linhagem: true });
      for (let i = 2; i < 6; i++) team = withCard(team, i, { goleador: true, rarity: 'gold', linhagem: i === 2 });
      return withNodes(team, [node]);
    };
    const repetidor = build('posse', 'p_sintonia');
    const embaixador = build('formacao', 'p_linhagem');
    for (const player of repetidor.players.slice(0, 11)) {
      const sources = boosts(repetidor)[player.id].sources.filter(source => source.type === 'maestria');
      expect(sources.filter(source => source.integratedTrait === 'sintonia').map(source => source.flatAll)).toEqual([2, 2]);
    }
    for (const player of embaixador.players.slice(0, 11)) {
      const sources = boosts(embaixador)[player.id].sources.filter(source => source.type === 'maestria');
      expect(sources.filter(source => source.integratedTrait === 'linhagem').map(source => source.flatAll)).toEqual([1, 2]);
    }
  });

  it('preserva os pontos e a posição do nó Faz-Tudo nas árvores dos saves', () => {
    for (const [school, coach, oldNodes, replacement] of [
      ['posse', 'guardiola', ['p_coringa', 'p_improvisador', 'p_fazTudo'], 'p_sintonia'],
      ['formacao', 'arsene_wenger', ['p_encostado', 'p_pipoqueiro', 'p_fazTudo'], 'p_linhagem'],
      ['verticalidade', 'luis_enrique', ['p_desenfreado', 'p_improvisador', 'p_fazTudo'], 'p_sintonia'],
    ] as const) {
      const progress = { nodes: [...oldNodes] as MasteryNodeId[], schoolId: school };
      const migrated = coachMasteryOf({ coachId: coach, coachMastery: { [coach]: progress } });
      expect(migrated.nodes).toEqual([...oldNodes.slice(0, 2), replacement]);
      expect(masterySpentCredits(school, migrated.nodes)).toBe(6);
      expect(sanitizeCoachMasteryBook({ [coach]: progress })?.[coach]?.nodes).toEqual(migrated.nodes);
    }
  });

});

describe('Conexões ligam dois pilares da própria filosofia', () => {
  // Os valores vêm de MASTERY, então o teste confere a regra e não um número solto.
  const total = (team: Team, nodes: MasteryNodeId[], index: number) => masteryOf(boosts(withNodes(team, nodes)), team.players[index].id);

  it('Ponte (Pressão · Fome Coletiva) só liga com um titular em cada pilar e cresce com o número deles', () => {
    let team = withCard(plainTeam('pressao'), 9, { goleador: true });
    team = withCard(team, 8, { fominha: true });
    expect(total(team, ['fome_coletiva'], 9)).toBe(0);
    team = withCard(team, 3, { resiliente: true });
    const members = MASTERY.ponteBase + MASTERY.ponteExtraPerHolder * (3 - 2);
    for (const index of [9, 8, 3]) expect(total(team, ['fome_coletiva'], index)).toBe(members);
    expect(total(team, ['fome_coletiva'], 5)).toBe(0);
    team = withCard(team, 2, { pipoqueiro: true });
    expect(total(team, ['fome_coletiva'], 9)).toBe(MASTERY.ponteBase + MASTERY.ponteExtraPerHolder * (4 - 2));
  });

  it('Ponte não conta carta de outra filosofia nem lance da partida', () => {
    let team = withCard(plainTeam('pressao'), 9, { goleador: true });
    team = withCard(team, 3, { resiliente: true });
    team = withCard(team, 5, { coringa: true });
    expect(total(team, ['fome_coletiva'], 5)).toBe(0);
    expect(total(team, ['fome_coletiva'], 9)).toBe(MASTERY.ponteBase);
  });

  it('Posse · Terceiro Homem dá mais a quem joga fora da posição natural', () => {
    let team = withCard(plainTeam('posse'), 7, { garcom: true });
    team = withCard(team, 7, { position: roles(team)[7], secondaryPositions: [] });
    team = withCard(team, 0, { coringa: true, position: 'ST', secondaryPositions: [] });
    expect(total(team, ['terceiro_homem'], 7)).toBe(MASTERY.ponteBase);
    expect(total(team, ['terceiro_homem'], 0)).toBe(MASTERY.ponteBase + MASTERY.ponteOutOfPosition);
  });

  it('Herança (Pressão · Tabela) só vai do pilar de origem para o de destino', () => {
    let team = withCard(plainTeam('pressao'), 9, { goleador: true });
    team = withCard(team, 7, { garcom: true });
    team = withCard(team, 6, { padrinho: true });
    expect(total(team, ['tabela'], 9)).toBe(2 * MASTERY.herancaPerGiver);
    expect(total(team, ['tabela'], 7)).toBe(0);
    expect(total(team, ['tabela'], 6)).toBe(0);
  });

  it('Setor (Ferrolho · Muro) reforça goleiro e defensores, não o resto do time', () => {
    let team = withCard(plainTeam('ferrolho'), 3, { martir: true });
    team = withCard(team, 4, { humilde: true });
    const lineRoles = roles(team);
    const defenders = lineRoles.map((role, index) => ({ index, group: getPositionGroup(role) })).filter(item => item.group === 'GK' || item.group === 'DEF');
    const attacker = lineRoles.map((role, index) => ({ index, group: getPositionGroup(role) })).find(item => item.group === 'ATT' && item.index !== 3 && item.index !== 4)!;
    for (const { index } of defenders) {
      const expected = 2 * MASTERY.setorPerHolder;
      expect(total(team, ['muro'], index)).toBeGreaterThanOrEqual(expected);
    }
    expect(total(team, ['muro'], attacker.index)).toBe(0);
  });

  it('Banco (Pressão · Reação Imediata) paga por reserva com característica especial', () => {
    let team = withCard(plainTeam('pressao'), 3, { resiliente: true });
    team = withCard(team, 7, { garcom: true });
    expect(total(team, ['reacao_imediata'], 3)).toBe(0);
    team = withCard(withCard(team, 11, { goleador: true }), 12, { mentor: true });
    expect(total(team, ['reacao_imediata'], 3)).toBe(2 * MASTERY.bancoPerReserve);
    expect(total(team, ['reacao_imediata'], 7)).toBe(2 * MASTERY.bancoPerReserve);
  });

  it('Elite (Galáctica · Vitrine) paga mais aos Lendários e Imortais que aos Ouro', () => {
    let team = withCard(plainTeam('galactica'), 9, { rarity: 'legendary', idolo: true });
    team = withCard(team, 8, { rarity: 'gold', midiatico: true });
    expect(total(team, ['vitrine'], 9)).toBe(MASTERY.eliteTop);
    expect(total(team, ['vitrine'], 8)).toBe(MASTERY.eliteGold);
  });

  it('Fixo (Formação · Segunda Chance) e Carreira (Joia Rara) servem às cartas Bronze e Prata', () => {
    // Garimpo (Humilde) + Recuperação (Encostado) ligam a Segunda Chance.
    let fixed = withCard(plainTeam('formacao'), 2, { encostado: true, rarity: 'bronze' });
    fixed = withCard(fixed, 3, { humilde: true, rarity: 'gold' });
    fixed = withCard(fixed, 4, { rarity: 'silver' });
    expect(total(fixed, ['segunda_chance'], 4)).toBe(MASTERY.fixoBoost);
    expect(total(fixed, ['segunda_chance'], 2)).toBe(MASTERY.fixoBoost);
    expect(total(fixed, ['segunda_chance'], 3)).toBe(0);
    // Base (Prodígio) + Garimpo (Humilde) ligam a Joia Rara, que paga por nível de evolução.
    let career = withCard(plainTeam('formacao'), 2, { prodigio: true, rarity: 'bronze', appearances: undefined, evolutionLevel: 3 });
    career = withCard(career, 3, { humilde: true, rarity: 'gold' });
    career = withCard(career, 4, { rarity: 'silver', appearances: undefined, evolutionLevel: 2 });
    expect(total(career, ['joia_rara'], 4)).toBe(2 * MASTERY.carreiraPerLevel);
    expect(total(career, ['joia_rara'], 2)).toBe(3 * MASTERY.carreiraPerLevel);
  });

  it('nenhuma Conexão reage a gols: o mesmo elenco rende o mesmo em qualquer momento do jogo', () => {
    let team = withCard(plainTeam('pressao'), 9, { goleador: true });
    team = withCard(team, 7, { garcom: true });
    const nodes: MasteryNodeId[] = ['fome_coletiva', 'reacao_imediata', 'tabela'];
    expect(teamMasteryInput(withNodes(team, nodes))).toEqual(teamMasteryInput(withNodes(team, nodes)));
    expect(Object.keys(teamMasteryInput(withNodes(team, nodes))!)).not.toContain('live');
  });
});

describe('Doutrinas e Assinaturas', () => {
  const doctrineTotal = (team: Team, nodes: MasteryNodeId[], index: number) => masteryOf(boosts(withNodes(team, nodes)), team.players[index].id);

  it('a Assinatura do técnico precisa do Prime e depois vale o tempo todo', () => {
    const team = withCard(plainTeam('ferrolho'), 2, { resiliente: true });
    expect(activeCoachSignature(team)).toBeUndefined();
    expect(masteryOf(boosts(team), team.players[2].id)).toBe(0);
    const prime = { ...team, coachPrime: true };
    expect(masteryOf(boosts(prime), team.players[2].id)).toBe(COACH_SIGNATURE_VALUES.mourinhoSoldierBoost);
  });

  it('as Assinaturas crescem com a escalação: Heavy Metal (Klopp) e Concorrência Interna (Ancelotti)', () => {
    const perStat = (map: ReturnType<typeof boosts>, id: string, stat: string) =>
      (map[id]?.sources ?? []).filter(s => s.type === 'maestria').reduce((sum, s) => sum + ((s.perStat as Record<string, number> | undefined)?.[stat] ?? 0), 0);
    let klopp = withCard({ ...plainTeam('pressao'), coachPrime: true }, 9, { goleador: true });
    klopp = withCard(klopp, 10, { fominha: true });
    expect(perStat(boosts(klopp), klopp.players[0].id, 'pace')).toBe(2 * COACH_SIGNATURE_VALUES.kloppTeamPerStriker);
    expect(masteryOf(boosts(klopp), klopp.players[9].id)).toBe(COACH_SIGNATURE_VALUES.kloppStrikerBoost);

    const anc = withCard({ ...plainTeam('gestao'), coachPrime: true }, 11, { decimoHomem: true });
    const sector = getPositionGroup(anc.players[11].position);
    const r = roles(anc);
    const sorted = anc.players.slice(0, 11).filter((_, i) => getPositionGroup(r[i]) === sector).sort((a, b) => a.overall - b.overall);
    expect(masteryOf(boosts(anc), sorted[0].id)).toBe(COACH_SIGNATURE_VALUES.ancelottiBenchPush);
    if (sorted.length > 1) expect(masteryOf(boosts(anc), sorted[1].id)).toBe(0);
  });

  it('Concorrência Interna espalha os reforços pelos titulares do setor, do mais fraco ao mais forte', () => {
    let anc: Team = { ...plainTeam('gestao'), coachPrime: true };
    anc = withCard(withCard(anc, 11, { decimoHomem: true }), 12, { decimoHomem: true });
    const r = roles(anc);
    const sameSector = (index: number) => getPositionGroup(r[index]);
    const first = anc.players[11];
    const second = anc.players[12];
    if (getPositionGroup(first.position) !== getPositionGroup(second.position)) return;
    const line = anc.players.slice(0, 11).filter((_, i) => sameSector(i) === getPositionGroup(first.position)).sort((a, b) => a.overall - b.overall);
    if (line.length < 2) return;
    const map = boosts(anc);
    expect(masteryOf(map, line[0].id)).toBe(COACH_SIGNATURE_VALUES.ancelottiBenchPush);
    expect(masteryOf(map, line[1].id)).toBe(COACH_SIGNATURE_VALUES.ancelottiBenchPush);
  });

  it('Ferguson dá ao XI inteiro por vencedor no elenco, sem crescer ao quadrado', () => {
    let team: Team = { ...plainTeam('dinastia'), coachPrime: true };
    team = withCard(withCard(team, 3, { resiliente: true }), 4, { mercenario: true });
    const winners = 2 * COACH_SIGNATURE_VALUES.fergusonPerWinner;
    expect(masteryOf(boosts(team), team.players[0].id)).toBe(winners);
    expect(masteryOf(boosts(team), team.players[3].id)).toBe(winners + COACH_SIGNATURE_VALUES.fergusonWinnerBoost);
  });

  it('Galáctica · Constelação leva o XI por Lendário ou Imortal titular com característica do pilar Craques', () => {
    let team = withCard(plainTeam('galactica'), 9, { rarity: 'legendary', idolo: true });
    team = withCard(team, 8, { rarity: 'immortal', arrogante: true });
    team = withCard(team, 7, { rarity: 'gold', capitaoNato: true });
    const id = 0;
    expect(doctrineTotal(team, ['constelacao'], id)).toBe(2 * MASTERY.constelacaoPerStar + MASTERY.constelacaoPerGold);
    const outside = withCard(team, 6, { rarity: 'immortal', midiatico: true });
    expect(doctrineTotal(outside, ['constelacao'], id)).toBe(doctrineTotal(team, ['constelacao'], id));
  });

  it('Posse Total soma por titulares da filosofia e ignora característica de outra', () => {
    let team = withCard(plainTeam('posse'), 7, { garcom: true });
    team = withCard(withCard(team, 4, { coringa: true }), 5, { desenfreado: true });
    team = withCard(team, 6, { goleador: true });
    expect(doctrineTotal(team, ['posse_total'], 0)).toBe(Math.floor(3 / MASTERY.posseTotalHoldersPerBoost));
    team = withCard(team, 3, { poliglota: true });
    expect(doctrineTotal(team, ['posse_total'], 0)).toBe(Math.floor(4 / MASTERY.posseTotalHoldersPerBoost));
  });

  it('Formação · Celeiro de Craques dá evolução ao titular mais fraco, sem repetir, e conta só a própria filosofia', () => {
    let team = withCard(plainTeam('formacao'), 1, { prodigio: true });
    team = withCard(team, 2, { encostado: true });
    team = withCard(team, 3, { lapidador: true });
    team = withCard(team, 4, { mentor: true });
    // Conquistador não é característica de Formação e não conta.
    team = withCard(team, 5, { mercenario: true });
    team = withNodes(team, ['p_prodigio', 'p_humilde', 'p_encostado', 'joia_rara', 'segunda_chance', 'celeiro']);
    const once = applyPostMatchCardProgress(team, result(team, 1, 0), 'L1');
    const twice = applyPostMatchCardProgress(once, result(once, 1, 0), 'L1');
    // 4 titulares da filosofia → +2 para um só titular (o de menor overall), mais o ponto do Mentor por vitória em todas as cartas.
    const gains = once.players.slice(0, 11).map((player, index) => (player.appearances ?? 0) - (team.players[index].appearances ?? 0));
    const best = Math.max(...gains);
    expect(best).toBe(4 / MASTERY.formacaoGrowersPerPoint + 1);
    expect(gains.filter(gain => gain === best)).toHaveLength(1);
    expect(twice.players.map(player => player.appearances)).toEqual(once.players.map(player => player.appearances));
  });
});

describe('Escola de Talentos e Volta por Cima', () => {
  it('Mentor com o nó conta vitória, empate e derrota; sem o nó, só vitória', () => {
    let team = withCard(plainTeam('gestao'), 4, { mentor: true });
    const gain = (t: Team, home: number, away: number) => t.players.slice(0, 11).reduce((sum, player, index) => sum + ((applyPostMatchCardProgress(t, result(t, home, away), `M${home}${away}`).players[index].appearances ?? 0) - (player.appearances ?? 0)), 0);
    expect(gain(team, 0, 1)).toBe(0);
    expect(gain(team, 1, 0)).toBeGreaterThan(0);
    team = withNodes(team, ['p_mentor']);
    expect(gain(team, 1, 1)).toBeGreaterThan(0);
    expect(gain(team, 0, 1)).toBeGreaterThan(0);
  });

  it('o nó do Frágil derruba o debuff de lesão de −20% para −15%', async () => {
    const { simulateMatch } = await import('./gameEngine');
    const { withRandomSource, seededRandom } = await import('./random');
    const base = withCard(plainTeam('pressao'), 0, { fragil: true });
    const withNode = withNodes(base, ['p_fragil']);
    const rival = withRandomSource(seededRandom(2), () => generateBotTeam('Rival FC', 0.7));
    const debuffs = (team: Team) => {
      const found = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const match = withRandomSource(seededRandom(seed), () => simulateMatch(team, rival));
        for (const event of match.events) if (event.type === 'injury' && event.playerId === team.players[0].id && event.teamId === team.id) found.add(event.description.match(/−([0-9]+)%/)?.[1] ?? '');
      }
      return found;
    };
    expect([...debuffs(base)]).toEqual(['20']);
    expect([...debuffs(withNode)]).toEqual(['15']);
  });
});

describe('in a full match', () => {
  it('simulates deterministically with a full school and Prime', async () => {
    const { simulateMatch } = await import('./gameEngine');
    const { withRandomSource, seededRandom } = await import('./random');
    let team = withCard({ ...plainTeam('pressao'), coachPrime: true }, 9, { goleador: true, goleadorGoals: 6 });
    team = withCard(team, 8, { fominha: true });
    team = withCard(team, 7, { garcom: true, garcomAssists: 4 });
    team = withNodes(team, ['p_goleador', 'p_fominha', 'p_garcom', 'p_resiliente', 'tabela', 'fome_coletiva', 'reacao_imediata', 'asfixia']);
    const rival = { ...generateBotTeam('Rival', 0.7), id: 'rival' };
    const run = () => withRandomSource(seededRandom(42), () => simulateMatch(team, rival));
    const a = run();
    const b = run();
    expect([a.homeGoals, a.awayGoals]).toEqual([b.homeGoals, b.awayGoals]);
  });
});
