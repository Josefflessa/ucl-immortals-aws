import { describe, expect, it } from 'vitest';
import { createCompetitionFormat, DEFAULT_COMPETITION_FORMAT, validateCompetitionFormat } from '../competition';
import { COACHES, FORMATIONS, PLAYERS, type Player } from '../gameData';
import { canonicalClubName } from '../crests';
import { shapeCampaignProgress, withCampaignProgress } from '../engine/difficultyCurve';
import { calculateTeamStrength } from '../engine/strength';
import { DRAFT_VARIANT_POOL, VARIANT_FLAGS, generateDraftOptions } from '../engine/draft';
import { applyMatchDiscipline, cardScale, emergencyReplacementOptions, injuryScale, withMatchIntensity } from '../discipline';
import { generateBotTeam } from '../engine/bots';
import { simulateMatch } from '../engine/matchSim';
import { draftSlotIndex, getNeededPositions } from '../engine/draft';
import { seededRandom, withRandomSource } from '../random';
import { autofillAlbumPick } from './albumPick';
import { minimumSquadCost } from './pool';
import {
  ALL_CLUBS, BOT_GROWTHS, PRESET_GROUPS, RULE_PRESETS, poolFor, surpriseRuleSet, NUMERIC_RULES, STANDARD_RULES, REGULAR_RARITIES, botTeamFor, buildPool, cloneRuleSet, createStandardRules, describeRuleSections, describeRuleSet,
  autoPicksFor, autoPickSquad, withRulesIntensity, decodeRuleSet, diffFromStandard, draftOptionsForRules, encodeRuleSet, maxHumansFor, presetRules, isCustomRuleSet, maxPlayerGames, normalizeRuleSet, poolViability, validateRuleSet,
  STANDARD_BENCH_LIMIT, hubAreas, matchPlanAllowed, shopPriceFor, sellPriceFor, squadSizeFor, drawGroupStats, styleSlice, drawSubset,
  emergencyCardFilter, ALL_NATIONS, ALL_CREST_IDS, crestAllowed, crestChoicesFor, poolCrestIds, ALL_FORMATION_IDS, ALL_COACH_IDS, ALL_TRAIT_IDS, MIN_FORMATIONS, MIN_COACHES,
  type RuleSet,
} from './index';

const invalid = (patch: (rules: RuleSet) => void): string[] => {
  const rules = cloneRuleSet(STANDARD_RULES);
  patch(rules);
  return validateRuleSet(rules).errors.map(e => e.path);
};

describe('RuleSet padrão', () => {
  it('repete os números do jogo oficial e valida sem erro', () => {
    const result = validateRuleSet(STANDARD_RULES);
    expect(result.errors).toEqual([]);
    expect(STANDARD_RULES.format).toEqual(DEFAULT_COMPETITION_FORMAT);
    expect(buildPool(STANDARD_RULES)).toEqual(PLAYERS);
    expect(isCustomRuleSet(STANDARD_RULES)).toBe(false);
    expect(diffFromStandard(STANDARD_RULES)).toEqual([]);
  });

  it('valida e restaura o tempo de escolha sem alterar modelos antigos', () => {
    const rules = createStandardRules();
    rules.build.draftSeconds = 75;
    rules.build.albumPickMinutes = 12;
    expect(validateRuleSet(rules).errors).toEqual([]);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.build.draftSeconds).toBe(75);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.build.albumPickMinutes).toBe(12);
    expect(describeRuleSections(rules).flatMap(section => section.rows).find(row => row.label === 'Tempo por escolha')?.value).toBe('75 s');
    expect(invalid(r => { r.build.draftSeconds = 121; })).toContain('build.draftSeconds');
    expect(invalid(r => { r.build.albumPickMinutes = 16; })).toContain('build.albumPickMinutes');
    delete rules.build.draftSeconds;
    delete rules.build.albumPickMinutes;
    expect(normalizeRuleSet(rules).rules.build.draftSeconds).toBe(30);
    expect(normalizeRuleSet(rules).rules.build.albumPickMinutes).toBe(5);
  });

  it('valida e compartilha pontos da tabela, mantendo o padrão para modelos antigos', () => {
    const rules = createStandardRules();
    rules.tablePoints = { win: 5, draw: 2, loss: 1 };
    rules.tableTieBreak = 'wins';
    expect(validateRuleSet(rules).errors).toEqual([]);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.tablePoints).toEqual(rules.tablePoints);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.tableTieBreak).toBe('wins');
    expect(isCustomRuleSet(rules)).toBe(true);
    expect(describeRuleSections(rules).flatMap(section => section.rows).find(row => row.label === 'Pontos da tabela')?.value).toContain('5 por vitória');
    expect(invalid(r => { r.tablePoints = { win: 11, draw: 1, loss: 0 }; })).toContain('format.tablePoints');
    const legacy = createStandardRules();
    delete legacy.tablePoints;
    delete legacy.tableTieBreak;
    expect(validateRuleSet(legacy).rules.tablePoints).toEqual({ win: 3, draw: 1, loss: 0 });
    expect(normalizeRuleSet(legacy).rules.tablePoints).toEqual({ win: 3, draw: 1, loss: 0 });
    expect(normalizeRuleSet(legacy).rules.tableTieBreak).toBe('goalDifference');
  });

  it('acompanhar todas as partidas compartilha, conta como regra própria e dispensa o intervalo tático', () => {
    const rules = createStandardRules();
    rules.match.watchAllMatches = true;
    expect(validateRuleSet(rules).errors).toEqual([]);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.match.watchAllMatches).toBe(true);
    expect(isCustomRuleSet(rules)).toBe(true);
    expect(describeRuleSections(rules).flatMap(section => section.rows).find(row => row.label === 'Acompanhar todas as partidas')?.value).toBe('Ligado');
    rules.match.halftimePause = true;
    expect(validateRuleSet(rules).rules.match.halftimePause).toBeUndefined();
    expect(normalizeRuleSet(rules).rules.match.halftimePause).toBeUndefined();
    expect(normalizeRuleSet(createStandardRules()).rules.match.watchAllMatches).toBeUndefined();
    expect(invalid(r => { (r.match as any).watchAllMatches = 'sim'; })).toContain('match.watchAllMatches');
  });
  it('valida os itens da loja e mantém todos liberados em modelos antigos', () => {
    const rules = createStandardRules();
    rules.economy.shopItems = ['scout', 'coach'];
    expect(validateRuleSet(rules).errors).toEqual([]);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.economy.shopItems).toEqual(['scout', 'coach']);
    expect(invalid(r => { r.economy.shopItems = ['scout', 'scout']; })).toContain('economy.shopItems');
    delete rules.economy.shopItems;
    expect(normalizeRuleSet(rules).rules.economy.shopItems).toEqual(createStandardRules().economy.shopItems);
  });

  it('preserva o controle das missões e mantém o padrão nos modelos antigos', () => {
    const rules = createStandardRules();
    rules.missionsEnabled = false;
    expect(validateRuleSet(rules).rules.missionsEnabled).toBe(false);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.missionsEnabled).toBe(false);
    expect(diffFromStandard(rules)).toContain('club');
    expect(describeRuleSections(rules).flatMap(section => section.rows).find(row => row.label === 'Missões da competição')?.value).toBe('Desligadas');
    delete rules.missionsEnabled;
    expect(normalizeRuleSet(rules).rules.missionsEnabled).toBe(true);
  });

  it('não é personalizada só por trocar a dificuldade dos bots, mas é ao mexer em qualquer regra', () => {
    const hard = createStandardRules();
    hard.bots.difficulty = 'immortal';
    expect(isCustomRuleSet(hard)).toBe(false);
    const easy = createStandardRules();
    easy.build.vetoes = 10;
    expect(isCustomRuleSet(easy)).toBe(true);
    expect(diffFromStandard(easy)).toEqual(['build']);
    expect(isCustomRuleSet(null)).toBe(false);
  });
});

describe('validação por regra', () => {
  it('rejeita valores fora da faixa e fora do passo', () => {
    expect(invalid(r => { r.economy.startingPoints = -50; })).toContain('economy.startingPoints');
    expect(invalid(r => { r.economy.startingPoints = 10050; })).toContain('economy.startingPoints');
    expect(invalid(r => { r.economy.startingPoints = 75; })).toContain('economy.startingPoints');
    expect(invalid(r => { r.build.draftOptions = 0; })).toContain('build.draftOptions');
    expect(invalid(r => { r.build.draftOptions = 10; })).toContain('build.draftOptions');
    expect(invalid(r => { r.build.vetoes = -1; })).toContain('build.vetoes');
    expect(invalid(r => { r.build.vetoes = 1.5; })).toContain('build.vetoes');
    expect(invalid(r => { r.build.variantChancePct = 7; })).toContain('build.variantChancePct');
    expect(invalid(r => { r.build.variantChancePct = 105; })).toContain('build.variantChancePct');
  });

  it('rejeita raridades inválidas, vazias ou repetidas e notas trocadas', () => {
    expect(invalid(r => { r.pool.rarities = []; })).toContain('pool.rarities');
    expect(invalid(r => { r.pool.rarities = ['gold', 'gold']; })).toContain('pool.rarities');
    expect(invalid(r => { (r.pool.rarities as string[]) = ['unique']; })).toContain('pool.rarities');
    expect(invalid(r => { r.pool.minOverall = 90; r.pool.maxOverall = 80; })).toContain('pool.minOverall');
  });

  it('rejeita formato inválido, times ímpares e lixo', () => {
    expect(invalid(r => { r.format.teamCount = 3; })).toContain('format');
    expect(invalid(r => { r.format = createCompetitionFormat('league'); r.format.teamCount = 19; r.format.leagueRounds = 36; })).toContain('format');
    expect(invalid(r => { r.format = createCompetitionFormat('groups_knockout'); r.format.groupCount = 8; r.format.teamsPerGroup = 3; r.format.teamCount = 24; r.format.qualifiedPerGroup = 2; })).toContain('format');
    expect(validateRuleSet(null).errors.length).toBeGreaterThan(0);
    expect(validateRuleSet('x').errors.length).toBeGreaterThan(0);
    expect(validateRuleSet({ ...STANDARD_RULES, version: 99 }).errors.map(e => e.path)).toContain('version');
    expect(invalid(r => { (r.bots as { difficulty: string }).difficulty = 'facil'; })).toContain('bots.difficulty');
    expect(invalid(r => { (r.bots as { fromPool: unknown }).fromPool = 'sim'; })).toContain('bots.fromPool');
  });

  it('aceita formatos válidos com recompensas próprias, sem reescrever pelo preset', () => {
    const rules = createStandardRules();
    rules.format = createCompetitionFormat('league');
    rules.format.rewards.points.win = 500;
    rules.format.rewards.reinforcementOptions = 3;
    const result = validateRuleSet(rules);
    expect(result.errors).toEqual([]);
    expect(result.rules.format.rewards.points.win).toBe(500);
    expect(validateCompetitionFormat(result.rules.format)).toBeNull();
  });

  it('rejeita regras grandes demais', () => {
    const big = { ...cloneRuleSet(STANDARD_RULES), extra: 'x'.repeat(9000) };
    expect(validateRuleSet(big).errors[0].message).toMatch(/grandes/);
  });

  it('limites do registro batem com os da validação', () => {
    for (const [key, spec] of Object.entries(NUMERIC_RULES)) expect(spec.min).toBeLessThanOrEqual(spec.max), void key;
  });
});

