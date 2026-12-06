import { describe, expect, it, vi } from 'vitest';
import { generateBotTeam } from './bots';
import { teamPlaymaking } from './chemistry';
import * as chemistry from './chemistry';
import { DEFAULT_STADIUM } from '../stadium';
import { createInitialClubProjects } from '../clubProjects';
import * as attributes from './attributes';
import { edgeChance } from './curves';
import { activeGoalkeeperForTeam, matchRoleForPlayer, setStatIds, statKey, type PlayerMatchStat } from './teamModel';
import * as matchSim from './matchSim';
import * as strength from './strength';
import { playActiveKnockoutLeg, type KnockoutBracket } from './tournament';
import { seededRandom, withRandomSource } from '../random';

describe('funções e largura da formação', () => {
  it('reduz o efeito adicional dos extremos e preserva a qualidade nos duelos', () => {
    const shape = matchSim.formationProfile('3-4-3~1:2167,2:3767,3:6867,4:1243,5:3050,6:6049,8:1115,9:5311,10:7715');
    expect(shape.defense).toBe(-3.5);
    expect(shape.control).toBe(3);
    const moreMidfield = matchSim.formationProfile('3-4-3~1:2167,2:3767,3:6867,4:1243,5:3050,6:6049,8:1115,9:5311,10:7629');
    expect(moreMidfield.control).toBe(3.5);
    expect(moreMidfield.attack).toBeLessThan(shape.attack);
    const chance = { atkShooting: 80, atkPace: 80, atkDribbling: 80, defDefending: 80, defPhysical: 80, buildUp: 0, gkRating: 80, approach: 'through' };
    expect(withRandomSource(() => 0.55, () => matchSim.resolveOpenPlayChance(chance)).outcome).toBe('duel');
    expect(withRandomSource(() => 0.55, () => matchSim.resolveOpenPlayChance({ ...chance, atkShooting: 90 })).outcome).not.toBe('duel');
    expect(withRandomSource(() => 0.55, () => matchSim.resolveOpenPlayChance({ ...chance, buildUp: matchSim.formationMatchupEdge(3, 0) })).outcome).not.toBe('duel');
    expect(matchSim.formationMatchupEdge(0, 3)).toBe(-3);
    expect(matchSim.formationMatchupEdge(3, 3)).toBe(0);
  });
  it('mais jogadores em cada setor reforçam o eixo correspondente', () => {
    const midfield = matchSim.formationProfile('3-5-2');
    const defense = matchSim.formationProfile('5-3-2');
    const attack = matchSim.formationProfile('3-4-3');
    expect(midfield.control).toBeGreaterThan(defense.control);
    expect(defense.defense).toBeGreaterThan(midfield.defense);
    expect(attack.attack).toBeGreaterThan(midfield.attack);
  });

  it('lados modificam cruzamentos em ambos os sentidos sem afetar outras jogadas', () => {
    expect(matchSim.adjustApproachForWidth('cross', -2, 0.49)).toBe('through');
    expect(matchSim.adjustApproachForWidth('cross', -2, 0.5)).toBe('cross');
    expect(matchSim.adjustApproachForWidth('through', 2, 0.49)).toBe('cross');
    expect(matchSim.adjustApproachForWidth('through', 2, 0.5)).toBe('through');
    expect(matchSim.adjustApproachForWidth('cross', 0, 0)).toBe('cross');
  });

  it('um meio mais numeroso gera mais iniciativa em partidas comparáveis', () => {
    const totals = withRandomSource(seededRandom(821), () => {
      const base = generateBotTeam('Base', 0.8);
      let midfieldShots = 0, defenseShots = 0;
      for (let i = 0; i < 80; i++) {
        const team = (id: string, formationId: string) => ({ ...base, id, formationId, players: base.players.map(p => ({ ...p })) });
        const midfield = team('midfield', '3-5-2');
        const defense = team('defense', '5-3-2');
        const match = i % 2 === 0 ? matchSim.simulateMatch(midfield, defense) : matchSim.simulateMatch(defense, midfield);
        midfieldShots += i % 2 === 0 ? match.stats.homeShots : match.stats.awayShots;
        defenseShots += i % 2 === 0 ? match.stats.awayShots : match.stats.homeShots;
      }
      return { midfieldShots, defenseShots };
    });
    expect(totals.midfieldShots).toBeGreaterThan(totals.defenseShots);
  });
});

