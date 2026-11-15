import { describe, expect, it } from 'vitest';
import { validateCompetitionFormat } from './competition';
import { capTutorialAbsences, createTutorialFormat, TUTORIAL_STEPS } from './tutorial';

describe('partida de tutorial', () => {
  it('usa um formato que o jogo aceita, com 4 times e 3 rodadas', () => {
    const format = createTutorialFormat();
    expect(validateCompetitionFormat(format)).toBeNull();
    expect(format.teamCount).toBe(4);
    expect(format.leagueRounds).toBe(3);
  });

  it('tem passos com ids únicos e texto sem ponto e vírgula', () => {
    expect(new Set(TUTORIAL_STEPS.map(step => step.id)).size).toBe(TUTORIAL_STEPS.length);
    TUTORIAL_STEPS.forEach(step => {
      expect(step.title.length).toBeGreaterThan(0);
      expect(`${step.title} ${step.text}`).not.toContain(';');
      if (step.advance === 'tap') expect(step.target, `o passo "${step.id}" avança ao toque e precisa de alvo`).toBeTruthy();
    });
  });

  it('começa e termina sem depender de alvo', () => {
    expect(TUTORIAL_STEPS[0].target).toBeUndefined();
    expect(TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1].target).toBeUndefined();
  });

  it('o treino deixa no máximo um desfalque no time do jogador e não mexe nos outros times nem nos amarelos', () => {
    const map = {
      'player_team:a': { yellows: 0, banned: 1, injured: 0 },
      'player_team:b': { yellows: 1, banned: 0, injured: 2 },
      'player_team:c': { yellows: 2, banned: 0, injured: 0 },
      'bot_x:d': { yellows: 0, banned: 1, injured: 0 },
    };
    const capped = capTutorialAbsences(map, 'player_team');
    expect(capped['player_team:a']).toEqual({ yellows: 0, banned: 1, injured: 0 });
    expect(capped['player_team:b']).toEqual({ yellows: 1, banned: 0, injured: 0 });
    expect(capped['player_team:c']).toEqual({ yellows: 2, banned: 0, injured: 0 });
    expect(capped['bot_x:d']).toEqual(map['bot_x:d']);
    expect(capTutorialAbsences({ 'player_team:a': { yellows: 0, banned: 0, injured: 0 } }, 'player_team')).toEqual({ 'player_team:a': { yellows: 0, banned: 0, injured: 0 } });
  });
});