describe('novas regras', () => {
  it('aceita uma única formação, tática, técnico e escudo e até 100% de características', () => {
    const rules = createStandardRules();
    rules.build.formations = ['4-3-3'];
    rules.build.coaches = [rules.build.coaches[0]];
    rules.build.tactics = ['defensive'];
    rules.build.crestMode = 'chosen';
    rules.build.crests = ['real-madrid'];
    rules.build.variantChancePct = 100;
    rules.bots.traitChancePct = 100;
    rules.club.start.analysis = 5;
    expect(validateRuleSet(rules).errors).toEqual([]);
    const bot = withRandomSource(seededRandom(71), () => botTeamFor(rules, 'Teste'));
    expect([bot.formationId, bot.coachId, bot.playStyle]).toEqual(['4-3-3', rules.build.coaches[0], 'defensive']);
    expect(bot.clubProjects?.levels.analysis).toBe(5);
  });

  it('adapta o número de cartas do híbrido ao tamanho do elenco', () => {
    const rules = createStandardRules();
    rules.build.method = 'hybrid';
    rules.build.reserves = 7;
    rules.build.autoPicks = 17;
    expect(validateRuleSet(rules).errors).toEqual([]);
    rules.build.reserves = 0;
    expect(validateRuleSet(rules).errors.map(issue => issue.path)).toContain('build.autoPicks');
    expect(normalizeRuleSet(rules).rules.build.autoPicks).toBe(10);
  });

  it('permite uma ou nove opções no draft', () => {
    const rules = createStandardRules();
    for (const count of [1, 9]) {
      rules.build.draftOptions = count;
      expect(validateRuleSet(rules).errors).toEqual([]);
      expect(withRandomSource(seededRandom(200 + count), () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], []))).toHaveLength(count);
    }
  });

  it('aceita ofertas de recrutamento e créditos por partida em faixas ampliadas', () => {
    const rules = createStandardRules();
    rules.format.rewards.reinforcementOptions = 1;
    rules.format.rewards.points.win = 10000;
    expect(validateRuleSet(rules).errors).toEqual([]);
    rules.format.rewards.reinforcementOptions = 8;
    expect(validateRuleSet(rules).errors).toEqual([]);
    rules.format.rewards.reinforcementOptions = 9;
    expect(validateRuleSet(rules).errors.map(issue => issue.path)).toContain('format');
  });

  it('prioriza uma posição natural no sorteio automático', () => {
    const template = PLAYERS.find(player => player.position === 'GK')!;
    const keeper = { ...template, id: 'keeper', position: 'GK' as const, draftDrawNation: template.nation };
    const secondary = { ...template, id: 'secondary', position: 'CAM' as const, secondaryPositions: ['CB'] };
    const natural = { ...template, id: 'natural', position: 'LB' as const, secondaryPositions: [] };
    const squad = autoPickSquad(2, '4-3-3', (_needed, ids) => ids.length === 0 ? [keeper] : [secondary, natural]);
    expect(squad[1]?.id).toBe('natural');
    expect(squad[0]?.draftDrawNation).toBeUndefined();
    expect(squad.some(player => player?.id === 'secondary')).toBe(false);
  });

  it('sorteia majoritariamente titulares na posição natural quando o pool é amplo', () => {
    const rules = createStandardRules();
    rules.build.method = 'random';
    const formation = FORMATIONS.find(item => item.id === '4-3-3')!;
    for (const seed of [31, 32, 33]) {
      const squad = withRandomSource(seededRandom(seed), () => autoPickSquad(13, formation.id, (needed, ids) => draftOptionsForRules(rules, needed, ids)));
      const native = formation.positions.filter((slot, index) => squad[index]?.position === slot.role).length;
      expect(native, `seed ${seed}`).toBeGreaterThanOrEqual(8);
    }
  });
  it('rejeita listas de formações e técnicos curtas, repetidas ou desconhecidas, e booleanos soltos', () => {
    expect(invalid(r => { r.build.formations = []; })).toContain('build.formations');
    expect(invalid(r => { r.build.formations = ['4-3-3', '4-3-3']; })).toContain('build.formations');
    expect(invalid(r => { r.build.formations = ['4-3-3', 'x-y-z']; })).toContain('build.formations');
    expect(invalid(r => { r.build.coaches = []; })).toContain('build.coaches');
    expect(invalid(r => { (r.club as { projects: unknown }).projects = 'sim'; })).toContain('club.projects');
    expect(invalid(r => { (r.match as { injuries: unknown }).injuries = 1; })).toContain('match.injuries');
    expect(invalid(r => { (r.match as { cards: unknown }).cards = 'muito'; })).toContain('match.cards');
    expect(invalid(r => { (r.economy as { bets: unknown }).bets = undefined; })).toContain('economy.bets');
    expect(invalid(r => { r.build.autoPicks = 18; })).toContain('build.autoPicks');
    expect(invalid(r => { r.bots.traitChancePct = 12; })).toContain('bots.traitChancePct');
    expect(invalid(r => { (r.build as { method: string }).method = 'leilao'; })).toContain('build.method');
    expect(invalid(r => { r.build.auctionBudget = 100; })).toContain('build.auctionBudget');
    expect(invalid(r => { r.build.auctionSeconds = 5; })).toContain('build.auctionSeconds');
    expect(invalid(r => { r.build.auctionPoolMultiplier = 6; })).toContain('build.auctionPoolMultiplier');
    expect(invalid(r => { (r.build as Record<string, unknown>).auctionShowRemaining = 'sim'; })).toContain('build.auctionShowRemaining');
    expect(invalid(r => { r.build.auctionMinBids!.gold = 3; })).toContain('build.auctionMinBids');
    const auction = presetRules('leilao');
    expect(auction.build.method).toBe('auction');
    expect(validateRuleSet(auction).errors).toEqual([]);
  });

  it('a capacidade do pool cresce com cartas e a sala nunca passa de 8', () => {
    expect(poolViability(STANDARD_RULES).capacity).toBeGreaterThanOrEqual(8);
    const legends = cloneRuleSet(STANDARD_RULES);
    legends.pool.rarities = ['legendary', 'immortal'];
    expect(maxHumansFor(STANDARD_RULES)).toBe(8);
    expect(maxHumansFor(legends)).toBeLessThanOrEqual(8);
    expect(maxHumansFor(legends)).toBeGreaterThanOrEqual(1);
  });

  it('o código de compartilhamento vai e volta, e lixo é recusado', () => {
    const rules = presetRules('hardcore');
    const code = encodeRuleSet(rules);
    expect(code.startsWith('UCLR1.')).toBe(true);
    expect(decodeRuleSet(code)?.rules).toEqual(rules);
    expect(decodeRuleSet(`  ${code}  `)?.rules).toEqual(rules);
    for (const bad of ['', 'abc', 'UCLR1.', 'UCLR1.!!!', 'UCLR9.abc', `UCLR1.${btoa('[]')}`]) expect(decodeRuleSet(bad)).toBeNull();
  });

  it('um código fora da faixa abre ajustado em vez de quebrar', () => {
    const rules = presetRules('classico');
    rules.build.vetoes = 999;
    const decoded = decodeRuleSet(encodeRuleSet(rules));
    expect(decoded?.rules.build.vetoes).toBe(100);
    expect(decoded?.adjusted.length).toBeGreaterThan(0);
  });

  it('quantas cartas saem sorteadas', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    expect(autoPicksFor(rules)).toBe(0);
    rules.build.method = 'hybrid';
    rules.build.autoPicks = 5;
    expect(autoPicksFor(rules)).toBe(5);
    rules.build.method = 'random';
    expect(autoPicksFor(rules)).toBe(13);
  });
});

