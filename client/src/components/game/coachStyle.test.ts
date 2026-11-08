import { describe, expect, it } from 'vitest';
import { COACHES } from '@shared/game/gameData';
import { coachColor, coachIcon, coachShortName } from './coachStyle';

describe('aparência dos técnicos', () => {
  it('põe o sobrenome embaixo do retrato, com exceção de Luis Enrique', () => {
    const shortName = (id: string) => coachShortName(id, COACHES.find(coach => coach.id === id)!.name);
    expect(shortName('guardiola')).toBe('Guardiola');
    expect(shortName('klopp')).toBe('Klopp');
    expect(shortName('ferguson')).toBe('Ferguson');
    expect(shortName('luis_enrique')).toBe('Luis Enrique');
  });

  it('todo técnico tem nome curto que cabe numa linha da faixa', () => {
    for (const coach of COACHES) expect(coachShortName(coach.id, coach.name).length).toBeLessThanOrEqual(13);
  });

  it('dá cor a todo técnico e usa a cor padrão para um desconhecido', () => {
    for (const coach of COACHES) expect(coachColor(coach.id)).toMatch(/^#[0-9A-F]{6}$/i);
    expect(coachColor('desconhecido')).toBe('#C9A84C');
    expect(coachIcon('desconhecido')).toBeUndefined();
  });
});
