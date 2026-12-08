import { describe, expect, it } from 'vitest';
import { createCompetitionFormat } from '../competition';
import { seededRandom, withRandomSource } from '../random';
import { BOT_SQUAD_PROFILE, botLevelSummary, botStrengthMultiplier, campaignProgress, knockoutRoundCount, leagueStageCount, roundsFromFinal, withCampaignProgress } from './difficultyCurve';
import { COACHES, DIFFICULTY_LEVELS } from '../gameData';
import { generateBotTeam } from './bots';
import { stampMatchStartingLineups, teamAtKickoff } from './attributes';
import { calculateTeamStrength } from './strength';
import type { MatchResult } from './teamModel';

describe('curva de dificuldade da campanha', () => {
  const liga = createCompetitionFormat('league_knockout');

  it('começa em 0 na primeira rodada e termina em 1 na final', () => {
    expect(campaignProgress(liga, { phase: 'league', round: 1 })).toBe(0);
    expect(campaignProgress(liga, { phase: 'knockout', fromFinal: 0 })).toBe(1);
  });

  it('só sobe: cada rodada e cada fase do mata-mata aumenta a curva', () => {
    const steps = [
      ...Array.from({ length: leagueStageCount(liga) }, (_, i) => campaignProgress(liga, { phase: 'league', round: i + 1 })),
      ...Array.from({ length: knockoutRoundCount(liga) }, (_, i) => campaignProgress(liga, { phase: 'knockout', fromFinal: knockoutRoundCount(liga) - 1 - i })),
    ];
    for (let i = 1; i < steps.length; i++) expect(steps[i], `passo ${i}`).toBeGreaterThan(steps[i - 1]);
  });

  it('o mata-mata sobe mais por fase que a liga', () => {
    const league = campaignProgress(liga, { phase: 'league', round: 3 }) - campaignProgress(liga, { phase: 'league', round: 2 });
    const knockout = campaignProgress(liga, { phase: 'knockout', fromFinal: 1 }) - campaignProgress(liga, { phase: 'knockout', fromFinal: 2 });
    expect(knockout).toBeGreaterThan(league);
  });

  it('conta as fases de cada formato', () => {
    expect(knockoutRoundCount(liga)).toBe(5); // playoff, oitavas, quartas, semi e final
    expect(knockoutRoundCount(createCompetitionFormat('knockout'))).toBeGreaterThanOrEqual(1);
    expect(knockoutRoundCount(createCompetitionFormat('league'))).toBe(0);
    // Pontos corridos: a curva corre só pelas rodadas, da primeira à última.
    const pontos = createCompetitionFormat('league');
    expect(campaignProgress(pontos, { phase: 'league', round: 1 })).toBe(0);
    expect(campaignProgress(pontos, { phase: 'league', round: leagueStageCount(pontos) })).toBe(1);
    // Mata-mata direto: da primeira fase à final.
    const direto = createCompetitionFormat('knockout');
    expect(campaignProgress(direto, { phase: 'knockout', fromFinal: knockoutRoundCount(direto) - 1 })).toBe(0);
    expect(campaignProgress(direto, { phase: 'knockout', fromFinal: 0 })).toBe(1);
  });

  it('os nomes das fases do chaveamento viram a distância até a final', () => {
    expect(['final', 'semis', 'quarters', 'round16', 'playoffs'].map(roundsFromFinal)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('força dos bots por nível e por fase', () => {
  const levels = DIFFICULTY_LEVELS.map(level => level.botStrength);

  it('aplica a evolução uma vez nos atributos e preserva a fase no replay', () => {
    const bot = generateBotTeam('Teste', 0.97);
    const first = withCampaignProgress(bot, 0);
    const final = withCampaignProgress(first, 1);
    const percent = botStrengthMultiplier(0.97, 1);
    expect(final.players[0].overall).toBe(Math.round(bot.players[0].overall * percent));
    expect(final.players[0].pace).toBe(Math.round(bot.players[0].pace * percent));
    const coach = COACHES.find(item => item.id === final.coachId)!;
    const chemistry = { passing: 0, pace: 0, special: 0 };
    expect(calculateTeamStrength(final, coach, chemistry, 0)).toBeCloseTo(calculateTeamStrength({ ...final, isBot: false }, coach, chemistry, 0));
    expect(bot.players[0].botBaseStats).toBeUndefined();
    expect(withCampaignProgress(final, 1).players[0].overall).toBe(final.players[0].overall);
    const result = stampMatchStartingLineups({ homeTeamId: bot.id, awayTeamId: 'outro' } as MatchResult, final, { players: [] });
    const replay = teamAtKickoff(bot, result);
    expect(replay.players[0].overall).toBe(final.players[0].overall);
    expect(replay.players[0].pace).toBe(final.players[0].pace);
    const legacy = teamAtKickoff(final, { homeTeamId: bot.id, awayTeamId: 'outro', kickoffCards: { home: { [bot.players[0].id]: {} } } } as MatchResult);
    expect(legacy.players[0].overall).toBe(bot.players[0].overall);
    expect(legacy.players[1].overall).toBe(bot.players[1].overall);
    const oldReplay = teamAtKickoff(final, { homeTeamId: bot.id, awayTeamId: 'outro' } as MatchResult);
    expect(oldReplay.players[0].overall).toBe(bot.players[0].overall);
  });

  it('aplica a força calibrada em cada dificuldade do início à final', () => {
    const expected = [[1.00, 1.20], [1.04, 1.30], [1.08, 1.40], [1.12, 1.50], [1.16, 1.60]];
    levels.forEach((strength, i) => {
      const [start, end] = expected[i];
      expect(botStrengthMultiplier(strength, 0)).toBeCloseTo(start);
      expect(botStrengthMultiplier(strength, 0.5)).toBeCloseTo(Math.round((start + end) * 50) / 100);
      expect(botStrengthMultiplier(strength, 1)).toBeCloseTo(end);
    });
  });

  it('cada nível é mais forte que o anterior, no começo e no fim', () => {
    for (const progress of [0, 1]) {
      for (let i = 1; i < levels.length; i++) {
        expect(botStrengthMultiplier(levels[i], progress)).toBeGreaterThan(botStrengthMultiplier(levels[i - 1], progress));
      }
    }
  });

  it('o bot fica mais forte a cada fase, em todos os níveis', () => {
    for (const strength of levels) {
      expect(botStrengthMultiplier(strength, 1)).toBeGreaterThan(botStrengthMultiplier(strength, 0.5));
      expect(botStrengthMultiplier(strength, 0.5)).toBeGreaterThan(botStrengthMultiplier(strength, 0));
    }
  });

  it('o resumo da dificuldade bate com o elenco real dos bots', () => {
    DIFFICULTY_LEVELS.forEach((level, i) => {
      let overall = 0, chemistry = 0;
      for (let n = 0; n < 300; n++) {
        const team = withRandomSource(seededRandom(500 + n), () => generateBotTeam(`B${n}`, level.botStrength));
        overall += team.players.slice(0, 11).reduce((sum, p) => sum + p.overall, 0) / 11;
        chemistry += team.totalChemistry ?? 0;
      }
      expect(Math.abs(overall / 300 - BOT_SQUAD_PROFILE[i].overall)).toBeLessThan(1.5);
      expect(Math.abs(chemistry / 300 - BOT_SQUAD_PROFILE[i].chemistry)).toBeLessThan(3);
      const summary = botLevelSummary(i);
      expect(summary.endOverall).toBeGreaterThan(summary.startOverall);
    });
  });

  it('sem fase informada o bot joga com a força do começo', () => {
    for (const strength of levels) expect(botStrengthMultiplier(strength)).toBe(botStrengthMultiplier(strength, 0));
  });

  it('curva customizada substitui início e fim mantendo compatibilidade quando omitida', () => {
    expect(botStrengthMultiplier(0.75, 0, { startPct: 80, endPct: 180 })).toBeCloseTo(0.8);
    expect(botStrengthMultiplier(0.75, 0.5, { startPct: 80, endPct: 180 })).toBeCloseTo(1.3);
    expect(botStrengthMultiplier(0.75, 1, { startPct: 80, endPct: 180 })).toBeCloseTo(1.8);
    // Curva decrescente também funciona se alguém quiser começar difícil e aliviar no fim.
    expect(botStrengthMultiplier(0.75, 0.5, { startPct: 140, endPct: 100 })).toBeCloseTo(1.2);
    const bot = withRandomSource(seededRandom(9), () => generateBotTeam('Custom', 0.75));
    const tuned = { ...bot, botStartPct: 90, botEndPct: 170 };
    expect(withCampaignProgress(tuned, 0).players[0].botEvolutionPercent).toBe(90);
    expect(withCampaignProgress(tuned, 1).players[0].botEvolutionPercent).toBe(170);
  });
});
