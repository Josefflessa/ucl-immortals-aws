import { describe, expect, it } from 'vitest';
import { COACHES, PLAYERS } from './gameData';
import { seededRandom, withRandomSource } from './random';
import { rebuildTeamChemistry } from './engine/bots';
import {
  DEFAULT_SURVIVAL_CONFIG,
  applySurvivalReward,
  generateSurvivalOpponent,
  generateSurvivalRewards,
  newSurvivalRun,
  survivalRunAfterMatch,
  survivalScore,
  survivalWaveInfo,
  type SurvivalConfig,
} from './survival';
import type { PlayerCard, Team } from './engine/teamModel';

const CFG: SurvivalConfig = { ...DEFAULT_SURVIVAL_CONFIG, enabled: true, lives: 2, stepPct: 5, bossEvery: 5 };

function mkPlayerTeam(): Team {
  const players: PlayerCard[] = PLAYERS.slice(0, 13).map(p => ({ ...p, chemistryScore: 0, isOOP: false }));
  return rebuildTeamChemistry({
    id: 'p1', name: 'Meu Clube', coachId: COACHES[0].id, formationId: '4-3-3', playStyle: 'balanced',
    players, totalChemistry: 0, isBot: false,
  });
}

describe('Modo Sobrevivência', () => {
  it('escala força e overall a cada onda e dispara Chefes a cada bossEvery ondas', () => {
    const w1 = survivalWaveInfo(1, CFG);
    const w4 = survivalWaveInfo(4, CFG);
    const w5 = survivalWaveInfo(5, CFG);
    const w10 = survivalWaveInfo(10, CFG);

    expect(w1.isBoss).toBe(false);
    expect(w4.strengthPct).toBeGreaterThan(w1.strengthPct);
    expect(w5.isBoss).toBe(true);
    expect(w5.bossTitle).toBeTruthy();
    expect(w5.uniques).toBe(1);
    expect(w5.strengthPct).toBeGreaterThan(w4.strengthPct + 10);
    expect(w10.isBoss).toBe(true);
    expect(w10.uniques).toBe(2);
  });

  it('gera adversário com Únicas em onda de Chefe e força da onda aplicada', () => {
    const { team, info } = withRandomSource(seededRandom(99), () =>
      generateSurvivalOpponent(5, CFG, { name: 'Meu Clube' }),
    );
    expect(info.isBoss).toBe(true);
    expect(team.players.slice(0, 11).filter(p => p.rarity === 'unique')).toHaveLength(1);
    expect(team.players[0].botEvolutionPercent).toBe(info.strengthPct);
  });

  it('gera 3 recompensas pós-vitória e aplica reforço, característica e fôlego corretamente', () => {
    const team = mkPlayerTeam();
    const owned = new Set(team.players.map(p => p.id));
    const rewards = withRandomSource(seededRandom(21), () => generateSurvivalRewards(5, true, owned));
    expect(rewards).toHaveLength(3);
    expect(rewards.map(r => r.kind)).toEqual(['player', 'trait', 'recovery']);

    const afterPlayer = applySurvivalReward(team, rewards[0]);
    expect(afterPlayer.team.players.length).toBe(team.players.length + 1);

    const afterTrait = applySurvivalReward(team, rewards[1]);
    expect(afterTrait.creditsDelta).toBeGreaterThan(0);

    const afterRecovery = applySurvivalReward(team, rewards[2]);
    expect(afterRecovery.creditsDelta).toBe(320);
    expect(afterRecovery.team.players[0].overall).toBeGreaterThanOrEqual(team.players[0].overall);
  });

  it('derrota tira 1 vida e repete a onda; vitória avança e Chefe devolve vida; sem vidas acaba', () => {
    const w4 = survivalWaveInfo(4, CFG);
    const w5 = survivalWaveInfo(5, CFG);
    let run = newSurvivalRun(CFG);
    run = survivalRunAfterMatch(run, survivalWaveInfo(1, CFG), 'A', false, 0, 2);
    expect(run).toMatchObject({ wave: 1, lives: 1, over: false });
    run = survivalRunAfterMatch({ ...run, wave: 5 }, w5, 'B', true, 3, 1);
    expect(run).toMatchObject({ wave: 6, lives: 2, bosses: 1, wins: 1 });
    run = survivalRunAfterMatch(survivalRunAfterMatch(run, w4, 'C', false, 0, 1), w4, 'D', false, 0, 1);
    expect(run.over).toBe(true);
    expect(run.history).toHaveLength(4);
    expect(survivalScore(run)).toBe(100 + 250);
  });

  it('onda 1 usa postura equilibrada e a premiação de consolo é menor que a da vitória', () => {
    const { team, info } = withRandomSource(seededRandom(7), () => generateSurvivalOpponent(1, CFG, { name: 'Meu Clube' }));
    expect(team.playStyle).toBe('balanced');
    expect(info.consolationCredits).toBeLessThan(info.rewardCredits);
  });
});
