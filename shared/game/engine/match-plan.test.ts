import { describe, expect, it, vi } from 'vitest';
import { withMatchIntensity } from '../discipline';
import { seededRandom, withRandomSource } from '../random';
import { generateBotTeam } from './bots';
import * as chemistry from './chemistry';
import { runMatchSimulation } from './matchSim';
import * as strength from './strength';
import { setStatIds, type MatchStats, type PlayerMatchStat } from './teamModel';

const emptyStats = () => ({ homePos: 50, awayPos: 50, homeShots: 0, awayShots: 0, homeShotsOnTarget: 0, awayShotsOnTarget: 0, homeFouls: 0, awayFouls: 0, homeSaves: 0, awaySaves: 0, homeCorners: 0, awayCorners: 0 }) as MatchStats;

describe('gatilhos durante a partida', () => {
  it('respeita minuto, diferença de gols e ordem dos gatilhos para ambos os times', () => {
    const { home, away } = withRandomSource(seededRandom(401), () => ({ home: generateBotTeam('Casa', 0.8), away: generateBotTeam('Fora', 0.8) }));
    home.matchPlan = { triggers: [
      { id: 'three', condition: 'losing', margin: 3, minute: 65, action: 'all_out_attack' },
      { id: 'two', condition: 'losing', margin: 2, minute: 65, action: 'counter' },
    ] };
    away.matchPlan = { triggers: [{ id: 'lead', condition: 'winning', margin: 2, minute: 65, action: 'defensive' }] };
    setStatIds(home, away);
    const result = withRandomSource(seededRandom(402), () => withMatchIntensity({ cards: 0, injuries: 0 }, () =>
      runMatchSimulation(home, away, 64, 65, 0, 2, [], emptyStats(), {}, false, false, false, true)));
    const changes = result.events.filter(event => event.type === 'tactic');
    expect(changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ teamId: home.id, triggerId: 'two', minute: 65, tacticAction: 'counter' }),
      expect.objectContaining({ teamId: away.id, triggerId: 'lead', minute: 65, tacticAction: 'defensive' }),
    ]));
    expect(changes.some(event => event.triggerId === 'three')).toBe(false);
  });
  it('troca a tática no minuto configurado, usa seus efeitos e não dispara de novo ao retomar', () => {
    const { home, away } = withRandomSource(seededRandom(410), () => ({ home: generateBotTeam('Casa', 0.8), away: generateBotTeam('Fora', 0.8) }));
    home.playStyle = 'balanced';
    home.matchPlan = { triggers: [{ id: 'draw', condition: 'draw', minute: 15, action: 'possession' }] };
    setStatIds(home, away);
    const playerStats: Record<string, PlayerMatchStat> = {};
    const playmaking = vi.spyOn(chemistry, 'teamPlaymaking');
    try {
      const first = withRandomSource(seededRandom(412), () => withMatchIntensity({ cards: 0, injuries: 0 }, () =>
        runMatchSimulation(home, away, 14, 15, 0, 0, [], emptyStats(), playerStats, false, false, false, true)));
      expect(first.events.filter(event => event.type === 'tactic')).toEqual([expect.objectContaining({ minute: 15, teamId: home.id, triggerId: 'draw', tacticAction: 'possession' })]);
      expect(playmaking.mock.calls.some(([team, tactic]) => team.id === home.id && tactic === 'possession')).toBe(true);
      playmaking.mockClear();
      const second = withRandomSource(seededRandom(413), () => withMatchIntensity({ cards: 0, injuries: 0 }, () =>
        runMatchSimulation(home, away, 15, 16, first.homeGoals, first.awayGoals, first.events, first.stats, playerStats, false, false, false, true)));
      expect(second.events.filter(event => event.teamId === home.id && event.triggerId === 'draw')).toHaveLength(1);
      expect(playmaking.mock.calls.some(([team, tactic]) => team.id === home.id && tactic === 'possession')).toBe(true);
    } finally { playmaking.mockRestore(); }
  });

  it('aciona os gatilhos de vermelho no mesmo minuto, inclusive aos 90', () => {
    const { home, away } = withRandomSource(seededRandom(420), () => ({ home: generateBotTeam('Casa', 0.8), away: generateBotTeam('Fora', 0.8) }));
    for (const team of [home, away]) {
      team.playStyle = 'balanced';
      team.matchPlan = { triggers: [
        { id: 'own', condition: 'red_card', minute: 0, action: 'defensive' },
        { id: 'opponent', condition: 'opponent_red_card', minute: 0, action: 'all_out_attack' },
      ] };
    }
    setStatIds(home, away);
    let found = false;
    for (let seed = 1; seed <= 40 && !found; seed++) {
      const result = withRandomSource(seededRandom(seed), () => withMatchIntensity({ cards: 1000000, injuries: 0 }, () =>
        runMatchSimulation(home, away, 89, 90, 0, 0, [], emptyStats(), {}, false, false, false, true)));
      const redIndex = result.events.findIndex(event => event.type === 'red');
      if (redIndex < 0) continue;
      found = true;
      const red = result.events[redIndex];
      const changes = result.events.slice(redIndex + 1).filter(event => event.type === 'tactic');
      expect(changes).toEqual(expect.arrayContaining([
        expect.objectContaining({ teamId: red.teamId, minute: 90, triggerId: 'own', tacticAction: 'defensive' }),
        expect.objectContaining({ teamId: red.teamId === home.id ? away.id : home.id, minute: 90, triggerId: 'opponent', tacticAction: 'all_out_attack' }),
      ]));
    }
    expect(found).toBe(true);
  });

  it('leva para os pênaltis a tática acionada por vermelho no minuto final', () => {
    const { home, away } = withRandomSource(seededRandom(430), () => ({ home: generateBotTeam('Casa', 0.8), away: generateBotTeam('Fora', 0.8) }));
    for (const team of [home, away]) {
      team.playStyle = 'balanced';
      team.matchPlan = { triggers: [{ id: 'red', condition: 'red_card', minute: 0, action: 'defensive' }] };
    }
    setStatIds(home, away);
    const penalties = vi.spyOn(strength, 'simulatePenalties').mockReturnValue({ winner: home.id, homeScore: 5, awayScore: 4, kicks: [] });
    try {
      let found = false;
      for (let seed = 1; seed <= 40 && !found; seed++) {
        penalties.mockClear();
        const result = withRandomSource(seededRandom(seed), () => withMatchIntensity({ cards: 1000000, injuries: 0 }, () =>
          runMatchSimulation(home, away, 89, 90, 0, 0, [], emptyStats(), {}, true, false, true, true)));
        const red = result.events.find(event => event.type === 'red');
        if (!red || !penalties.mock.calls.length) continue;
        found = true;
        expect(penalties.mock.calls[0][red.teamId === home.id ? 3 : 4]).toBe('defensive');
      }
      expect(found).toBe(true);
    } finally { penalties.mockRestore(); }
  });
});
