import { describe, expect, it } from 'vitest';
import {
  applyApostadorWins, applyMatchStatGrowth, applyMercenarioProgress, applyPostMatchCardProgress, calculateChemistry,
  CAPTAIN_BOOST, computeCharacteristicBoosts, DECIMO_HOMEM_CHEM_BONUS, generateBotTeam, midiaticoCredits, positionFit, statKey, stampMatchStartingLineups, stripVariant,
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
import { changeCoach, evolveCoachPrime, resetMastery, unlockMasteryNode, type PlayerSeat } from './seatRules';
import { teamMasteryInput, type MasteryLive } from './engine/mastery';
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
const boosts = (team: Team, live?: MasteryLive) =>
  computeCharacteristicBoosts(team.players, team.totalChemistry, roles(team), teamMasteryInput(team, { live }));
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
    for (const key of Object.keys(CHARACTERISTIC_LABELS)) expect(taught.has(key as never)).toBe(true);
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

  it('Polivalência shortens both Faz-Tudo stages to one start each', () => {
    const team = withCard(plainTeam('posse'), 9, { fazTudo: true, position: 'CB', secondaryPositions: [] });
    const role = roles(team)[9];
    let base = applyMatchStatGrowth(team, result(team, 1, 0), 'L1').players[9];
    expect(base.learnedPositions ?? []).not.toContain(role);
    const masteredTeam = withNodes(team, ['p_fazTudo']);
    let mastered = applyMatchStatGrowth(masteredTeam, result(masteredTeam, 1, 0), 'L1').players[9];
    expect(mastered.learnedPositions).toContain(role);
    expect(positionFit(mastered, role)).toBe('secondary');
    const afterSecondStage = applyMatchStatGrowth(
      withCard(withNodes(masteredTeam, ['p_fazTudo']), 9, mastered),
      result(masteredTeam, 1, 0), 'L2',
    ).players[9];
    expect(afterSecondStage.masteredPositions).toContain(role);
    expect(positionFit(afterSecondStage, role)).toBe('native');
  });
});