describe('o jogo oficial não muda', () => {
  const needed = ['GK'];
  const same = <T,>(make: () => T) => {
    const a = withRandomSource(seededRandom(77), make);
    const b = withRandomSource(seededRandom(77), make);
    expect(a).toEqual(b);
    return a;
  };

  it('as regras padrão sorteiam exatamente as mesmas opções do draft oficial, com a mesma semente', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const official = withRandomSource(seededRandom(seed), () => generateDraftOptions(['GK', 'CB', 'ST'], []));
      const standard = withRandomSource(seededRandom(seed), () => draftOptionsForRules(STANDARD_RULES, ['GK', 'CB', 'ST'], []));
      expect(standard).toEqual(official);
    }
    same(() => generateDraftOptions(needed, []));
  });

  it('os parâmetros novos do motor, quando omitidos, valem os padrões do jogo', () => {
    for (const seed of [11, 12, 13]) {
      const implicit = withRandomSource(seededRandom(seed), () => generateDraftOptions(['CM', 'ST'], []));
      const explicit = withRandomSource(seededRandom(seed), () => generateDraftOptions(['CM', 'ST'], [], 6, 0, 0.25, PLAYERS, DRAFT_VARIANT_POOL));
      expect(explicit).toEqual(implicit);
    }
  });

  it('a frequência normal (e a ausência de regras) simula exatamente a mesma partida, com a mesma semente', () => {
    const play = (wrap: <T>(fn: () => T) => T) => withRandomSource(seededRandom(42), () => {
      const home = generateBotTeam('Casa', 0.8);
      const away = generateBotTeam('Fora', 0.8);
      return wrap(() => simulateMatch(home, away));
    });
    const plain = play(fn => fn());
    expect(play(fn => withMatchIntensity({ injuries: 1, cards: 1 }, fn))).toEqual(plain);
    expect(play(fn => withRulesIntensity(null, fn))).toEqual(plain);
    expect(play(fn => withRulesIntensity(STANDARD_RULES as RuleSet, fn))).toEqual(plain);
  });

  it('a frequência liga, desliga, aumenta e diminui lesões e cartões, e o escopo sempre volta ao normal', () => {
    const count = (scale: { injuries?: number; cards?: number }, type: string) => withRandomSource(seededRandom(7), () => {
      let total = 0;
      for (let i = 0; i < 80; i++) {
        const home = generateBotTeam('Casa', 0.8);
        const away = generateBotTeam('Fora', 0.8);
        total += withMatchIntensity(scale, () => simulateMatch(home, away)).events.filter(event => event.type === type).length;
      }
      return total;
    });
    expect(count({ injuries: 0 }, 'injury')).toBe(0);
    expect(count({ cards: 0 }, 'yellow')).toBe(0);
    expect(count({ cards: 0 }, 'red')).toBe(0);
    expect(count({ injuries: 3 }, 'injury')).toBeGreaterThan(count({ injuries: 1 }, 'injury'));
    expect(count({ injuries: 0.5 }, 'injury')).toBeLessThan(count({ injuries: 1 }, 'injury'));
    expect(count({ cards: 3 }, 'yellow')).toBeGreaterThan(count({ cards: 1 }, 'yellow'));
    expect(count({ cards: 0.5 }, 'yellow')).toBeLessThan(count({ cards: 1 }, 'yellow'));
    expect(() => withMatchIntensity({ injuries: 3 }, () => { throw new Error('x'); })).toThrow();
    expect(injuryScale()).toBe(1);
    expect(cardScale()).toBe(1);
  });

  it('a duração da lesão e o Departamento Médico não dependem das regras', () => {
    const injury = [{ type: 'injury', teamId: 'a', playerId: 'p1' }] as never[];
    const run = (duration: number) => applyMatchDiscipline({}, ['a'], [{ homeTeamId: 'a', awayTeamId: 'b', events: injury }], () => 'x', () => 0.99, () => duration);
    expect(run(1).newInjuries[0].games).toBe(1);
    expect(run(2).newInjuries[0].games).toBe(2);
    expect(run(0).newInjuries[0].games).toBe(3);
  });
});

describe('características liberadas', () => {
  it('100% aplica uma característica liberada em todas as opções elegíveis do draft', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.variantChancePct = 100;
    rules.traits.allowed = ['idolo'];
    const options = withRandomSource(seededRandom(191), () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], []));
    expect(options.length).toBeGreaterThan(0);
    expect(options.every(player => player.idolo)).toBe(true);
  });
  it('só as liberadas saem no draft e nos bots, e vazio não sorteia nenhuma', () => {
    const flags = (cards: Array<Record<string, unknown>>) => cards.flatMap(card => VARIANT_FLAGS.filter(flag => card[flag as string]));
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.variantChancePct = 60;
    rules.traits.allowed = ['coringa', 'idolo'];
    const drawn = withRandomSource(seededRandom(5), () => Array.from({ length: 60 }, () => draftOptionsForRules(rules, [], [])).flat());
    const seen = new Set(flags(drawn as never));
    expect(seen.size).toBeGreaterThan(0);
    for (const flag of Array.from(seen)) expect(['coringa', 'idolo']).toContain(flag);
    rules.traits.allowed = [];
    const none = withRandomSource(seededRandom(5), () => Array.from({ length: 30 }, () => draftOptionsForRules(rules, [], [])).flat());
    expect(flags(none as never)).toHaveLength(0);
    rules.bots.traitChancePct = 50;
    rules.traits.allowed = ['idolo'];
    const botFlags = withRandomSource(seededRandom(9), () => flags(Array.from({ length: 3 }, (_, i) => botTeamFor(rules, `Bot ${i}`)).flatMap(bot => bot.players.slice(0, 11)) as never));
    for (const flag of botFlags) expect(flag).toBe('idolo');
  });

  it('rejeita característica desconhecida e aceita lista vazia', () => {
    expect(invalid(r => { r.traits.allowed = ['inexistente']; })).toContain('traits.allowed');
    expect(invalid(r => { r.traits.allowed = []; })).toEqual([]);
    expect(invalid(r => { r.traits.allowed = ['coringa', 'coringa']; })).toContain('traits.allowed');
    expect(invalid(r => { r.economy.betCap = 25; })).toContain('economy.betCap');
    expect(invalid(r => { r.club.max.medical = 6; })).toContain('club.max');
    expect(invalid(r => { r.club.start.medical = 4; r.club.max.medical = 3; })).toContain('club.start');
    expect(invalid(r => { delete (r.club.start as Record<string, number>).medical; })).toContain('club.start');
  });
});

describe('pool do Álbum', () => {
  it('recusa pool que conta as mesmas cartas para posições concorrentes sem conseguir preencher o time', () => {
    const rules = createStandardRules();
    rules.build.formations = ['4-3-3'];
    const make = (position: string, count: number, secondaryPositions: string[]) => Array.from({ length: count }, (_, index) => ({
      ...PLAYERS[0], id: `${position}-${index}`, position, secondaryPositions, learnedPositions: [], masteredPositions: [],
    }));
    const cards = [
      ...make('GK', 4, ['GK']),
      ...make('LB', 6, ['CB', 'RB', 'CM', 'CDM']),
      ...make('LW', 4, ['LW']), ...make('RW', 4, ['RW']), ...make('ST', 14, ['ST']),
    ];
    const result = poolViability(rules, cards);
    expect(result.ok).toBe(false);
    expect(result.capacity).toBe(0);
    expect(result.problems.join(' ')).toContain('não completam todas as posições');
  });

  const albumRules = (ids: string[] | undefined) => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.pool.source = 'album';
    if (ids) rules.pool.albumIds = ids;
    return rules;
  };

  it('só as cartas do Álbum entram no pool, e um Álbum pequeno demais não serve', () => {
    const owned = PLAYERS.slice(0, 1500).map(p => p.id);
    expect(buildPool(albumRules(owned)).every(p => owned.includes(p.id))).toBe(true);
    expect(buildPool(albumRules(owned)).length).toBeGreaterThan(1000);
    const few = albumRules(PLAYERS.slice(0, 6).map(p => p.id));
    expect(poolViability(few).ok).toBe(false);
    expect(validateRuleSet(few).errors.map(e => e.path)).toContain('pool');
  });

  it('um modelo com o Álbum como fonte vale sem as cartas, mas não para jogar', () => {
    const model = albumRules(undefined);
    expect(validateRuleSet(model).errors).toEqual([]);
    expect(validateRuleSet(model, { forPlay: true }).errors.map(e => e.path)).toContain('pool');
  });

  it('as cartas do Álbum não contam no limite de tamanho, e a lista inválida é recusada', () => {
    const owned = PLAYERS.slice(0, 2000).map(p => p.id);
    expect(validateRuleSet(albumRules(owned), { forPlay: true }).errors).toEqual([]);
    const bad = albumRules(owned) as unknown as { pool: { albumIds: unknown } };
    bad.pool.albumIds = [1, 2];
    expect(validateRuleSet(bad).errors.map(e => e.path)).toContain('pool.albumIds');
  });

  it('os bots nunca recrutam do Álbum e a campanha salva guarda as cartas congeladas', () => {
    const few = albumRules(PLAYERS.slice(0, 40).map(p => p.id));
    const bot = withRandomSource(seededRandom(3), () => botTeamFor(few, 'Bot'));
    expect(bot.players.length).toBeGreaterThanOrEqual(11);
    const owned = PLAYERS.slice(0, 1500).map(p => p.id);
    const restored = normalizeRuleSet(albumRules(owned)).rules;
    expect(restored.pool.source).toBe('album');
    expect(restored.pool.albumIds).toEqual(owned);
    expect(normalizeRuleSet(albumRules(undefined)).rules.pool.albumIds).toBeUndefined();
  });
});

describe('normalização gentil', () => {
  it('completa o que falta e puxa para a faixa', () => {
    const { rules, adjusted } = normalizeRuleSet({ build: { vetoes: 999, draftOptions: 5 }, economy: { startingPoints: 130 } });
    expect(rules.build.vetoes).toBe(100);
    expect(rules.build.draftOptions).toBe(5);
    expect(rules.economy.startingPoints).toBe(150);
    expect(adjusted.length).toBeGreaterThan(0);
    expect(validateRuleSet(rules).errors).toEqual([]);
  });

  it('volta ao padrão quando nada se aproveita', () => {
    expect(normalizeRuleSet(null).rules).toEqual(STANDARD_RULES);
    expect(normalizeRuleSet({ pool: { rarities: ['bronze'], minOverall: 95, maxOverall: 99 } }).rules).toEqual(STANDARD_RULES);
  });
});

