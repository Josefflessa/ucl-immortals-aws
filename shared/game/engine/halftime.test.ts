import { describe, expect, it } from 'vitest';
import { COACHES, PLAYERS } from '../gameData';
import { seededRandom, withRandomSource } from '../random';
import { generateBotTeam, rebuildTeamChemistry } from './bots';
import { applyPostMatchCardProgress } from './attributes';
import { simulateFirstHalf, simulateSecondHalf } from './matchSim';
import type { PlayerCard, Team } from './teamModel';

function mkTeam(id: string, name: string, sliceStart: number): Team {
  const players: PlayerCard[] = PLAYERS.slice(sliceStart, sliceStart + 15).map(p => ({
    ...p,
    chemistryScore: 0,
    isOOP: false,
  }));
  return rebuildTeamChemistry({
    id,
    name,
    coachId: COACHES[0].id,
    formationId: '4-3-3',
    playStyle: 'balanced',
    players,
    captain: players[4].id,
    totalChemistry: 0,
    isBot: false,
  });
}

describe('Intervalo Tático aos 45\' (simulateFirstHalf + simulateSecondHalf)', () => {
  it('simula 1º e 2º tempos com substituição, registra evento no min 45 e cria playerStats para quem entra', () => {
    const home = mkTeam('h1', 'Time A', 0);
    const away = withRandomSource(seededRandom(12), () => generateBotTeam('Rival', 0.75));
    const outPlayer = home.players[5];
    const inPlayer = home.players[12];

    const snap = withRandomSource(seededRandom(33), () => simulateFirstHalf(home, away, false, false, true, false));
    expect(snap.firstHalf.durationMinutes).toBe(45);
    expect(snap.startingLineups.home).toContain(outPlayer.id);
    expect(snap.startingLineups.home).not.toContain(inPlayer.id);

    const nextPlayers = [...snap.home.players];
    nextPlayers[5] = inPlayer;
    nextPlayers[12] = outPlayer;
    const adjustedHome = rebuildTeamChemistry({ ...snap.home, players: nextPlayers, playStyle: 'all_out_attack' });

    const full = withRandomSource(seededRandom(34), () =>
      simulateSecondHalf(snap, adjustedHome, snap.away, { home: [{ outId: outPlayer.id, inId: inPlayer.id }] }),
    );

    expect(full.durationMinutes).toBe(90);
    expect(full.startingLineups?.home).toEqual(snap.startingLineups.home);
    expect(full.startingCaptains?.home).toBe(snap.startingCaptains.home);
    expect(full.substitutedIn?.home).toEqual([inPlayer.id]);
    expect(full.events.some(e => e.minute === 45 && e.playerId === inPlayer.id)).toBe(true);
    expect(Object.values(full.playerStats).some(ps => ps.playerId === inPlayer.id)).toBe(true);
  });

  it('Encostado não conta partida no banco para reserva que entrou no 2º tempo, mas conta para quem ficou no banco', () => {
    const home = mkTeam('h2', 'Time B', 40);
    const away = withRandomSource(seededRandom(15), () => generateBotTeam('Rival B', 0.75));
    // Dois reservas com Encostado: índice 11 vai entrar no 2º tempo, índice 12 vai ficar no banco o jogo todo.
    home.players[11] = { ...home.players[11], encostado: true, encostadoBenchGames: 0, encostadoMatchIds: [] };
    home.players[12] = { ...home.players[12], encostado: true, encostadoBenchGames: 0, encostadoMatchIds: [] };

    const outPlayer = home.players[6];
    const subIn = home.players[11];
    const stayedBench = home.players[12];

    const snap = withRandomSource(seededRandom(41), () => simulateFirstHalf(home, away, false, false, true, false));
    const nextPlayers = [...snap.home.players];
    nextPlayers[6] = subIn;
    nextPlayers[11] = outPlayer;
    const adjustedHome = rebuildTeamChemistry({ ...snap.home, players: nextPlayers });

    const full = withRandomSource(seededRandom(42), () =>
      simulateSecondHalf(snap, adjustedHome, snap.away, { home: [{ outId: outPlayer.id, inId: subIn.id }] }),
    );

    const updated = applyPostMatchCardProgress(home, full, 'match-ht-1', false);
    const afterSubIn = updated.players.find(p => p.id === subIn.id)!;
    const afterStayed = updated.players.find(p => p.id === stayedBench.id)!;

    expect(afterSubIn.encostadoBenchGames ?? 0).toBe(0);
    expect(afterStayed.encostadoBenchGames).toBe(1);
  });
});