describe('Conexões combine characteristics inside each school', () => {
  it('Pressão · Tabela rewards the Goleador and Garçom while both start, in every match', () => {
    let team = withCard(plainTeam('pressao'), 9, { goleador: true });
    team = withCard(team, 7, { garcom: true });
    const live: MasteryLive = { goals: [{ scorerId: team.players[9].id, assisterId: team.players[7].id }], conceded: 0 };
    const before = masteryOf(boosts(withNodes(team, ['p_goleador', 'p_garcom']), live), team.players[9].id);
    const after = masteryOf(boosts(withNodes(team, ['p_goleador', 'p_garcom', 'tabela']), live), team.players[9].id);
    expect(after - before).toBe(MASTERY.tabelaBoost);
    expect(masteryOf(boosts(withNodes(team, ['p_goleador', 'p_garcom', 'tabela']), live), team.players[7].id)).toBe(MASTERY.tabelaBoost);
  });

  it('Pressão · Reação Imediata permanently rewards creators for a resilient starting block', () => {
    let team = withCard(plainTeam('pressao'), 7, { garcom: true });
    team = withCard(team, 2, { resiliente: true });
    team = withCard(team, 3, { resiliente: true });
    const nodes: MasteryNodeId[] = ['p_resiliente', 'p_garcom', 'reacao_imediata'];
    const id = team.players[7].id;
    const live: MasteryLive = { goals: [], conceded: 1 };
    const withoutConnection = boosts(withNodes(team, ['p_resiliente', 'p_garcom']), live);
    const withConnection = boosts(withNodes(team, nodes), live);
    expect(masteryOf(withConnection, id) - masteryOf(withoutConnection, id)).toBe(MASTERY.reacaoImediataBoost);
  });

  it('Galáctica · Vitrine: assisted Arrogante goals skip the penalty, count double for the Garçom and pay the Midiático twice', () => {
    let team = withCard(plainTeam('galactica'), 9, { arrogante: true });
    team = withCard(team, 8, { midiatico: true });
    team = withCard(team, 7, { garcom: true });
    team = withNodes(team, ['p_idolo', 'p_midiatico', 'vitrine']);
    const events = [goal(team, 9, 7, 10), goal(team, 9, 7, 20), goal(team, 8, 7, 30)];
    const grown = applyMatchStatGrowth(team, result(team, 3, 0, events), 'L1');
    expect(grown.players[9].vitrineGoals).toBe(2);
    expect(grown.players[7].vitrineAssists).toBe(3);
    // Arrogante with 2 goals costs −1 to every teammate; 2 showcased goals count as 1, so no penalty.
    expect(masteryOf(boosts(grown), grown.players[0].id)).toBe(1);
    const credits = midiaticoCredits(withNodes(team, ['p_idolo', 'vitrine']), result(team, 3, 0, events));
    expect(credits).toBe(2 * MIDIATICO_CREDITS_PER_GOAL);
  });

  it('Posse · Rotação: misplaced starters count as nationalities for the Poliglota', () => {
    let team = withCard(plainTeam('posse'), 4, { poliglota: true });
    team = withCard(team, 0, { position: 'ST', secondaryPositions: [] });
    const amped = withNodes(team, ['p_coringa', 'p_desenfreado', 'rotacao']);
    const plain = withNodes(team, ['p_coringa', 'p_desenfreado']);
    expect(masteryOf(boosts(amped), team.players[4].id) - masteryOf(boosts(plain), team.players[4].id)).toBeGreaterThan(0);
  });

  it('Ferrolho · Família: Humilde + Noé lift the XI for starters without a characteristic', () => {
    let team = withCard(plainTeam('ferrolho'), 3, { humilde: true });
    team = withCard(team, 4, { noe: true });
    const plainStarters = team.players.slice(0, 11).filter(p => !p.humilde && !p.noe).length;
    const with_ = masteryOf(boosts(withNodes(team, ['p_humilde', 'p_forasteiro', 'familia'])), team.players[0].id);
    const without = masteryOf(boosts(withNodes(team, ['p_humilde', 'p_forasteiro'])), team.players[0].id);
    expect(with_ - without).toBe(Math.floor(plainStarters / MASTERY.familiaPlainPerBoost));
  });

  it('Formação · Escola de Base: the Mentor win counts as a start for Prodígios and the Lapidador polishes their starters', () => {
    let team = withCard(plainTeam('formacao'), 1, { prodigio: true, prodigioStarts: 0 });
    team = withCard(team, 2, { mentor: true });
    team = withCard(team, 3, { lapidador: true });
    team = withNodes(team, ['p_prodigio', 'p_fragil', 'escola_base']);
    const after = applyPostMatchCardProgress(applyMatchStatGrowth(team, result(team, 1, 0), 'L1'), result(team, 1, 0), 'L1');
    expect(after.players[1].prodigioStarts).toBe(1);
    expect(after.players[1].lapidadoBoost).toBe(1);
    expect(applyMatchStatGrowth(withNodes(team, ['p_prodigio']), result(team, 1, 0), 'L1').players[1].lapidadoBoost ?? 0).toBe(0);
  });

  it('Galáctica · Patrocínio: bets feed the Conquistador and missions feed the Apostador', () => {
    let team = withCard(plainTeam('galactica'), 5, { mercenario: true });
    team = withCard(team, 6, { apostador: true });
    team = applyApostadorWins(applyMercenarioProgress(team, 3), 2);
    expect(team.competitionMissions).toBe(3);
    expect(team.competitionBetsWon).toBe(2);
    const base: MasteryNodeId[] = ['p_midiatico', 'p_mercenario'];
    const on = boosts(withNodes(team, [...base, 'patrocinio']));
    const off = boosts(withNodes(team, base));
    expect(masteryOf(on, team.players[5].id) - masteryOf(off, team.players[5].id)).toBe(2 * MASTERY.patrocinioPerEvent);
    expect(masteryOf(on, team.players[6].id) - masteryOf(off, team.players[6].id)).toBe(3 * MASTERY.patrocinioPerEvent);
  });
});