describe('pool', () => {
  it('é viável com filtros comuns e inviável com filtros extremos', () => {
    expect(poolViability(STANDARD_RULES).ok).toBe(true);
    const legends = cloneRuleSet(STANDARD_RULES);
    legends.pool.rarities = ['legendary', 'immortal'];
    expect(poolViability(legends).ok).toBe(true);
    const tiny = cloneRuleSet(STANDARD_RULES);
    tiny.pool.minOverall = 95;
    const result = poolViability(tiny);
    expect(result.ok).toBe(false);
    expect(result.problems.length).toBeGreaterThan(0);
    expect(validateRuleSet(tiny).errors.map(e => e.path)).toContain('pool');
  });

  it('descreve o resumo e o máximo de jogos', () => {
    const { lines, maxGames } = describeRuleSet(STANDARD_RULES);
    expect(lines.length).toBeGreaterThan(3);
    expect(maxGames).toBe(8 + 2 + 2 * 3 + 1);
    expect(maxPlayerGames(createCompetitionFormat('knockout'))).toBe(3 + 1);
  });
});

/** Sorteio simples, determinístico: o fuzz precisa repetir igual. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000;
}

function randomRules(rand: () => number): RuleSet {
  const rules = createStandardRules();
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const formatId = pick(['league', 'league_knockout', 'groups_knockout', 'knockout'] as const);
  rules.format = createCompetitionFormat(formatId);
  if (formatId === 'league_knockout') {
    rules.format.teamCount = pick([16, 20, 24, 30, 36]);
    rules.format.leagueRounds = 1 + Math.floor(rand() * (rules.format.teamCount - 1));
    rules.format.qualifiedTeams = Math.min(rules.format.teamCount, pick([16, 20, 24]));
  }
  if (formatId === 'knockout') rules.format.teamCount = pick([4, 8, 16]);
  if (rand() < 0.5) rules.pool.rarities = REGULAR_RARITIES.filter(() => rand() < 0.7);
  rules.pool.minOverall = Math.floor(rand() * 96);
  rules.pool.maxOverall = Math.floor(rand() * 100);
  rules.build.draftOptions = 2 + Math.floor(rand() * 6);
  rules.build.vetoes = Math.floor(rand() * 12);
  rules.build.variantChancePct = pick([0, 5, 25, 60, 65, 7]);
  rules.economy.startingPoints = pick([0, 50, 2000, 75, 2500]);
  rules.bots.difficulty = pick(['bronze', 'silver', 'gold', 'legendary', 'immortal'] as const);
  rules.bots.fromPool = rand() < 0.7;
  rules.bots.traitChancePct = pick([0, 5, 50, 55, 7]);
  rules.build.method = pick(['draft', 'random', 'draft']);
  return rules;
}

/** Draft completo (13 rodadas) e os bots do formato, como a campanha faz. */
function runCampaign(rules: RuleSet, seed: number) {
  return withRandomSource(seededRandom(seed), () => {
    const formation = FORMATIONS[seed % FORMATIONS.length];
    const drafted: (Player | undefined)[] = Array(13).fill(undefined);
    let vetoes = rules.build.vetoes;
    for (let round = 1; round <= 13; round++) {
      const ids = drafted.filter((p): p is Player => !!p).map(p => p.id);
      const needed = getNeededPositions(formation.id, drafted);
      let options = draftOptionsForRules(rules, needed, ids);
      expect(options.length).toBeGreaterThan(0);
      if (vetoes > 0 && round % 3 === 0) { vetoes--; options = draftOptionsForRules(rules, needed, ids); expect(options.length).toBeGreaterThan(0); }
      const target = options.find(o => draftSlotIndex(formation.id, drafted, o) !== -1) ?? options[0];
      let index = round <= 11 ? draftSlotIndex(formation.id, drafted, target) : drafted.findIndex((p, i) => i >= 11 && !p);
      if (index === -1) index = drafted.findIndex(p => !p);
      expect(index).toBeGreaterThanOrEqual(0);
      drafted[index] = target;
    }
    expect(drafted.filter(Boolean)).toHaveLength(13);
    const bots = Array.from({ length: Math.min(rules.format.teamCount - 1, 6) }, (_, i) => botTeamFor(rules, `Bot ${i}`));
    for (const bot of bots) {
      expect(bot.players.length).toBeGreaterThanOrEqual(11);
      expect(new Set(bot.players.slice(0, 11).map(p => p.id)).size).toBe(11);
      expect(bot.players.some(p => p.position === 'GK')).toBe(true);
    }
    return bots.length;
  });
}

describe('fuzz: regras aceitas nunca quebram a campanha em lote', () => {
  it('valida milhares de conjuntos aleatórios e roda os aceitos', () => {
    const rand = lcg(2026);
    let accepted = 0;
    let rejected = 0;
    for (let i = 0; i < 3000; i++) {
      const rules = randomRules(rand);
      const result = validateRuleSet(rules);
      if (result.errors.length > 0) { rejected++; continue; }
      accepted++;
      // Rodar tudo seria lento: o draft e os bots de uma amostra dos aceitos.
      if (accepted % 30 === 0) runCampaign(result.rules, i + 1);
    }
    expect(accepted).toBeGreaterThan(100);
    expect(rejected).toBeGreaterThan(100);
  }, 120_000);

  it('pool mínimo aceito ainda fecha o draft e os bots', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    let low = 95;
    for (; low >= 0; low--) {
      rules.pool.minOverall = low;
      if (poolViability(rules).ok) break;
    }
    expect(low).toBeGreaterThan(60);
    for (let seed = 1; seed <= 5; seed++) runCampaign(rules, seed);
  }, 120_000);
});

describe('estilo do draft', () => {
  const avg = (style: 'free' | 'strong' | 'modest') => {
    const rules = createStandardRules();
    rules.build.draftStyle = style;
    const cards = withRandomSource(seededRandom(11), () => Array.from({ length: 40 }, () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], [])).flat());
    return cards.reduce((sum, card) => sum + card.overall, 0) / cards.length;
  };
  it('craques sobem a nota média e azarão desce, sem nunca deixar a rodada vazia', () => {
    expect(avg('strong')).toBeGreaterThan(avg('free'));
    expect(avg('modest')).toBeLessThan(avg('free'));
  });
  it('modelos antigos sem o campo seguem como livre e valor inválido é recusado', () => {
    const old = createStandardRules() as unknown as { build: Record<string, unknown> };
    delete old.build.draftStyle;
    expect(validateRuleSet(old).errors).toHaveLength(0);
    old.build.draftStyle = 'xyz';
    expect(validateRuleSet(old).errors.map(e => e.path)).toContain('build.draftStyle');
  });
});

describe('países', () => {
  it('o filtro limita o pool e a validação recusa país inexistente', () => {
    const rules = createStandardRules();
    rules.pool.nations = ['Brasil'];
    expect(buildPool(rules).every(p => p.nation === 'Brasil')).toBe(true);
    expect(poolViability(rules).ok).toBe(true);
    expect(invalid(r => { r.pool.nations = ['Narnia']; })).toContain('pool.nations');
  });
  it('país sorteado oferece opções de um único país e varia entre escolhas', () => {
    const rules = createStandardRules();
    rules.build.draftStyle = 'nation';
    const sets = withRandomSource(seededRandom(3), () => Array.from({ length: 30 }, () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], [])));
    for (const options of sets) expect(new Set(options.map(p => p.nation)).size).toBe(1);
    for (const options of sets) expect(options.every(p => p.draftDrawNation === p.nation)).toBe(true);
    expect(new Set(sets.map(o => o[0].nation)).size).toBeGreaterThan(3);
  });
  it('clube sorteado registra o clube da oferta e o elenco sorteado não leva a marca', () => {
    const rules = createStandardRules();
    rules.build.draftStyle = 'club';
    const sets = withRandomSource(seededRandom(3), () => Array.from({ length: 20 }, () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], [])));
    for (const options of sets) {
      expect(new Set(options.map(p => canonicalClubName(p.club))).size).toBe(1);
      expect(options.every(p => p.draftDrawClub === canonicalClubName(p.club) && p.draftDrawNation === undefined)).toBe(true);
    }
    const squad = withRandomSource(seededRandom(3), () => autoPickSquad(3, '4-3-3', (needed, taken) => draftOptionsForRules(rules, needed, taken)));
    expect(squad.filter(Boolean).every(card => card && card.draftDrawClub === undefined)).toBe(true);
  });
});

describe('opções do draft', () => {
  it('as opções de um Álbum limitado mantêm uma forma de completar o elenco sem teto de nota', () => {
    const rules = createStandardRules();
    const formation = FORMATIONS[0];
    const complete = autofillAlbumPick(rules, formation.id, Array(13).fill(undefined));
    expect(complete.every(Boolean)).toBe(true);
    rules.pool.source = 'album';
    rules.pool.albumIds = complete.map(card => card!.id);
    const drafted = Array(13).fill(undefined) as (Player | undefined)[];
    const needed = getNeededPositions(formation.id, drafted);
    const options = draftOptionsForRules(rules, needed, []);
    expect(options.length).toBeGreaterThan(0);
    for (const card of options) {
      const next = [...drafted];
      next[draftSlotIndex(formation.id, next, card)] = card;
      const remaining = getNeededPositions(formation.id, next);
      const pool = poolFor(rules).filter(candidate => candidate.id !== card.id);
      expect(minimumSquadCost(pool, remaining, 2)).toBeLessThan(Infinity);
    }
  });

  it('sorteio automático não depende da quantidade de opções escondida do draft', () => {
    const rules = createStandardRules();
    rules.build.method = 'random';
    rules.build.draftStyle = 'nation';
    const draw = (count: number) => {
      rules.build.draftOptions = count;
      return withRandomSource(seededRandom(121), () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], []).map(player => player.id));
    };
    expect(draw(3)).toEqual(draw(6));
  });

  it('o resumo omite regras inativas e mostra o estilo do elenco sorteado', () => {
    const rules = createStandardRules();
    rules.build.method = 'random';
    rules.build.draftStyle = 'strong';
    rules.traits.allowed = [];
    rules.bots.traitChancePct = 20;
    rules.match.cards = 'off';
    rules.format = createCompetitionFormat('league');
    const rows = describeRuleSections(rules).flatMap(section => section.rows);
    expect(rows).toContainEqual(expect.objectContaining({ label: 'Estilo do sorteio' }));
    expect(rows.map(row => row.label)).not.toEqual(expect.arrayContaining(['Cartas por escolha', 'Vetos', 'Cartas com característica', 'Bots com característica', 'Suspensões', 'Prorrogação no mata-mata']));
    expect(describeRuleSet(rules).lines.join(' ')).not.toMatch(/20% com característica|pênaltis/);
  });
  it('ignora o teto de modelos antigos ao validar e compartilhar', () => {
    const old = createStandardRules();
    old.build.overallCap = 400;
    const checked = validateRuleSet(old);
    expect(checked.errors).toHaveLength(0);
    expect(checked.rules.build.overallCap).toBe(0);
    expect(normalizeRuleSet(old).rules.build.overallCap).toBe(0);
    expect(decodeRuleSet(encodeRuleSet(old))?.rules.build.overallCap).toBe(0);
    const draw = (rules: typeof old) => withRandomSource(seededRandom(51), () => draftOptionsForRules(rules, ['GK', 'CB', 'ST'], []).map(p => p.id));
    expect(draw(old)).toEqual(draw(createStandardRules()));
  });
});

