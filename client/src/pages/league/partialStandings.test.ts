import { describe, expect, it } from 'vitest';
import { computeStandings, type LeagueFixture, type Team } from '@shared/game/gameEngine';
import { hiddenRoundFixtures, visibleStandings } from './partialStandings';

const team = (id: string) => ({ id, name: id, players: [] }) as unknown as Team;
const teams = ['ana-fc', 'bruno-fc', 'bot-1', 'bot-2', 'bot-3', 'bot-4'].map(team);
const players = [
  { id: 'ana', connected: true, team: { id: 'ana-fc' } },
  { id: 'bruno', connected: true, team: { id: 'bruno-fc' } },
];
const fx = (round: number, home: string, away: string, homeGoals: number, awayGoals: number, played = true): LeagueFixture => ({
  round, homeTeamId: home, awayTeamId: away, played,
  result: played ? { homeTeamId: home, awayTeamId: away, homeGoals, awayGoals, winner: homeGoals > awayGoals ? home : homeGoals < awayGoals ? away : null, events: [], stats: {} } : undefined,
}) as unknown as LeagueFixture;

// Round 1 is old. Round 2 is being watched: Ana beat bot-3, Bruno lost to bot-4, bot-1 beat bot-2.
const fixtures = [
  fx(1, 'ana-fc', 'bot-1', 0, 1),
  fx(2, 'ana-fc', 'bot-3', 2, 0),
  fx(2, 'bruno-fc', 'bot-4', 0, 3),
  fx(2, 'bot-1', 'bot-2', 1, 0),
];
const points = (table: ReturnType<typeof visibleStandings>, id: string) => table.find(entry => entry.teamId === id)?.points;

describe('hiddenRoundFixtures', () => {
  it('hides nothing when nobody is pending', () => {
    expect(hiddenRoundFixtures(fixtures, 2, 'ana', players, [])).toEqual([]);
  });

  it('hides only human matches whose owner is still watching, never bot matches or earlier rounds', () => {
    const hidden = hiddenRoundFixtures(fixtures, 2, 'ana', players, ['bruno']);
    expect(hidden.map(f => f.awayTeamId)).toEqual(['bot-4']);
  });

  it('hides your own match until you are done, and the other human match from you', () => {
    const hidden = hiddenRoundFixtures(fixtures, 2, 'ana', players, ['ana', 'bruno']);
    expect(hidden.map(f => f.awayTeamId).sort()).toEqual(['bot-3', 'bot-4']);
  });

  it('ignores matches that were not played', () => {
    const withUnplayed = [...fixtures, fx(2, 'bot-3', 'bot-4', 0, 0, false)];
    expect(hiddenRoundFixtures(withUnplayed, 2, 'ana', players, ['bruno'])).toHaveLength(1);
  });
});

describe('visibleStandings', () => {
  // What the server sends: every played match counted.
  const server = computeStandings(teams, fixtures.filter(f => f.played));

  it('is the server table itself when nothing is hidden', () => {
    const serverTable = [{ teamId: 'x' }] as unknown as ReturnType<typeof visibleStandings>;
    expect(visibleStandings(teams, fixtures, [], serverTable)).toBe(serverTable);
  });

  it('respeita os pontos personalizados enquanto partidas estão ocultas', () => {
    const hidden = hiddenRoundFixtures(fixtures, 2, 'ana', players, ['bruno']);
    const table = visibleStandings(teams, fixtures, hidden, server, { win: 5, draw: 2, loss: 1 });
    expect(points(table, 'ana-fc')).toBe(6);
    expect(points(table, 'bot-1')).toBe(10);
    expect(points(table, 'bot-4')).toBe(0);
  });

  it('leaves the hidden match out and keeps every other result, so the two teams keep their earlier numbers', () => {
    const hidden = hiddenRoundFixtures(fixtures, 2, 'ana', players, ['bruno']);
    const table = visibleStandings(teams, fixtures, hidden, server);
    // Bruno's match (bot-4 3-0) is not counted yet.
    expect(points(table, 'bruno-fc')).toBe(0);
    expect(points(table, 'bot-4')).toBe(0);
    // Ana's own match, the bot match and round 1 all count.
    expect(points(table, 'ana-fc')).toBe(3);
    expect(points(table, 'bot-1')).toBe(6);
    // When Bruno finishes the full table comes back.
    expect(points(visibleStandings(teams, fixtures, [], server), 'bot-4')).toBe(3);
  });
});