describe('contexto do mata-mata', () => {
  it('inclui o goleiro nas faltas e exclui quem já foi expulso', () => {
    const team = generateBotTeam('Casa', 0.8);
    const goalkeeper = team.players.find(player => matchRoleForPlayer(team, player) === 'GK')!;
    expect(matchSim.eligibleFoulers(team, new Set()).map(player => player.id)).toContain(goalkeeper.id);
    expect(matchSim.eligibleFoulers(team, new Set([statKey(team.id, goalkeeper.id)])).map(player => player.id)).not.toContain(goalkeeper.id);
  });
  it('usa outro goleiro e exclui o expulso da ordem de pênaltis', () => {
    const team = generateBotTeam('Casa', 0.8);
    const goalkeeper = team.players.find(player => matchRoleForPlayer(team, player) === 'GK')!;
    const expelled = new Set([statKey(team.id, goalkeeper.id)]);
    const replacement = activeGoalkeeperForTeam(team, expelled);
    expect(replacement.emergency).toBe(true);
    expect(replacement.player.id).not.toBe(goalkeeper.id);
    expect(strength.getPenaltyOrder(team, expelled).some(player => player.id === goalkeeper.id)).toBe(false);
  });
  it('não escolhe um expulso como destaque ao finalizar a prorrogação', () => {
    const home = generateBotTeam('Casa', 0.8), away = generateBotTeam('Fora', 0.8);
    setStatIds(home, away);
    const expelled = home.players[3], other = away.players[3];
    const stats = {
      [expelled.statId!]: { rating: 10, redCards: 1 },
      [other.statId!]: { rating: 8, redCards: 0 },
    } as Record<string, PlayerMatchStat>;
    const totals = { homePos: 50, awayPos: 50, homeShots: 0, awayShots: 0, homeShotsOnTarget: 0, awayShotsOnTarget: 0, homeFouls: 0, awayFouls: 0, homeSaves: 0, awaySaves: 0, homeCorners: 0, awayCorners: 0 };
    const events = [{ minute: 50, type: 'red' as const, teamId: home.id, playerId: expelled.id, description: '' }];
    const result = matchSim.runMatchSimulation(home, away, 90, 90, 0, 0, events, totals, stats, true, false, false, true);
    expect(result.mvp).toBe(other.id);
  });
  it('usa mando na ida e efeito de final apenas na final', () => {
    const home = generateBotTeam('Casa', 0.8);
    const away = generateBotTeam('Fora', 0.8);
    const simulate = vi.spyOn(matchSim, 'simulateMatch').mockReturnValue({} as ReturnType<typeof matchSim.simulateMatch>);
    try {
      for (const [round, single, final, neutral] of [
        ['quarters', false, false, false], ['quarters', true, false, true],
        ['final', false, true, false], ['final', true, true, true],
      ] as const) {
        const tie = { homeTeamId: home.id, awayTeamId: away.id, isSingleLeg: single };
        const bracket = { currentRound: round, currentLeg: 1, quarterFinals: [tie], final: tie } as unknown as KnockoutBracket;
        playActiveKnockoutLeg(bracket, id => id === home.id ? home : away);
        expect(simulate).toHaveBeenLastCalledWith(home, away, true, final, single, neutral);
      }
    } finally { simulate.mockRestore(); }
  });

  it('usa nos pênaltis a última tática adotada na partida de volta', () => {
    const home = generateBotTeam('Casa', 0.8);
    const away = generateBotTeam('Fora', 0.8);
    const injured = home.players[4];
    const leg = { homeGoals: 0, awayGoals: 0, events: [
      { type: 'tactic', teamId: away.id, tacticAction: 'defensive', minute: 60 },
      { type: 'injury', teamId: home.id, playerId: injured.id, minute: 70 },
    ], stats: {}, playerStats: { assisted: { teamId: home.id, assists: 1 } } } as unknown as ReturnType<typeof matchSim.simulateMatch>;
    const sim = vi.spyOn(matchSim, 'simulateMatch').mockReturnValue(leg);
    const extra = vi.spyOn(matchSim, 'runMatchSimulation').mockReturnValue(leg);
    const pens = vi.spyOn(strength, 'simulatePenalties').mockReturnValue({ winner: home.id, homeScore: 5, awayScore: 4, kicks: [] });
    try {
      const tie = { homeTeamId: away.id, awayTeamId: home.id, leg1: { homeGoals: 0, awayGoals: 0 } };
      const bracket = { currentRound: 'quarters', currentLeg: 2, quarterFinals: [tie] } as unknown as KnockoutBracket;
      playActiveKnockoutLeg(bracket, id => id === home.id ? home : away);
      expect(pens).toHaveBeenCalledWith(home, away, leg.playerStats, home.playStyle, 'defensive', expect.objectContaining({ neutralVenue: false, homeHasAssisted: true, awayHasAssisted: false, injuredDebuff: { [statKey(home.id, injured.id)]: matchSim.injuryDebuffFor(home, injured) } }));
    } finally { sim.mockRestore(); extra.mockRestore(); pens.mockRestore(); }
  });
});