describe('clubes', () => {
  const invalid = (tweak: (rules: RuleSet) => void) => { const r = createStandardRules(); tweak(r); return validateRuleSet(r).errors.map(e => e.path); };

  it('filtra o pool pelo clube e combina com o país', () => {
    const rules = createStandardRules();
    rules.pool.clubs = ['Real Madrid', 'Barcelona'];
    const pool = poolFor(rules);
    expect(pool.length).toBeGreaterThan(50);
    expect(pool.every(p => ['Real Madrid', 'Barcelona'].includes(canonicalClubName(p.club)))).toBe(true);
    rules.pool.nations = ['Brasil'];
    expect(poolFor(rules).every(p => p.nation === 'Brasil')).toBe(true);
  });

  it('recusa clube que não existe ou repetido e avisa quando o pool não fecha', () => {
    expect(invalid(r => { r.pool.clubs = ['Clube Fantasma']; })).toContain('pool.clubs');
    expect(invalid(r => { r.pool.clubs = ['Real Madrid', 'Real Madrid']; })).toContain('pool.clubs');
    expect(invalid(r => { r.pool.clubs = [ALL_CLUBS[0]]; r.pool.nations = ['Brasil']; r.pool.rarities = ['immortal']; })).toContain('pool');
  });

  it('modelo sem a regra abre com o padrão e conta como diferente do padrão só quando muda', () => {
    const old = createStandardRules() as unknown as { pool: Record<string, unknown> };
    delete old.pool.clubs;
    expect(validateRuleSet(old).errors).toHaveLength(0);
    expect(normalizeRuleSet(old).rules.pool.clubs).toEqual([]);
    const rules = createStandardRules();
    expect(isCustomRuleSet(rules)).toBe(false);
    rules.pool.clubs = ['Real Madrid'];
    expect(diffFromStandard(rules)).toContain('pool');
  });
});

describe('evolução dos bots', () => {
  it('só o padrão segue a curva oficial e os outros ficam dentro dela, todos terminando na mesma final', () => {
    expect(shapeCampaignProgress(0.5, undefined)).toBe(0.5);
    expect(shapeCampaignProgress(0.5, 'standard')).toBe(0.5);
    expect(shapeCampaignProgress(0.5, 'flat')).toBe(0);
    expect(shapeCampaignProgress(0.5, 'late')).toBeLessThan(0.5);
    expect(shapeCampaignProgress(0.5, 'early')).toBeGreaterThan(0.5);
    for (const growth of BOT_GROWTHS) {
      expect(shapeCampaignProgress(0, growth)).toBe(0);
      if (growth !== 'flat') expect(shapeCampaignProgress(1, growth)).toBe(1);
    }
  });

  it('marca o time do bot só quando não é o padrão, e a força acompanha', () => {
    const rules = createStandardRules();
    expect(withRandomSource(seededRandom(4), () => botTeamFor(rules, 'Alfa')).botGrowth).toBeUndefined();
    rules.bots.growth = 'flat';
    const flat = withRandomSource(seededRandom(4), () => botTeamFor(rules, 'Alfa'));
    expect(flat.botGrowth).toBe('flat');
    const late = { ...flat, botGrowth: undefined };
    const coach = COACHES.find(c => c.id === flat.coachId)!;
    const at = (team: typeof flat) => calculateTeamStrength(withCampaignProgress(team, 1), coach, { passing: 0, pace: 0, special: 0 }, 0);
    expect(at(flat)).toBeLessThan(at(late));
  });

  it('valida o valor e completa modelos antigos', () => {
    const rules = createStandardRules();
    (rules.bots as unknown as { growth: string }).growth = 'turbo';
    expect(validateRuleSet(rules).errors.map(e => e.path)).toContain('bots.growth');
    const old = createStandardRules() as unknown as { bots: Record<string, unknown> };
    delete old.bots.growth;
    expect(validateRuleSet(old).errors).toHaveLength(0);
    expect(normalizeRuleSet(old).rules.bots.growth).toBe('standard');
    const changed = createStandardRules();
    changed.bots.growth = 'late';
    expect(isCustomRuleSet(changed)).toBe(true);

    const fast = createStandardRules();
    fast.match.clockSeconds = 10;
    expect(validateRuleSet(fast).errors).toHaveLength(0);
    expect(isCustomRuleSet(fast)).toBe(true);
    expect(decodeRuleSet(encodeRuleSet(fast))?.rules.match.clockSeconds).toBe(10);
    const badClock = createStandardRules();
    badClock.match.clockSeconds = 2;
    expect(validateRuleSet(badClock).errors.map(e => e.path)).toContain('match.clockSeconds');
  });

  it('valida, normaliza, aplica e compartilha base e curva customizadas dos bots', () => {
    const rules = createStandardRules();
    rules.bots.baseOverall = 92;
    rules.bots.chemPct = 100;
    rules.bots.startPct = 90;
    rules.bots.endPct = 190;
    rules.bots.uniques = 3;
    const checked = validateRuleSet(rules);
    expect(checked.errors).toHaveLength(0);
    expect(checked.warnings.map(w => w.path)).toContain('bots.endPct');
    expect(isCustomRuleSet(rules)).toBe(true);
    const strongBot = withRandomSource(seededRandom(7), () => botTeamFor(rules, 'Alfa'));
    expect(strongBot.botStartPct).toBe(90);
    expect(strongBot.botEndPct).toBe(190);
    expect(strongBot.players.slice(0, 11).filter(p => p.rarity === 'unique')).toHaveLength(3);
    const weakRules = createStandardRules();
    weakRules.bots.baseOverall = 70;
    weakRules.bots.chemPct = 0;
    const weakBot = withRandomSource(seededRandom(7), () => botTeamFor(weakRules, 'Beta'));
    const avgOvr = (t: typeof strongBot) => t.players.slice(0, 11).reduce((s, p) => s + p.overall, 0) / 11;
    expect(avgOvr(strongBot)).toBeGreaterThan(avgOvr(weakBot) + 8);
    const back = decodeRuleSet(encodeRuleSet(rules));
    expect(back?.rules.bots.baseOverall).toBe(92);
    expect(back?.rules.bots.chemPct).toBe(100);
    expect(back?.rules.bots.startPct).toBe(90);
    expect(back?.rules.bots.endPct).toBe(190);
    expect(back?.rules.bots.uniques).toBe(3);

    const bad = createStandardRules();
    bad.bots.baseOverall = 50;
    bad.bots.chemPct = 33; // fora do passo de 5
    bad.bots.startPct = 40;
    bad.bots.endPct = 155; // fora do passo de 2
    bad.bots.uniques = 12;
    const badErrors = validateRuleSet(bad).errors.map(e => e.path);
    expect(badErrors).toContain('bots.baseOverall');
    expect(badErrors).toContain('bots.chemPct');
    expect(badErrors).toContain('bots.startPct');
    expect(badErrors).toContain('bots.endPct');
    expect(badErrors).toContain('bots.uniques');
  });
});

describe('modelos prontos e Surpreenda-me', () => {
  it('todo modelo pronto valida, cada grupo tem modelos e os ids não repetem', () => {
    expect(new Set(RULE_PRESETS.map(p => p.id)).size).toBe(RULE_PRESETS.length);
    for (const preset of RULE_PRESETS) {
      expect(validateRuleSet(preset.rules).errors, preset.id).toHaveLength(0);
      expect(PRESET_GROUPS.map(g => g.id)).toContain(preset.group);
    }
    for (const group of PRESET_GROUPS) expect(RULE_PRESETS.some(p => p.group === group.id)).toBe(true);
  });

  it('sorteios sempre dão regras válidas e variam', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const rules = surpriseRuleSet(seededRandom(seed));
      expect(validateRuleSet(rules).errors, `semente ${seed}`).toHaveLength(0);
      seen.add(JSON.stringify(rules));
    }
    expect(seen.size).toBeGreaterThan(100);
  });

  it('o código de compartilhamento guarda clubes e evolução, inclusive com acentos', () => {
    const rules = createStandardRules();
    rules.pool.clubs = ALL_CLUBS.filter(c => /[^\x00-\x7f]/.test(c)).slice(0, 3);
    rules.bots.growth = 'early';
    const back = decodeRuleSet(encodeRuleSet(rules));
    expect(back?.rules.pool.clubs).toEqual(rules.pool.clubs);
    expect(back?.rules.bots.growth).toBe('early');
  });
});