describe('Doutrinas and Assinaturas', () => {
  it('the coach Assinatura needs Prime and then works all the time', () => {
    const team = withCard(plainTeam('ferrolho'), 2, { resiliente: true });
    expect(activeCoachSignature(team)).toBeUndefined();
    expect(masteryOf(boosts(team), team.players[2].id)).toBe(0);
    const prime = { ...team, coachPrime: true };
    expect(masteryOf(boosts(prime), team.players[2].id)).toBe(2);
  });

  it('Assinaturas scale with the build: Heavy Metal (Klopp) and Concorrência Interna (Ancelotti)', () => {
    const perStat = (map: ReturnType<typeof boosts>, id: string, stat: string) =>
      (map[id]?.sources ?? []).filter(s => s.type === 'maestria').reduce((sum, s) => sum + ((s.perStat as Record<string, number> | undefined)?.[stat] ?? 0), 0);
    let klopp = withCard({ ...plainTeam('pressao'), coachPrime: true }, 9, { goleador: true });
    klopp = withCard(klopp, 10, { fominha: true });
    expect(perStat(boosts(klopp), klopp.players[0].id, 'pace')).toBe(2 * COACH_SIGNATURE_VALUES.kloppIntensityPerStriker);

    const anc = withCard({ ...plainTeam('gestao'), coachPrime: true }, 11, { decimoHomem: true });
    const sector = getPositionGroup(anc.players[11].position);
    const r = roles(anc);
    const weakest = anc.players.slice(0, 11).filter((_, i) => getPositionGroup(r[i]) === sector).sort((a, b) => a.overall - b.overall)[0];
    expect(masteryOf(boosts(anc), weakest.id)).toBe(COACH_SIGNATURE_VALUES.ancelottiBenchPush);
  });

  it('Galáctica · Constelação lifts the XI per Lendário/Imortal starter with an eligible characteristic', () => {
    let team = withCard(plainTeam('galactica'), 9, { rarity: 'legendary', idolo: true });
    team = withCard(team, 8, { rarity: 'immortal', arrogante: true });
    const stars = team.players.slice(0, 11).filter(p => (p.rarity === 'legendary' || p.rarity === 'immortal') && (p.idolo || p.capitaoNato || p.arrogante)).length;
    const nodes: MasteryNodeId[] = ['p_idolo', 'p_midiatico', 'p_mercenario', 'vitrine', 'patrocinio'];
    const id = team.players[0].id;
    expect(masteryOf(boosts(withNodes(team, [...nodes, 'constelacao'])), id) - masteryOf(boosts(withNodes(team, nodes)), id))
      .toBe(stars * MASTERY.constelacaoPerStar);
  });

  it('Formação · Celeiro de Craques gives evolution to the weakest starter, idempotently', () => {
    let team = withCard(plainTeam('formacao'), 1, { prodigio: true });
    team = withCard(team, 2, { resiliente: true });
    team = withCard(team, 3, { lapidador: true });
    team = withCard(team, 4, { mentor: true });
    team = withNodes(team, ['p_prodigio', 'p_humilde', 'p_fragil', 'joia_rara', 'segunda_chance', 'celeiro']);
    const weakest = [...team.players.slice(0, 11)].sort((a, b) => a.overall - b.overall)[0];
    const before = weakest.appearances ?? 0;
    const once = applyPostMatchCardProgress(team, result(team, 1, 0), 'L1');
    const twice = applyPostMatchCardProgress(once, result(once, 1, 0), 'L1');
    // 4 growth starters → +2; the Mentor's own +1 for a win also reaches every card.
    const gained = once.players.find(p => p.id === weakest.id)!.appearances! - before;
    expect(gained).toBe(4 / MASTERY.formacaoGrowersPerPoint + 1);
    expect(twice.players.find(p => p.id === weakest.id)!.appearances).toBe(before + gained);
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