describe('armação durante a partida', () => {
  it('aplica o contexto do técnico e exclui ou reduz jogadores afetados', () => {
    const team = generateBotTeam('Teste', 0.8);
    team.coachId = 'ancelotti';
    const mids = team.players.slice(0, 11).filter(p => ['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(matchRoleForPlayer(team, p)));
    expect(mids.length).toBeGreaterThan(0);
    const base = teamPlaymaking(team, 'balanced', { isDrawing: true });
    expect(teamPlaymaking(team, 'balanced', { isDrawing: true, isKnockout: true, isFinal: true })).toBeGreaterThan(base);
    const injuries = Object.fromEntries(mids.map(p => [statKey(team.id, p.id), 0.2]));
    expect(teamPlaymaking(team, 'balanced', { isDrawing: true, injuredDebuff: injuries })).toBeLessThan(base);
    const sentOff = new Set(mids.map(p => statKey(team.id, p.id)));
    expect(teamPlaymaking(team, 'balanced', { isDrawing: true, sentOff })).not.toBe(base);
  });

  it('aplica o estádio ao passe e à visão usados na construção', () => {
    const team = generateBotTeam('Casa', 0.8);
    const plain = teamPlaymaking(team, 'balanced');
    for (const [level, bonus] of [[1, 3], [3, 7], [5, 11]] as const) {
      expect(teamPlaymaking(team, 'balanced', { homeStadium: DEFAULT_STADIUM, stadiumProjectLevel: level }) - plain).toBeCloseTo(bonus);
    }
  });

  it('passa o mando só ao mandante e não em campo neutro', () => {
    const home = generateBotTeam('Casa', 0.8);
    const away = generateBotTeam('Fora', 0.8);
    const spy = vi.spyOn(chemistry, 'teamPlaymaking');
    try {
      matchSim.simulateMatch(home, away);
      expect(spy.mock.calls.some(([team, , context]) => team.id === home.id && context?.homeStadium)).toBe(true);
      expect(spy.mock.calls.filter(([team]) => team.id === away.id).every(([, , context]) => !context?.homeStadium)).toBe(true);
      spy.mockClear();
      matchSim.simulateMatch(home, away, false, true);
      expect(spy.mock.calls.length).toBeGreaterThan(0);
      expect(spy.mock.calls.every(([, , context]) => !context?.homeStadium)).toBe(true);
    } finally { spy.mockRestore(); }
  });

  it('o mando beneficia o anfitrião e desaparece em campo neutro com elencos iguais', () => {
    const rows = withRandomSource(seededRandom(1552), () => {
      const base = generateBotTeam('Base', 0.8);
      const simulate = (neutral: boolean) => {
        let homeWins = 0, awayWins = 0, homeGoals = 0, awayGoals = 0;
        for (let i = 0; i < 160; i++) {
          const team = (id: string) => ({ ...base, id, isBot: false, players: base.players.map(p => ({ ...p })) });
          const result = matchSim.simulateMatch(team('home'), team('away'), false, false, true, neutral);
          if (result.homeGoals > result.awayGoals) homeWins++;
          if (result.awayGoals > result.homeGoals) awayWins++;
          homeGoals += result.homeGoals;
          awayGoals += result.awayGoals;
        }
        return { homeWins, awayWins, homeGoals, awayGoals };
      };
      return { hosted: simulate(false), neutral: simulate(true) };
    });
    console.log('Mando em 160 jogos por cenário', rows);
    expect(rows.hosted.homeGoals).toBeGreaterThan(rows.hosted.awayGoals);
    expect(rows.hosted.homeWins).toBeGreaterThan(rows.hosted.awayWins);
    expect(Math.abs(rows.neutral.homeWins - rows.neutral.awayWins)).toBeLessThan(40);
  });

  it('melhorar o Estádio influencia o mando, mas não afeta campo neutro', () => {
    const base = withRandomSource(seededRandom(612), () => generateBotTeam('Base', 0.8));
    const makeTeam = (id: string, stadium: number) => {
      const clubProjects = createInitialClubProjects();
      clubProjects.levels.stadium = stadium;
      return { ...base, id, isBot: false, clubProjects, players: base.players.map(p => ({ ...p })) };
    };
    let levelOneWins = 0, levelFiveWins = 0, levelOneGoals = 0, levelFiveGoals = 0;
    for (let i = 0; i < 100; i++) {
      const run = (level: number, neutral: boolean) => withRandomSource(seededRandom(1820 + i), () =>
        matchSim.simulateMatch(makeTeam('home', level), makeTeam('away', 1), false, false, true, neutral));
      const first = run(1, false);
      const upgraded = run(5, false);
      if (first.homeGoals > first.awayGoals) levelOneWins++;
      if (upgraded.homeGoals > upgraded.awayGoals) levelFiveWins++;
      levelOneGoals += first.homeGoals;
      levelFiveGoals += upgraded.homeGoals;
      if (i < 20) {
        const neutralFirst = run(1, true), neutralUpgraded = run(5, true);
        expect([neutralUpgraded.homeGoals, neutralUpgraded.awayGoals]).toEqual([neutralFirst.homeGoals, neutralFirst.awayGoals]);
      }
    }
    console.log('Estádio em 100 jogos com sementes pareadas', { levelOneWins, levelFiveWins, levelOneGoals, levelFiveGoals });
    expect(levelFiveWins).toBeGreaterThan(levelOneWins);
    expect(levelFiveGoals).toBeGreaterThan(levelOneGoals);
  });
});

describe('treinador nos pênaltis', () => {
  it('aplica o desconto de lesão ao cobrador e ao goleiro durante a disputa', () => {
    const home = generateBotTeam('Casa', 0.8), away = generateBotTeam('Fora', 0.8);
    const taker = home.players[5], keeper = away.players[0];
    home.penaltyTaker = taker.id;
    const effective = vi.spyOn(attributes, 'getEffectiveAttribute');
    try {
      strength.simulatePenalties(home, away, undefined, undefined, undefined, { neutralVenue: true, injuredDebuff: { [statKey(home.id, taker.id)]: 0.2, [statKey(away.id, keeper.id)]: 0.15 } });
      expect(effective.mock.calls.some(([player, attr, , , , ctx]) => player.id === taker.id && attr === 'composure' && ctx?.injuryMultiplier === 0.8)).toBe(true);
      expect(effective.mock.calls.some(([player, attr, , , , ctx]) => player.id === keeper.id && attr === 'defending' && ctx?.injuryMultiplier === 0.85)).toBe(true);
    } finally { effective.mockRestore(); }
  });
  it('mantém o bônus condicionado à assistência do time', () => {
    const { home, away } = withRandomSource(seededRandom(891), () => ({ home: generateBotTeam('Casa', 0.8), away: generateBotTeam('Fora', 0.8) }));
    home.coachId = 'tele_santana';
    const taker = home.players.slice(0, 11).find(p => ['CM', 'CAM', 'CDM', 'LM', 'RM', 'ST', 'LW', 'RW'].includes(matchRoleForPlayer(home, p)))!;
    home.penaltyTaker = taker.id;
    const wins = (assisted: boolean) => {
      let goals = 0;
      for (let i = 0; i < 300; i++) {
        const result = withRandomSource(seededRandom(942 + i), () => strength.simulatePenalties(home, away, undefined, undefined, undefined, { neutralVenue: true, homeHasAssisted: assisted }));
        if (result.kicks[0].isGoal) goals++;
      }
      return goals;
    };
    const assisted = wins(true), unassisted = wins(false);
    console.log('Telê Santana, primeiro pênalti em 300 disputas', { assisted, unassisted });
    expect(assisted).toBeGreaterThan(unassisted);
  });
});

describe('habilidades dos treinadores', () => {
  it('ativa os bônus condicionais no jogador e na situação corretos, inclusive no Prime', () => {
    const player = generateBotTeam('Teste', 0.8).players[5];
    const cases = [
      { id: 'guardiola', role: 'CM', before: {}, after: { isDrawing: true }, attr: 'physical', normal: 5, prime: 8 },
      { id: 'klopp', role: 'CM', before: {}, after: { teamHasScored: true }, attr: 'vision', normal: 4, prime: 7 },
      { id: 'mourinho', role: 'CB', before: {}, after: { isKnockout: true }, attr: 'pace', normal: 6, prime: 10 },
      { id: 'ancelotti', role: 'CM', before: { isKnockout: true }, after: { isKnockout: true, isFinal: true }, attr: 'vision', normal: 5, prime: 7 },
      { id: 'ferguson', role: 'ST', before: {}, after: { isLosing: true }, attr: 'dribbling', normal: 5, prime: 9 },
      { id: 'luis_enrique', role: 'CM', before: {}, after: { isLeading: true }, attr: 'vision', normal: 8, prime: 11 },
      { id: 'tele_santana', role: 'CM', before: {}, after: { teamHasAssisted: true }, attr: 'vision', normal: 8, prime: 11 },
      { id: 'diego_simeone', role: 'CB', before: {}, after: { isLeading: true }, attr: 'pace', normal: 7, prime: 10 },
    ] as const;
    for (const c of cases) for (const prime of [false, true]) {
      const before = chemistry.getCoachModifiersForPlayer(player, c.id, { ...c.before, role: c.role, coachPrime: prime });
      const after = chemistry.getCoachModifiersForPlayer(player, c.id, { ...c.after, role: c.role, coachPrime: prime });
      expect(after[c.attr] - before[c.attr], c.id).toBe(prime ? c.prime : c.normal);
    }
    for (const prime of [false, true]) {
      const modifiers = (id: string, rarity: 'bronze' | 'gold') => chemistry.getCoachModifiersForPlayer({ ...player, rarity }, id, { role: 'CM', coachPrime: prime });
      expect(modifiers('zidane', 'gold').vision - modifiers('zidane', 'bronze').vision).toBe(prime ? 7 : 4);
      expect(modifiers('arsene_wenger', 'bronze').physical - modifiers('arsene_wenger', 'gold').physical).toBe(prime ? 8 : 5);
    }
  });
});

describe('Núcleo de Análise na partida', () => {
  it('aumenta a vantagem de formação nos dois sentidos do duelo, sem garantir finalização', () => {
    const bonuses = [1, 2, 3, 4, 5].map(attributes.formationCounterBonusForAnalysisLevel);
    const attacking = bonuses.map(bonus => edgeChance(matchSim.formationMatchupEdge(bonus, 0), attributes.DUEL_SCALE));
    const defending = bonuses.map(bonus => edgeChance(matchSim.formationMatchupEdge(0, bonus), attributes.DUEL_SCALE));
    expect(attacking).toEqual([3, 3, 5, 5, 7].map(bonus => edgeChance(bonus, attributes.DUEL_SCALE)));
    expect(attacking[4]).toBeGreaterThan(attacking[0]);
    expect(defending[4]).toBeLessThan(defending[0]);
    expect(attacking[4]).toBeLessThan(1);
    expect(defending[4]).toBeGreaterThan(0);
  });
  it('mantém os cinco níveis da tática e da vantagem', () => {
    expect([1, 2, 3, 4, 5].map(level => matchSim.tacticStatBonus('defensive', 'defending', level))).toEqual([8, 16, 16, 24, 24]);
    expect([1, 2, 3, 4, 5].map(attributes.formationCounterBonusForAnalysisLevel)).toEqual([3, 3, 5, 5, 7]);
  });
  it('usa o nível do time tanto na tática quanto no confronto favorável', () => {
    const home = generateBotTeam('Casa', 0.8);
    const away = generateBotTeam('Fora', 0.8);
    home.formationId = '4-3-3';
    away.formationId = '4-4-2';
    home.playStyle = 'possession';
    home.clubProjects = createInitialClubProjects();
    home.clubProjects.levels.analysis = 5;
    const matchup = vi.spyOn(attributes, 'formationCounterBonusForAnalysisLevel');
    const effective = vi.spyOn(attributes, 'getEffectiveAttribute');
    try {
      matchSim.simulateMatch(home, away);
      expect(matchup).toHaveBeenCalledWith(5);
      expect(effective.mock.calls.some(([, , , , style, context]) => style === 'possession' && context?.analysisLevel === 5)).toBe(true);
    } finally { matchup.mockRestore(); effective.mockRestore(); }
  });

  it('melhorar o Núcleo de Análise muda o resultado com a mesma tática e elenco', () => {
    const base = withRandomSource(seededRandom(708), () => generateBotTeam('Base', 0.8));
    const team = (id: string, level: number) => {
      const clubProjects = createInitialClubProjects();
      clubProjects.levels.analysis = level;
      return { ...base, id, isBot: false, playStyle: 'possession', clubProjects, players: base.players.map(p => ({ ...p })) };
    };
    let levelOneWins = 0, levelFiveWins = 0, levelOneGoals = 0, levelFiveGoals = 0;
    for (let i = 0; i < 500; i++) {
      const run = (level: number) => withRandomSource(seededRandom(3100 + i), () =>
        matchSim.simulateMatch(team('home', level), team('away', 1), false, false, true, true));
      const first = run(1), upgraded = run(5);
      if (first.homeGoals > first.awayGoals) levelOneWins++;
      if (upgraded.homeGoals > upgraded.awayGoals) levelFiveWins++;
      levelOneGoals += first.homeGoals;
      levelFiveGoals += upgraded.homeGoals;
    }
    console.log('Análise e posse em 500 jogos com sementes pareadas', { levelOneWins, levelFiveWins, levelOneGoals, levelFiveGoals });
    expect(levelFiveWins).toBeGreaterThan(levelOneWins);
    expect(levelFiveGoals).toBeGreaterThan(levelOneGoals);
  });
});