describe('resumo em seções', () => {
  it('as regras padrão não marcam nada como alterado e uma mudança marca só a linha dela', () => {
    const std = createStandardRules();
    expect(describeRuleSections(std).flatMap(section => section.rows).filter(row => row.changed)).toEqual([]);
    const custom = createStandardRules();
    custom.match.cards = 'off';
    const changed = describeRuleSections(custom).flatMap(section => section.rows).filter(row => row.changed);
    expect(changed.map(row => row.label)).toEqual(['Cartões']);
    expect(changed[0].value).toBe('Desligadas');
  });
});

describe('reservas e limite do banco', () => {
  it('o padrão é 2 reservas e o limite do jogo, e o resumo não marca nada', () => {
    const std = createStandardRules();
    expect(std.build.reserves).toBe(2);
    expect(std.build.benchLimit).toBe(STANDARD_BENCH_LIMIT);
    expect(squadSizeFor(std)).toBe(13);
    expect(squadSizeFor(null)).toBe(13);
  });

  it('valida os limites e exige o limite do banco maior ou igual às reservas', () => {
    const ok = createStandardRules();
    ok.build.reserves = 5; ok.build.benchLimit = 5;
    expect(validateRuleSet(ok).errors).toHaveLength(0);
    const big = createStandardRules();
    big.build.benchLimit = 40;
    expect(validateRuleSet(big).errors).toHaveLength(0);
    big.build.benchLimit = 41;
    expect(validateRuleSet(big).errors.map(e => e.path)).toContain('build.benchLimit');
    const bad = createStandardRules();
    bad.build.reserves = 6; bad.build.benchLimit = 4;
    expect(validateRuleSet(bad).errors.map(e => e.path)).toContain('build.benchLimit');
    const out = createStandardRules();
    out.build.reserves = 9;
    expect(validateRuleSet(out).errors.map(e => e.path)).toContain('build.reserves');
  });

  it('modelos e códigos antigos, sem os campos, entram com o padrão', () => {
    const old = JSON.parse(JSON.stringify(createStandardRules()));
    delete old.build.reserves; delete old.build.benchLimit;
    const strict = validateRuleSet(old);
    expect(strict.errors).toHaveLength(0);
    expect(strict.rules.build.reserves).toBe(2);
    expect(strict.rules.build.benchLimit).toBe(STANDARD_BENCH_LIMIT);
    expect(normalizeRuleSet(old).rules.build.reserves).toBe(2);
  });

  it('o resumo marca as duas linhas quando mudam', () => {
    const rules = createStandardRules();
    rules.build.reserves = 0; rules.build.benchLimit = 3;
    const rows = describeRuleSections(rules).flatMap(section => section.rows).filter(row => row.changed);
    expect(rows.map(row => row.label)).toEqual(['Reservas no início', 'Limite do banco']);
    expect(validateRuleSet(rules).warnings.some(w => w.path === 'build.benchLimit')).toBe(true);
    expect(poolViability(rules).capacity).toBeGreaterThanOrEqual(poolViability(createStandardRules()).capacity);
  });
});

describe('o limite do banco acompanha o motor', () => {
  it('STANDARD_BENCH_LIMIT é o MAX_RESERVE_PLAYERS do jogo', async () => {
    const { MAX_RESERVE_PLAYERS } = await import('../engine/teamModel');
    expect(STANDARD_BENCH_LIMIT).toBe(MAX_RESERVE_PLAYERS);
  });
});

describe('clube sorteado, preços e prorrogação', () => {
  it('no clube sorteado cada escolha vem de um clube só, entre os liberados', () => {
    const rules = createStandardRules();
    rules.build.draftStyle = 'club';
    rules.pool.clubs = ['Real Madrid', 'Barcelona', 'Liverpool'].filter(club => ALL_CLUBS.includes(club));
    expect(rules.pool.clubs.length).toBeGreaterThan(1);
    expect(validateRuleSet(rules).errors).toHaveLength(0);
    const rounds = withRandomSource(seededRandom(11), () => Array.from({ length: 25 }, () => draftOptionsForRules(rules, [], [])));
    for (const options of rounds) {
      expect(options.length).toBeGreaterThan(0);
      expect(new Set(options.map(card => canonicalClubName(card.club))).size).toBe(1);
      expect(options.every(card => rules.pool.clubs.includes(canonicalClubName(card.club)))).toBe(true);
    }
  });

  it('o país sorteado só usa os países liberados', () => {
    const rules = createStandardRules();
    rules.build.draftStyle = 'nation';
    rules.pool.nations = ['Brasil', 'Argentina', 'França'];
    const rounds = withRandomSource(seededRandom(3), () => Array.from({ length: 20 }, () => draftOptionsForRules(rules, [], [])));
    for (const options of rounds) {
      expect(new Set(options.map(card => card.nation)).size).toBe(1);
      expect(rules.pool.nations).toContain(options[0].nation);
    }
  });

  it('preço da loja, venda e prorrogação: padrão, limites e modelos antigos', () => {
    const std = createStandardRules();
    expect(std.economy.shopPricePct).toBe(100);
    expect(std.economy.sellPricePct).toBe(100);
    expect(std.match.extraTime).toBe(true);
    const bad = createStandardRules();
    bad.economy.shopPricePct = 45;
    bad.economy.sellPricePct = 1005;
    expect(validateRuleSet(bad).errors.map(e => e.path).sort()).toEqual(['economy.sellPricePct', 'economy.shopPricePct']);
    const old = JSON.parse(JSON.stringify(std));
    delete old.economy.shopPricePct; delete old.economy.sellPricePct; delete old.match.extraTime;
    const checked = validateRuleSet(old);
    expect(checked.errors).toHaveLength(0);
    expect(checked.rules.economy.shopPricePct).toBe(100);
    expect(checked.rules.match.extraTime).toBe(true);
    expect(shopPriceFor(null, 120)).toBe(120);
    expect(shopPriceFor({ economy: { ...std.economy, shopPricePct: 50 } }, 120)).toBe(60);
    expect(sellPriceFor({ economy: { ...std.economy, sellPricePct: 150 } }, 40)).toBe(60);
  });

  it('hubAreas esconde o que as regras desligam e a aba de mercado some sem loja nem venda', () => {
    const rules = createStandardRules();
    expect(hubAreas(rules)).toEqual({ projects: true, bets: true, shop: true, sell: true, market: true });
    expect(hubAreas(null).market).toBe(true);
    expect(matchPlanAllowed(null) && matchPlanAllowed(rules)).toBe(true);
    rules.match.tacticalPlan = false;
    expect(matchPlanAllowed(rules)).toBe(false);
    expect(validateRuleSet({ ...rules, match: { ...rules.match, tacticalPlan: 'x' } }).errors.map(e => e.path)).toContain('match.tacticalPlan');
    rules.match.tacticalPlan = true;
    rules.club.projects = false; rules.economy.bets = false; rules.economy.shopItems = [];
    expect(hubAreas(rules)).toMatchObject({ projects: false, bets: false, shop: false, market: true });
    rules.economy.sellPlayers = false;
    expect(hubAreas(rules).market).toBe(false);
    expect(hubAreas(rules, true).market).toBe(true);
    rules.economy.onlineMarket = false; rules.economy.onlineTrades = false;
    expect(hubAreas(rules, true).market).toBe(false);
    expect(validateRuleSet({ ...rules, economy: { ...rules.economy, sellPlayers: 'x' } }).errors.map(e => e.path)).toContain('economy.sellPlayers');
  });

  it('sem prorrogação o mata-mata empatado vai direto aos pênaltis, aos 90 minutos', () => {
    const strong = botTeamFor(createStandardRules(), 'Alfa');
    const same = { ...strong, id: 'beta', name: 'Beta' };
    const play = (extraTime: boolean) => withRandomSource(seededRandom(7), () => withMatchIntensity({ extraTime }, () => {
      for (let i = 0; i < 400; i += 1) {
        const result = simulateMatch(strong, same, true);
        if (result.penaltyWinner) return result;
      }
      return null;
    }));
    const direct = play(false);
    expect(direct).not.toBeNull();
    expect(direct!.durationMinutes).toBe(90);
    expect(direct!.events.some(event => event.type === 'penalty' && event.minute === 90)).toBe(true);
    const normal = play(true);
    expect(normal!.durationMinutes).toBe(120);
  });
});

