import { describe, expect, it } from 'vitest';
import { COACHES, PLAYERS } from './gameData';
import { seededRandom, withRandomSource } from './random';
import { generateBotTeam, rebuildTeamChemistry, simulateFirstHalf, simulateSecondHalf, type MatchEvent, type PlayerCard, type Team } from './gameEngine';
import { MAX_HALFTIME_SUBS, applyHalftimeAdjustment, halftimeChanges, hasHalftimeChanges, reviveHalftimeSnapshot, serializeHalftimeSnapshot, type HalftimeAdjustment } from './halftimeAdjust';

function mkTeam(): Team {
  const players: PlayerCard[] = PLAYERS.slice(0, 17).map(p => ({ ...p, chemistryScore: 0, isOOP: false }));
  return rebuildTeamChemistry({
    id: 'h1', name: 'Time A', coachId: COACHES[0].id, formationId: '4-3-3', playStyle: 'balanced',
    players, captain: players[4].id, totalChemistry: 0, isBot: false,
  });
}

const request = (team: Team, over: Partial<HalftimeAdjustment> = {}): HalftimeAdjustment => ({
  playerIds: team.players.map(p => p.id), formationId: team.formationId, playStyle: team.playStyle ?? 'balanced',
  captain: team.captain ?? null, penaltyTaker: team.penaltyTaker ?? null, freeKickTaker: team.freeKickTaker ?? null, ...over,
});
/** Troca o titular de índice `a` pelo reserva de índice `b`. */
const swapped = (team: Team, a: number, b: number): string[] => {
  const ids = team.players.map(p => p.id);
  [ids[a], ids[b]] = [ids[b], ids[a]];
  return ids;
};
const event = (type: MatchEvent['type'], teamId: string, playerId: string): MatchEvent => ({ minute: 30, type, teamId, playerId, description: type });

describe('applyHalftimeAdjustment', () => {
  const team = mkTeam();

  it('sem mudança devolve o time e nenhuma troca', () => {
    const result = applyHalftimeAdjustment(team, [], [], request(team));
    expect(result).toMatchObject({ ok: true, subs: [] });
  });

  it('deriva as trocas do XI inicial contra o novo e aplica formação e tática', () => {
    const result = applyHalftimeAdjustment(team, [], [], request(team, { playerIds: swapped(team, 6, 12), formationId: '4-4-2', playStyle: 'all_out_attack' }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.subs).toEqual([{ outId: team.players[6].id, inId: team.players[12].id }]);
    expect(result.team.formationId).toBe('4-4-2');
    expect(result.team.playStyle).toBe('all_out_attack');
    expect(result.team.players[6].id).toBe(team.players[12].id);
  });

  it('recusa elenco que não é o do time, repetido ou com formato errado', () => {
    expect(applyHalftimeAdjustment(team, [], [], request(team, { playerIds: team.players.slice(1).map(p => p.id) })).ok).toBe(false);
    expect(applyHalftimeAdjustment(team, [], [], request(team, { playerIds: [...team.players.slice(1).map(p => p.id), team.players[1].id] })).ok).toBe(false);
    expect(applyHalftimeAdjustment(team, [], [], request(team, { playerIds: [...team.players.slice(1).map(p => p.id), 'fora'] })).ok).toBe(false);
    expect(applyHalftimeAdjustment(team, [], [], null).ok).toBe(false);
    expect(applyHalftimeAdjustment(team, [], [], request(team, { formationId: 'inexistente' })).ok).toBe(false);
    expect(applyHalftimeAdjustment(team, [], [], request(team, { playStyle: 'inexistente' })).ok).toBe(false);
  });

  it(`aceita até ${MAX_HALFTIME_SUBS} trocas e recusa a sexta`, () => {
    const ids = team.players.map(p => p.id);
    const withSubs = (count: number) => [...ids.slice(0, 11 - count).concat(ids.slice(11, 11 + count)), ...ids.slice(11 - count, 11), ...ids.slice(11 + count)];
    expect(applyHalftimeAdjustment(team, [], [], request(team, { playerIds: withSubs(MAX_HALFTIME_SUBS) })).ok).toBe(true);
    expect(applyHalftimeAdjustment(team, [], [], request(team, { playerIds: withSubs(MAX_HALFTIME_SUBS + 1) })).ok).toBe(false);
  });

  it('expulso não sai e indisponível não entra', () => {
    const redOut = applyHalftimeAdjustment(team, [event('red', team.id, team.players[6].id)], [], request(team, { playerIds: swapped(team, 6, 12) }));
    expect(redOut).toMatchObject({ ok: false });
    const injuredIn = applyHalftimeAdjustment(team, [event('injury', team.id, team.players[12].id)], [], request(team, { playerIds: swapped(team, 6, 12) }));
    expect(injuredIn).toMatchObject({ ok: false });
    const bannedIn = applyHalftimeAdjustment(team, [], [team.players[12].id], request(team, { playerIds: swapped(team, 6, 12) }));
    expect(bannedIn).toMatchObject({ ok: false });
  });

  it('funções precisam ser de titulares e batedores não podem ser goleiros', () => {
    expect(applyHalftimeAdjustment(team, [], [], request(team, { captain: team.players[13].id })).ok).toBe(false);
    const gk = team.players.slice(0, 11).find(p => p.position === 'GK');
    if (gk) expect(applyHalftimeAdjustment(team, [], [], request(team, { penaltyTaker: gk.id })).ok).toBe(false);
  });
});

describe('snapshot do intervalo em JSON', () => {
  it('sobrevive a JSON.stringify e joga o 2º tempo igual ao snapshot original', () => {
    const home = mkTeam();
    const away = withRandomSource(seededRandom(12), () => generateBotTeam('Rival', 0.75));
    const snapshot = withRandomSource(seededRandom(33), () => simulateFirstHalf(home, away, false, false, true, false));
    expect(snapshot.fragilInjurySchedule).toBeInstanceOf(Map);

    const stored = JSON.parse(JSON.stringify(serializeHalftimeSnapshot(snapshot)));
    const revived = reviveHalftimeSnapshot(stored);
    expect(revived.fragilInjurySchedule).toBeInstanceOf(Map);
    expect([...revived.fragilInjurySchedule]).toEqual([...snapshot.fragilInjurySchedule]);

    const play = (snap: typeof snapshot) => withRandomSource(seededRandom(34), () => simulateSecondHalf(structuredClone(snap), snap.home, snap.away));
    const original = play(snapshot);
    const fromJson = play(revived);
    expect(fromJson.durationMinutes).toBe(90);
    expect([fromJson.homeGoals, fromJson.awayGoals]).toEqual([original.homeGoals, original.awayGoals]);
  });
});

describe('halftimeChanges', () => {
  const team = mkTeam();
  it('lista trocas, formação e tática que mudaram, e nada quando nada mudou', () => {
    expect(hasHalftimeChanges(halftimeChanges(team, team))).toBe(false);
    const result = applyHalftimeAdjustment(team, [], [], request(team, { playerIds: swapped(team, 6, 12), formationId: '4-4-2', playStyle: 'all_out_attack' }));
    if (!result.ok) throw new Error(result.error);
    const changes = halftimeChanges(team, result.team);
    expect(changes.subs.map(s => [s.out.id, s.in.id])).toEqual([[team.players[6].id, team.players[12].id]]);
    expect(changes.formation).toEqual({ from: '4-3-3', to: '4-4-2' });
    expect(changes.playStyle).toEqual({ from: 'balanced', to: 'all_out_attack' });
  });
});
