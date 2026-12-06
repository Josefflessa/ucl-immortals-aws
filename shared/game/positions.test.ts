import { describe, expect, it } from 'vitest';
import { effectiveSecondaries } from './gameData.js';
import { normalizeLegacyPlayerPositionsDeep, samePositionForSlot } from './positions.js';

describe('posições equivalentes na vaga da formação', () => {
  it('mapeia LWB/RWB às vagas LB/RB sem equiparar lados ou meio-campo', () => {
    expect(samePositionForSlot('LWB', 'LB')).toBe(true);
    expect(samePositionForSlot('RWB', 'RB')).toBe(true);
    expect(samePositionForSlot('LWB', 'RB')).toBe(false);
    expect(samePositionForSlot('RWB', 'RM')).toBe(false);
  });
});

describe('deep legacy position normalization', () => {
  it('reuses immutable unchanged branches across room patches', () => {
    const players = [{ id: 'player-1', shortName: 'Jogador', position: 'ST' }];
    const history = [{ id: 'match-1', events: [{ type: 'goal' }] }];
    const original = { phase: 'league', players, history, readyPlayers: [] as string[] };
    const cache = new WeakMap<object, unknown>();

    const first = normalizeLegacyPlayerPositionsDeep(original, cache);
    const nextPatch = { ...original, readyPlayers: ['player-1'] };
    const normalizedPatch = normalizeLegacyPlayerPositionsDeep(nextPatch, cache);

    expect(first).toBe(original);
    expect(normalizedPatch).toBe(nextPatch);
    expect(normalizedPatch.players).toBe(players);
    expect(normalizedPatch.history).toBe(history);
  });

  it('still migrates legacy player positions and reuses the migrated immutable result', () => {
    const legacyPlayer = { id: 'player-1', shortName: 'Jogador', position: 'LM', secondaryPositions: ['LM', 'LWB'] };
    const original = { players: [legacyPlayer] };
    const cache = new WeakMap<object, unknown>();

    const migrated = normalizeLegacyPlayerPositionsDeep(original, cache);
    const repeated = normalizeLegacyPlayerPositionsDeep(original, cache);

    expect(migrated.players[0]).toMatchObject({ position: 'LW', secondaryPositions: ['LWB'] });
    expect(repeated).toBe(migrated);
  });
});

describe('secundárias padrão dos atacantes', () => {
  it('ponta troca de lado, centroavante abre pelos lados, e a lista da carta vence o padrão', () => {
    expect(effectiveSecondaries({ position: 'LW' })).toEqual(['RW', 'ST'])
    expect(effectiveSecondaries({ position: 'RW' })).toEqual(['LW', 'ST'])
    expect(effectiveSecondaries({ position: 'ST' })).toEqual(['LW', 'RW'])
    expect(effectiveSecondaries({ position: 'ST', secondaryPositions: [] })).toEqual(['LW', 'RW'])
    expect(effectiveSecondaries({ position: 'LW', secondaryPositions: ['CAM'] })).toEqual(['CAM'])
  })
})