describe('combinações de regras que o editor avisa ou bloqueia', () => {
  const issuesOn = (rules: RuleSet, path: string) => {
    const result = validateRuleSet(rules);
    return { errors: result.errors.filter(e => e.path === path), warnings: result.warnings.filter(w => w.path === path), all: result.errors };
  };

  it('país e clube sorteado: bloqueia sem grupo com cartas, avisa com poucos e deixa passar com muitos', () => {
    const filters: Array<Partial<RuleSet['pool']>> = [{}, { rarities: ['immortal'] }, { rarities: ['legendary', 'immortal'] }, { rarities: ['bronze'] }, { minOverall: 85 }, { nations: ['Brasil'] }];
    for (const style of ['nation', 'club'] as const) {
      for (const filter of filters) {
        const rules = cloneRuleSet(STANDARD_RULES);
        rules.build.draftStyle = style;
        rules.pool = { ...rules.pool, ...filter };
        const result = validateRuleSet(rules);
        if (result.errors.some(e => e.path === 'pool')) continue; // o pool em si já falha: é outro bloqueio
        const stats = drawGroupStats(rules, style);
        const found = issuesOn(rules, 'build.draftStyle');
        if (stats.usable === 0) expect(found.errors, `${style} ${JSON.stringify(filter)}`).toHaveLength(1);
        else expect(found.errors, `${style} ${JSON.stringify(filter)}`).toHaveLength(0);
        if (stats.usable > 0 && stats.usable < 5) expect(found.warnings, `${style} ${JSON.stringify(filter)}`).toHaveLength(1);
      }
    }
  });

  it('só um país liberado vira aviso de repetição, e o padrão não avisa nada', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.draftStyle = 'nation';
    rules.pool.nations = ['Brasil'];
    const found = issuesOn(rules, 'build.draftStyle');
    expect(found.errors).toHaveLength(0);
    expect(found.warnings[0]?.message).toMatch(/Só 1 país/);
    const standard = cloneRuleSet(STANDARD_RULES);
    standard.build.draftStyle = 'nation';
    expect(validateRuleSet(standard).warnings.filter(w => w.path === 'build.draftStyle')).toHaveLength(0);
  });

  it('"Só craques" e "Azarão" avisam quando a fatia do pool não cobre as posições', () => {
    for (const style of ['strong', 'modest'] as const) {
      const rules = cloneRuleSet(STANDARD_RULES);
      rules.build.draftStyle = style;
      rules.pool.maxOverall = 60;
      rules.pool.minOverall = 50;
      const result = validateRuleSet(rules);
      if (result.errors.some(e => e.path === 'pool')) continue;
      const slice = styleSlice(buildPool(rules), style);
      expect(result.warnings.some(w => w.path === 'build.draftStyle'), style).toBe(!poolViability(rules, slice).ok || slice.length < rules.build.draftOptions * 4);
    }
    expect(validateRuleSet({ ...cloneRuleSet(STANDARD_RULES), build: { ...STANDARD_RULES.build, draftStyle: 'strong' } }).warnings.filter(w => w.path === 'build.draftStyle')).toHaveLength(0);
  });

  it('o resumo conta o clube sorteado, o formato do mata-mata e o recrutamento', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.draftStyle = 'club';
    expect(describeRuleSet(rules).lines.join(' ')).toMatch(/clube sorteado/);
    const rows = describeRuleSections(rules).flatMap(section => section.rows.map(row => row.label));
    expect(rows).toEqual(expect.arrayContaining(['Mata-mata', 'Créditos por partida', 'Recrutamento']));
    const league = cloneRuleSet(STANDARD_RULES);
    league.format = createCompetitionFormat('league');
    expect(describeRuleSections(league).flatMap(section => section.rows.map(row => row.label))).toContain('Turnos');
  });
});

describe('drawSubset: sorteio de N itens das listas do editor', () => {
  const sequence = (values: number[]) => { let i = 0; return () => values[i++ % values.length]; };
  it('devolve exatamente N itens, sem repetir e na ordem original', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let n = 0; n <= items.length; n += 1) {
      const out = drawSubset(items, n, sequence([0.9, 0.1, 0.5, 0.3, 0.7]));
      expect(out).toHaveLength(n);
      expect(new Set(out).size).toBe(n);
      expect(out).toEqual(items.filter(item => out.includes(item)));
    }
  });
  it('limita N ao tamanho da lista e a zero', () => {
    expect(drawSubset(['a', 'b'], 9)).toEqual(['a', 'b']);
    expect(drawSubset(['a', 'b'], -3)).toEqual([]);
  });
  it('varia com a semente e cobre a lista toda ao longo dos sorteios', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1) drawSubset(ALL_NATIONS, 3).forEach(item => seen.add(item));
    expect(seen.size).toBeGreaterThan(ALL_NATIONS.length * 0.8);
  });
  it('sorteios das listas das regras respeitam os mínimos que a validação exige', () => {
    const rules = createStandardRules();
    rules.build.formations = drawSubset(ALL_FORMATION_IDS, MIN_FORMATIONS);
    rules.build.coaches = drawSubset(ALL_COACH_IDS, MIN_COACHES);
    rules.traits.allowed = drawSubset(ALL_TRAIT_IDS, 3);
    expect(validateRuleSet(rules).errors).toEqual([]);
  });
});

describe('filosofia de jogo nas regras', () => {
  it('o padrão tem a filosofia ligada com 1 ponto por partida e 2 por vitória, e um modelo antigo sem os campos segue válido', () => {
    expect(STANDARD_RULES.build).toMatchObject({ philosophy: true, philosophyMatchPoints: 1, philosophyWinPoints: 2 });
    const old = JSON.parse(JSON.stringify(STANDARD_RULES));
    delete old.build.philosophy; delete old.build.philosophyMatchPoints; delete old.build.philosophyWinPoints;
    const checked = validateRuleSet(old);
    expect(checked.errors).toEqual([]);
    expect(checked.rules.build).toMatchObject({ philosophy: true, philosophyMatchPoints: 1, philosophyWinPoints: 2 });
    expect(normalizeRuleSet(old).rules.build.philosophyWinPoints).toBe(2);
  });
  it('confere o tipo e a faixa, e avisa de combinações estranhas', () => {
    expect(invalid(r => { (r.build as unknown as Record<string, unknown>).philosophy = 'sim'; })).toContain('build.philosophy');
    expect(invalid(r => { r.build.philosophyMatchPoints = 11; })).toContain('build.philosophyMatchPoints');
    expect(invalid(r => { r.build.philosophyWinPoints = 21; })).toContain('build.philosophyWinPoints');
    const warn = (patch: (r: RuleSet) => void) => { const r = cloneRuleSet(STANDARD_RULES); patch(r); const v = validateRuleSet(r); return { errors: v.errors.length, warnings: v.warnings.map(w => w.path) }; };
    expect(warn(r => { r.build.philosophyMatchPoints = 0; r.build.philosophyWinPoints = 0; })).toEqual({ errors: 0, warnings: ['build.philosophyWinPoints'] });
    expect(warn(r => { r.build.philosophyMatchPoints = 3; r.build.philosophyWinPoints = 1; })).toEqual({ errors: 0, warnings: ['build.philosophyWinPoints'] });
    expect(warn(r => { r.build.philosophy = false; r.build.philosophyMatchPoints = 0; r.build.philosophyWinPoints = 0; })).toEqual({ errors: 0, warnings: [] });
  });
  it('conta como alteração e aparece no resumo e no código de compartilhamento', () => {
    const off = cloneRuleSet(STANDARD_RULES);
    off.build.philosophy = false;
    expect(diffFromStandard(off)).toContain('build');
    expect(describeRuleSet(off).lines.join(' ')).toContain('Sem filosofia');
    const rows = describeRuleSections(off).flatMap(section => section.rows);
    expect(rows.find(row => row.label === 'Filosofia de jogo')).toMatchObject({ value: 'Desligada', changed: true });
    const custom = cloneRuleSet(STANDARD_RULES);
    custom.build.philosophyWinPoints = 5;
    expect(describeRuleSections(custom).flatMap(section => section.rows).find(row => row.label === 'Pontos de filosofia')).toMatchObject({ value: '1 por partida, 5 por vitória', changed: true });
    expect(decodeRuleSet(encodeRuleSet(custom))?.rules.build.philosophyWinPoints).toBe(5);
  });
});

describe('táticas e técnico Prime nas regras', () => {
  it('o padrão libera as 6 táticas e o Prime, e um modelo antigo sem os campos segue válido', () => {
    expect(STANDARD_RULES.build.tactics).toHaveLength(6);
    expect(STANDARD_RULES.build.coachPrime).toBe(true);
    const old = JSON.parse(JSON.stringify(STANDARD_RULES));
    delete old.build.tactics; delete old.build.coachPrime;
    const checked = validateRuleSet(old);
    expect(checked.errors).toEqual([]);
    expect(checked.rules.build.tactics).toHaveLength(6);
    expect(normalizeRuleSet(old).rules.build.coachPrime).toBe(true);
  });
  it('exige ao menos uma tática, sem repetir nem inventar, e o Prime é um sim ou não', () => {
    expect(invalid(r => { r.build.tactics = []; })).toContain('build.tactics');
    expect(invalid(r => { r.build.tactics = ['balanced']; })).toEqual([]);
    expect(invalid(r => { r.build.tactics = ['balanced', 'balanced']; })).toContain('build.tactics');
    expect(invalid(r => { r.build.tactics = ['balanced', 'inventada']; })).toContain('build.tactics');
    expect(invalid(r => { r.build.tactics = ['counter', 'defensive']; })).toEqual([]);
    expect(invalid(r => { (r.build as unknown as Record<string, unknown>).coachPrime = 'sim'; })).toContain('build.coachPrime');
    expect(normalizeRuleSet({ ...STANDARD_RULES, build: { ...STANDARD_RULES.build, tactics: ['balanced'] } }).rules.build.tactics).toEqual(['balanced']);
  });
  it('aparece no resumo e conta como alteração', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.tactics = ['counter', 'defensive', 'possession'];
    rules.build.coachPrime = false;
    expect(diffFromStandard(rules)).toContain('build');
    expect(describeRuleSet(rules).lines.join(' ')).toContain('Sem técnico Prime');
    const rows = describeRuleSections(rules).flatMap(section => section.rows);
    expect(rows.find(row => row.label === 'Táticas')).toMatchObject({ value: '3 de 6', changed: true });
    expect(rows.find(row => row.label === 'Técnico Prime')).toMatchObject({ value: 'Desligado', changed: true });
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.build.tactics).toEqual(['possession', 'counter', 'defensive']);
  });
});

