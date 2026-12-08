import { describe, expect, it } from 'vitest';
import { COACHES, PLAYERS } from './gameData';
import { rebuildTeamChemistry } from './engine/bots';
import { seededRandom, withRandomSource } from './random';
import { DEFAULT_SURVIVAL_CONFIG, generateSurvivalOpponent, newSurvivalRun, survivalMatchCredits, survivalRunAddRelic, survivalRunAfterMatch, survivalRunAfterQuiet, survivalWaveInfo, type SurvivalConfig } from './survival';
import { AFFIXES, BOSS_AFFIXES, RELICS, SURVIVAL_EVENTS, applyRelics, boostAll, boostXI, isCombat, marketStock, nextNodes, pickRelics, resolveEventOption, rollAffixes } from './survivalRoguelike';
import type { PlayerCard, Team } from './engine/teamModel';

const CFG: SurvivalConfig = { ...DEFAULT_SURVIVAL_CONFIG, enabled: true, lives: 2, bossEvery: 5 };

const mkTeam = (): Team => rebuildTeamChemistry({
  id: 'p1', name: 'Meu Clube', coachId: COACHES[0].id, formationId: '4-3-3', playStyle: 'balanced',
  players: PLAYERS.slice(0, 13).map(p => ({ ...p, chemistryScore: 0, isOOP: false }) as PlayerCard), totalChemistry: 0, isBot: false,
});

describe('Sobrevivência: mapa, relíquias, afixos e eventos', () => {
  it('mapa: onda 1 só tem Confronto, Chefe é passo único e depois de passo sem partida só vêm partidas', () => {
    expect(nextNodes(1, 5, false)).toEqual(['fight']);
    expect(nextNodes(5, 5, false)).toEqual(['boss']);
    for (let s = 1; s <= 40; s++) {
      const rng = seededRandom(s);
      const free = nextNodes(2, 5, false, rng);
      expect(free[0]).toBe('fight');
      expect(new Set(free).size).toBe(free.length);
      expect(nextNodes(3, 5, true, rng).every(isCombat)).toBe(true);
    }
  });

  it('boostXI soma só no XI, respeita o teto 99 e não altera o time original', () => {
    const team = mkTeam();
    const next = boostXI(team, { shooting: 4 });
    expect(next.players[0].shooting).toBe(Math.min(99, team.players[0].shooting + 4));
    expect(next.players[12].shooting).toBe(team.players[12].shooting);
    expect(boostXI(team, boostAll(99)).players[0].pace).toBe(99);
    expect(team.players[0].shooting).toBe(mkTeam().players[0].shooting);
  });

  it('relíquias de atributo somam; efeitos sem atributo não mexem no time', () => {
    const team = mkTeam();
    const both = applyRelics(team, ['chuteiras', 'fome']);
    expect(both.players[0].shooting).toBe(Math.min(99, team.players[0].shooting + 6));
    expect(applyRelics(team, ['cofre', 'caderno'])).toBe(team);
  });

  it('pickRelics não repete as que já são suas e Mercado oferece uma por nível de preço', () => {
    const picked = pickRelics(['chuteiras'], ['common'], 5, seededRandom(1));
    expect(picked.map(r => r.id)).not.toContain('chuteiras');
    expect(picked).toHaveLength(3);
    expect(marketStock([], 3, seededRandom(2)).map(r => r.rarity)).toEqual(['common', 'rare', 'epic']);
    expect(marketStock(RELICS.map(r => r.id), 3)).toEqual([]);
  });

  it('Chefes têm afixos fixos, elites têm 2 e o Cheio de Estrelas põe Única a mais', () => {
    expect(BOSS_AFFIXES.every(a => a.every(id => AFFIXES.some(x => x.id === id)))).toBe(true);
    expect(rollAffixes(1, false)).toEqual([]);
    expect(rollAffixes(9, true)).toHaveLength(2);
    const boss = withRandomSource(seededRandom(5), () => generateSurvivalOpponent(10, CFG, { name: 'Meu Clube' }));
    expect(boss.info.affixes).toEqual(BOSS_AFFIXES[1]);
    expect(survivalWaveInfo(4, CFG, true).strengthPct).toBe(survivalWaveInfo(4, CFG).strengthPct + 6);
    expect(survivalWaveInfo(5, CFG, true).elite).toBe(false);
    const imortal = withRandomSource(seededRandom(5), () => generateSurvivalOpponent(15, CFG, { name: 'Meu Clube' }));
    expect(imortal.info.affixes).toContain('estrelas');
    expect(imortal.team.players.slice(0, 11).filter(p => p.rarity === 'unique')).toHaveLength(imortal.info.uniques);
  });

  it('Segunda Chance absorve a derrota uma vez; Coração Reserva dá vida; passo sem partida avança a onda', () => {
    const info = survivalWaveInfo(1, CFG);
    let run = survivalRunAddRelic(newSurvivalRun(CFG), 'segunda-chance');
    run = survivalRunAfterMatch(run, info, 'A', false, 0, 1);
    expect(run).toMatchObject({ lives: 2, over: false, wave: 1 });
    expect(run.relics).not.toContain('segunda-chance');
    run = survivalRunAfterMatch(run, info, 'B', false, 0, 1);
    expect(run.lives).toBe(1);
    const heart = survivalRunAddRelic({ ...run, lives: 1 }, 'coracao');
    expect(heart).toMatchObject({ maxLives: 3, lives: 2 });
    expect(survivalRunAddRelic(heart, 'coracao')).toBe(heart);
    const quiet = survivalRunAfterQuiet(newSurvivalRun(CFG));
    expect(quiet.wave).toBe(2);
    expect(quiet.nodes.every(isCombat)).toBe(true);
  });

  it('créditos da partida: Cofre +25% só na vitória e Mochila em qualquer resultado; força extra de evento vale uma partida', () => {
    const info = survivalWaveInfo(2, CFG);
    expect(survivalMatchCredits(info, true, [])).toBe(info.rewardCredits);
    expect(survivalMatchCredits(info, true, ['cofre'])).toBe(Math.round(info.rewardCredits * 1.25));
    expect(survivalMatchCredits(info, false, ['cofre'])).toBe(info.consolationCredits);
    expect(survivalMatchCredits(info, false, ['mochila'])).toBe(info.consolationCredits + 60);
    expect(survivalWaveInfo(2, CFG, false, 3).strengthPct).toBe(info.strengthPct + 3);
    const run = survivalRunAfterMatch({ ...newSurvivalRun(CFG), curse: 6 }, info, 'A', true, 1, 0);
    expect(run.curse).toBe(0);
  });

  it('eventos: toda opção tem desfecho válido e a aposta é 50/50 de ±300', () => {
    for (const ev of SURVIVAL_EVENTS) for (const o of ev.options) expect(Number.isFinite(resolveEventOption(o).credits)).toBe(true);
    const bet = SURVIVAL_EVENTS.find(e => e.id === 'aposta')!.options[0];
    expect(resolveEventOption(bet, () => 0.1)).toMatchObject({ credits: 300, won: true });
    expect(resolveEventOption(bet, () => 0.9)).toMatchObject({ credits: -300, won: false });
  });
});
