import { describe, expect, it } from 'vitest';
import { botCrestId, generateBotTeam, pickBotNames } from './gameEngine';
import { PLAYERS } from './gameData';
import { seededRandom, withRandomSource } from './random';

describe('bot roster', () => {
  it('não adiciona atributos aleatórios aos titulares dos bots', () => {
    const bot = withRandomSource(seededRandom(81), () => generateBotTeam('Teste', 0.97));
    for (const player of bot.players.slice(0, 11)) {
      const base = PLAYERS.find(candidate => candidate.id === player.id)!;
      expect([player.overall, player.pace, player.shooting, player.passing, player.dribbling, player.defending, player.physical, player.vision, player.composure])
        .toEqual([base.overall, base.pace, base.shooting, base.passing, base.dribbling, base.defending, base.physical, base.vision, base.composure]);
    }
  });
  it('never reuses a human club name or crest, and still fills the biggest league', () => {
    const humans = [
      { name: 'real madrid', crestId: 'manchester-city' },
      { name: 'Meu Time', crestId: 'barcelona' },
      { name: 'Atletico de Madrid', crestId: null },
    ];
    const bots = pickBotNames(33, humans);
    expect(bots).toHaveLength(33);
    expect(new Set(bots).size).toBe(33);
    expect(bots).not.toContain('Real Madrid');        // same name (case-insensitive)
    expect(bots).not.toContain('Atlético de Madrid'); // same name (accent-insensitive)
    expect(bots).not.toContain('Manchester City');    // same crest
    expect(bots).not.toContain('FC Barcelona');       // same crest
    const crests = bots.map(botCrestId);
    expect(crests).not.toContain('manchester-city');
    expect(crests).not.toContain('barcelona');
    expect(new Set(crests).size).toBe(crests.length);
  });

  it('varia os clubes entre competições e mantém a seleção reproduzível', () => {
    const draw = (seed: number) => withRandomSource(seededRandom(seed), () => pickBotNames(12, [{ name: 'Meu Time' }]));
    expect(draw(1)).toEqual(draw(1));
    expect(draw(1)).not.toEqual(draw(2));
    expect(new Set(Array.from({ length: 20 }, (_, seed) => draw(seed)).flat()).size).toBeGreaterThan(50);
  });

  it('preserva a ordem conhecida para a partida de treino', () => {
    expect(pickBotNames(3, [{ name: 'Meu Time' }], false)).toEqual(['Real Madrid', 'Manchester City', 'Bayern München']);
  });
});