describe('escudos do time nas regras', () => {
  it('o padrão libera todos, e um modelo antigo sem os campos segue válido', () => {
    expect(STANDARD_RULES.build).toMatchObject({ crestMode: 'all', crests: [] });
    const old = JSON.parse(JSON.stringify(STANDARD_RULES));
    delete old.build.crestMode; delete old.build.crests;
    expect(validateRuleSet(old).errors).toEqual([]);
    expect(crestChoicesFor(null)).toBeNull();
    expect(crestChoicesFor(STANDARD_RULES)).toBeNull();
    expect(crestAllowed(STANDARD_RULES, 'real-madrid')).toBe(true);
  });
  it('lista escolhida exige ao menos um escudo que existe, sem repetir', () => {
    const r = (patch: (x: RuleSet) => void) => invalid(x => { x.build.crestMode = 'chosen'; patch(x); });
    expect(r(x => { x.build.crests = []; })).toContain('build.crests');
    expect(r(x => { x.build.crests = ['real-madrid']; })).toEqual([]);
    expect(r(x => { x.build.crests = ['real-madrid', 'inventado']; })).toContain('build.crests');
    expect(r(x => { x.build.crests = ['real-madrid', 'real-madrid']; })).toContain('build.crests');
    expect(r(x => { x.build.crests = ['real-madrid', 'barcelona']; })).toEqual([]);
    // Em outro modo a lista guardada não atrapalha.
    expect(invalid(x => { x.build.crestMode = 'all'; x.build.crests = []; })).toEqual([]);
  });
  it('escolhidos: só esses valem, e sem escudo sempre vale', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.crestMode = 'chosen';
    rules.build.crests = ['real-madrid', 'barcelona'];
    expect(crestChoicesFor(rules)).toEqual(['real-madrid', 'barcelona']);
    expect(crestAllowed(rules, 'barcelona')).toBe(true);
    expect(crestAllowed(rules, 'arsenal')).toBe(false);
    expect(crestAllowed(rules, null)).toBe(true);
  });
  it('seguir o pool: clubes escolhidos, países escolhidos, os dois juntos, e filtro vazio libera todos', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.crestMode = 'pool';
    expect(crestChoicesFor(rules)).toBeNull();
    rules.pool.clubs = ['Real Madrid', 'Barcelona', 'Arsenal'];
    expect(poolCrestIds(rules).sort()).toEqual(['arsenal', 'barcelona', 'real-madrid']);
    rules.pool.nations = ['Espanha'];
    expect(poolCrestIds(rules).sort()).toEqual(['barcelona', 'real-madrid']);
    rules.pool.clubs = [];
    const spain = poolCrestIds(rules);
    expect(spain.length).toBeGreaterThan(5);
    expect(spain).toContain('atletico-madrid');
    expect(spain).not.toContain('arsenal');
    rules.pool.nations = ['Estados Unidos'];
    expect(poolCrestIds(rules)).toContain('atlanta-united');
    // Países e clubes que não combinam: ninguém sobra, o aviso aparece e todos continuam liberados.
    rules.pool.nations = ['Brasil'];
    rules.pool.clubs = ['Arsenal'];
    expect(poolCrestIds(rules)).toEqual([]);
    expect(crestChoicesFor(rules)).toBeNull();
    const checked = validateRuleSet(rules);
    expect(checked.warnings.map(w => w.path)).toContain('build.crestMode');
  });
  it('aparece no resumo, no "alterado" e no código de compartilhamento', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.crestMode = 'chosen';
    rules.build.crests = ['real-madrid', 'barcelona', 'arsenal'];
    expect(diffFromStandard(rules)).toContain('build');
    expect(describeRuleSections(rules).flatMap(section => section.rows).find(row => row.label === 'Escudos do time')).toMatchObject({ value: '3 escolhidos', changed: true });
    expect(describeRuleSet(rules).lines.join(' ')).toContain('3 escudos para o time escolher');
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.build.crests).toEqual(['arsenal', 'barcelona', 'real-madrid'].sort((a, b) => ALL_CREST_IDS.indexOf(a) - ALL_CREST_IDS.indexOf(b)));
    // Lista curta demais volta ao padrão no modo gentil.
    const adjusted = normalizeRuleSet({ ...STANDARD_RULES, build: { ...STANDARD_RULES.build, crestMode: 'chosen', crests: [] } });
    expect(adjusted.rules.build.crestMode).toBe('all');
    expect(adjusted.adjusted.join(' ')).toContain('escudos');
  });
});


describe('o resumo das regras mostra tudo que o editor deixa mudar', () => {
  const rowsOf = (rules: RuleSet) => Object.fromEntries(describeRuleSections(rules).flatMap(section => section.rows).map(row => [row.label, row]));
  it('formato: grupos, rodadas, playoff e a janela de ofertas aparecem, com o que mudou marcado', () => {
    const copa = rowsOf(presetRules('copa'));
    expect(copa['Grupos'].value).toMatch(/grupos de/);
    expect(copa['Rodadas dos grupos']).toBeDefined();
    expect(copa['Ofertas até'].value).toMatch(/^Até a rodada/);
    const league = cloneRuleSet(STANDARD_RULES);
    league.format.leagueRounds = 5;
    const rows = rowsOf(league);
    expect(rows['Rodadas da liga']).toMatchObject({ value: '5', changed: true });
    expect(rows['Playoff'].value).toMatch(/confronto|Sem playoff/);
    const stage = cloneRuleSet(STANDARD_RULES);
    stage.format.rewards.reinforcement = 'stage';
    stage.format.rewards.reinforcementUntilRound = 2;
    expect(rowsOf(stage)['Ofertas até'].value).toBe('Até as oitavas');
    const off = cloneRuleSet(STANDARD_RULES);
    off.format.rewards.reinforcement = 'off';
    expect(rowsOf(off)['Ofertas até']).toBeUndefined();
  });
  it('toda mesa do editor tem ao menos uma linha no resumo, e uma regra mudada marca a sua linha', () => {
    const rows = rowsOf(STANDARD_RULES);
    for (const label of ['Formato', 'Créditos iniciais', 'Palpites', 'Créditos por partida', 'Preço da loja', 'Venda de reservas', 'Projetos do clube', 'Lesões', 'Cartões', 'Suspensões', 'Prorrogação no mata-mata', 'Características especiais', 'Origem', 'Notas', 'Raridades', 'Países', 'Clubes', 'Como monta o time', 'Cartas por escolha', 'Vetos', 'Reservas no início', 'Limite do banco', 'Formações', 'Técnicos', 'Escudos do time', 'Táticas', 'Técnico Prime', 'Filosofia de jogo', 'Pontos de filosofia', 'Dificuldade', 'Cartas dos bots', 'Bots com característica']) {
      expect(rows[label], label).toBeDefined();
      expect(rows[label].changed, `${label} sem mudar`).toBe(false);
    }
    const every = cloneRuleSet(STANDARD_RULES);
    every.economy.startingPoints = 100; every.economy.bets = false; every.economy.shopPricePct = 120; every.economy.sellPricePct = 80;
    every.match.injuries = 'high'; every.match.cards = 'low'; every.match.suspensions = false; every.match.extraTime = false;
    every.build.vetoes = 1; every.build.reserves = 4; every.build.benchLimit = 10; every.build.draftOptions = 4;
    every.bots.growth = 'late'; every.bots.traitChancePct = 20; every.bots.difficulty = 'immortal';
    const changed = rowsOf(every);
    for (const label of ['Créditos iniciais', 'Palpites', 'Preço da loja', 'Venda de reservas', 'Lesões', 'Cartões', 'Suspensões', 'Prorrogação no mata-mata', 'Vetos', 'Reservas no início', 'Limite do banco', 'Cartas por escolha', 'Força ao longo da copa', 'Bots com característica']) {
      expect(changed[label]?.changed, label).toBe(true);
    }
  });
});

describe('robustez: contratação emergencial, cache e formato adulterado', () => {
  it('a contratação emergencial respeita país, clube e nota das regras, e nunca fica sem opção', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.pool.nations = ['Brasil'];
    const options = emergencyReplacementOptions('GK', [], emergencyCardFilter(rules));
    expect(options.length).toBeGreaterThan(0);
    // Há goleiros prata ou bronze do Brasil? Então só eles. Senão, a lista completa (a rodada nunca trava).
    const brazilian = PLAYERS.some(p => p.position === 'GK' && (p.rarity === 'silver' || p.rarity === 'bronze') && p.nation === 'Brasil');
    if (brazilian) expect(options.every(p => p.nation === 'Brasil')).toBe(true);
    rules.pool.minOverall = 95;
    expect(emergencyReplacementOptions('GK', [], emergencyCardFilter(rules)).length).toBeGreaterThan(0);
    expect(emergencyReplacementOptions('GK', [], undefined)).toEqual(emergencyReplacementOptions('GK', [], emergencyCardFilter(null)));
  });

  it('a viabilidade do pool muda com as reservas (o cache não confunde as duas regras)', () => {
    const base = cloneRuleSet(STANDARD_RULES);
    base.pool.rarities = ['gold'];
    const few = cloneRuleSet(base); few.build.reserves = 0;
    const many = cloneRuleSet(base); many.build.reserves = 7;
    expect(poolViability(few).capacity).toBeGreaterThanOrEqual(poolViability(many).capacity);
    expect(poolViability(many).capacity).toBe(Math.min(poolViability(many).capacity, Math.floor(poolViability(many).size / 18)));
  });

  it('um formato de grupos com classificados ou rodadas absurdos volta coerente', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.format = { ...createCompetitionFormat('groups_knockout'), qualifiedTeams: 9999, leagueRounds: 0 };
    const result = validateRuleSet(rules);
    expect(result.errors).toEqual([]);
    expect(result.rules.format.qualifiedTeams).toBe(16);
    expect(result.rules.format.leagueRounds).toBe(result.rules.format.groupRounds);
    const knockout = cloneRuleSet(STANDARD_RULES);
    knockout.format = { ...createCompetitionFormat('knockout'), qualifiedTeams: 3 };
    expect(validateRuleSet(knockout).rules.format.qualifiedTeams).toBe(knockout.format.teamCount);
  });
});

describe('créditos configuráveis', () => {
  it('preserva créditos por gol, saldo, defesa e mata-mata ao validar e compartilhar', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.format.rewards.points = { ...rules.format.rewards.points, goal: 1000, goalDifference: 999, cleanSheet: 500 };
    rules.format.rewards.knockoutPointsEnabled = false;
    const checked = validateRuleSet(rules).rules.format.rewards;
    expect(checked.points).toEqual(rules.format.rewards.points);
    expect(checked.knockoutPointsEnabled).toBe(false);
    expect(decodeRuleSet(encodeRuleSet(rules))?.rules.format.rewards).toEqual(checked);
    expect(describeRuleSections(rules).flatMap(section => section.rows).find(row => row.label === 'Bônus por partida')?.value).toContain('Gol 1000');
  });
});
