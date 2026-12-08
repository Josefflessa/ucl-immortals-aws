import { describe, expect, it } from 'vitest';
import { COACHES, PLAYERS, getCompetitionAlbumBonus } from './gameData';
import { simulateMatch } from './gameEngine';
import { createInitialClubProjects } from './clubProjects';
import { seededRandom, withRandomSource } from './random';
import {
  autoPickDreamTeamIds,
  buildDreamTeamForMatch,
  dreamTeamSummary,
  normalizeDreamTeam,
  resolveDreamTeamPlayers,
  simulateDreamTeamDuel,
} from './dreamTeam';

describe('DreamTeam (Time dos Sonhos + X1 Relâmpago)', () => {
  const samplePoolIds = PLAYERS.slice(0, 120).map(p => p.id);

  it('autoPickDreamTeamIds monta 11 titulares únicos respeitando GK na primeira vaga', () => {
    const picked = autoPickDreamTeamIds(samplePoolIds, '4-3-3');
    expect(picked).toHaveLength(11);
    expect(new Set(picked).size).toBe(11);
    const resolved = picked.map(id => PLAYERS.find(p => p.id === id)!);
    expect(resolved[0].position).toBe('GK');
  });

  it('normalizeDreamTeam aceita payload válido, limpa roles fora do XI e rejeita duplicatas ou incompletos', () => {
    const picked = autoPickDreamTeamIds(samplePoolIds, '4-3-3');
    const valid = normalizeDreamTeam({
      name: '  Galácticos  ',
      formationId: '4-3-3',
      coachId: COACHES[0].id,
      playStyle: 'possession',
      playerIds: picked,
      captain: picked[4],
      penaltyTaker: 'id-inexistente',
      albumLevels: { [picked[0]]: 5, 'fora-do-xi': 4 },
    });
    expect(valid).not.toBeNull();
    expect(valid?.name).toBe('Galácticos');
    expect(valid?.captain).toBe(picked[4]);
    expect(valid?.penaltyTaker).toBeUndefined();
    expect(valid?.albumLevels).toEqual({ [picked[0]]: 5 });

    // Rejeita menos de 11 cartas ou repetição.
    expect(normalizeDreamTeam({ name: 'Curto', formationId: '4-3-3', coachId: COACHES[0].id, playerIds: picked.slice(0, 10) })).toBeNull();
    expect(normalizeDreamTeam({ name: 'Dup', formationId: '4-3-3', coachId: COACHES[0].id, playerIds: [...picked.slice(0, 10), picked[0]] })).toBeNull();
  });

  it('buildDreamTeamForMatch aplica bônus de Álbum, calcula resumo e simula X1 Relâmpago completo', () => {
    const idsA = autoPickDreamTeamIds(PLAYERS.slice(0, 100).map(p => p.id), '4-3-3');
    const idsB = autoPickDreamTeamIds(PLAYERS.slice(100, 220).map(p => p.id), '4-4-2');
    const dreamA = normalizeDreamTeam({
      name: 'Time A',
      formationId: '4-3-3',
      coachId: COACHES[0].id,
      playStyle: 'balanced',
      playerIds: idsA,
      captain: idsA[5],
      albumLevels: { [idsA[5]]: 5 },
    })!;
    const dreamB = normalizeDreamTeam({
      name: 'Time B',
      formationId: '4-4-2',
      coachId: COACHES[1].id,
      playStyle: 'counter',
      playerIds: idsB,
      captain: idsB[8],
    })!;

    const playersA = resolveDreamTeamPlayers(dreamA);
    expect(getCompetitionAlbumBonus(playersA[5])).toBeGreaterThan(0);

    const summaryA = dreamTeamSummary(dreamA);
    expect(summaryA.overall).toBeGreaterThan(50);
    expect(summaryA.chemistry).toBeGreaterThanOrEqual(0);

    const home = buildDreamTeamForMatch(dreamA, { id: 'u1', displayName: 'Alice' }, false);
    const away = buildDreamTeamForMatch(dreamB, { id: 'u2', displayName: 'Bob' }, true);
    const result = withRandomSource(seededRandom(42), () => simulateDreamTeamDuel(home, away));
    expect(result.winner).toBeTruthy();
    expect(result.events.length).toBeGreaterThan(0);
    const upgradedHome = { ...home, clubProjects: createInitialClubProjects({ stadium: 5 }) };
    const neutralFinal = withRandomSource(seededRandom(42), () => simulateMatch(upgradedHome, away, true, true, true, true));
    expect(neutralFinal).toEqual(result);
    expect(withRandomSource(seededRandom(42), () => simulateDreamTeamDuel(upgradedHome, away))).toEqual(result);
  });
});
