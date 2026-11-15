import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { COACHES } from './gameData';
import { DEFAULT_STADIUM, PRIME_STADIUMS, coachPrimePhotoUrl, stadiumDisplayFor, stadiumFor } from './stadium';

describe('stadium', () => {
  it('estádio padrão dá +3 em todos os atributos e aponta pro asset webp', () => {
    expect(DEFAULT_STADIUM.homeAttrBonus).toBe(3);
    expect(DEFAULT_STADIUM.photoUrl).toBe('/stadiums/default.webp');
    expect(DEFAULT_STADIUM.name).toBe('Estádio Padrão');
  });
});

describe('estádios Prime', () => {
  it('stadiumFor volta o padrão sem prime e o temático com prime', () => {
    expect(stadiumFor('guardiola', false)).toBe(DEFAULT_STADIUM);
    const et = stadiumFor('guardiola', true);
    expect(et.name).toBe('Etihad');
    expect(et.homeAttrBonus).toBe(11);
    expect(et.prime).toBe(true);
  });
  it('tem os 7 técnicos e uma foto Prime para o catálogo visual', () => {
    for (const id of ['guardiola', 'klopp', 'ancelotti', 'mourinho', 'zidane', 'ferguson', 'luis_enrique']) {
      const s = PRIME_STADIUMS[id];
      expect(s.homeAttrBonus).toBe(11);
      expect(s.prime).toBe(true);
      expect(s.coachPhotoUrl).toMatch(/^\/coaches\/prime\//);
    }
  });
  it('todo técnico tem uma foto Prime que existe e difere da normal (inclusive os de evento)', () => {
    for (const coach of COACHES) {
      const photo = coachPrimePhotoUrl(coach.id);
      expect(photo, coach.id).toBeTruthy();
      expect(photo, coach.id).not.toBe(coach.photoUrl);
      expect(existsSync(resolve(__dirname, '../../client/public', photo!.slice(1))), `${coach.id}: ${photo}`).toBe(true);
    }
  });
  it('nível 5 usa a foto do estádio Prime sem ativar os buffs temáticos do técnico', () => {
    const displayed = stadiumDisplayFor('guardiola', 5);
    expect(displayed.name).toBe('Etihad');
    expect(displayed.photoUrl).toBe('/stadiums/etihad.webp');
    expect(displayed.homeAttrBonus).toBe(11);
    expect(displayed.prime).toBe(true);
  });
});
