import { describe, expect, it } from 'vitest';
import { PLAYERS } from '@shared/game/gameData';
import { statKey, type MatchResult } from '@shared/game/gameEngine';
import { getPlayerSeasonStats } from '@shared/game/engine/tournament';
import { buildCompetitionSeasonRows } from '@shared/game/competitionSeasonRows';
import { bestOfTeam, buildLeaderboard, buildLeaderboards, describeStats, normalizeSeasonStats, splitPodium, visibleEntries, type LeaderSubject } from './leaderboards';

const player = (id: string, teamId: string, stats: LeaderSubject['stats'], extra: Partial<LeaderSubject> = {}): LeaderSubject => ({
  id, teamId, shortName: id, position: 'CM', stats, ...extra,
});
const ids = (entries: { player: { id: string } }[]) => entries.map(entry => entry.player.id);

describe('normalizeSeasonStats', () => {
  it('turns missing, NaN, negative and fractional numbers into clean counts', () => {
    const stats = normalizeSeasonStats({ played: 3, goals: Number.NaN, assists: -2, yellowCards: 2.9, redCards: undefined, tackles: Infinity });
    expect(stats).toMatchObject({ played: 3, goals: 0, assists: 0, yellowCards: 2, redCards: 0, tackles: 0 });
    expect(normalizeSeasonStats(null).played).toBe(0);
    expect(normalizeSeasonStats(undefined).ratingAvg).toBe(0);
  });

  it('rebuilds the rating average from the sum when the stored one is missing', () => {
    expect(normalizeSeasonStats({ played: 4, ratingSum: 30 }).ratingAvg).toBe(7.5);
    expect(normalizeSeasonStats({ played: 2, ratingAvg: Number.NaN, ratingSum: 0 }).ratingAvg).toBe(0);
  });
});

describe('positions are always unique', () => {
  it('numbers 1, 2, 3... even when five players have exactly the same numbers', () => {
    const subjects = ['e', 'b', 'd', 'a', 'c'].map(id => player(id, `t-${id}`, { played: 5, goals: 9, assists: 2, ratingAvg: 7 }));
    const entries = buildLeaderboard('goals', subjects);
    expect(entries.map(entry => entry.rank)).toEqual([1, 2, 3, 4, 5]);
    // The last criteria are the name and then team + card, so the order is fixed.
    expect(ids(entries)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('keeps the same order whatever order the players arrive in', () => {
    const subjects = [
      player('a', 't1', { played: 5, goals: 4, assists: 1 }),
      player('b', 't2', { played: 5, goals: 4, assists: 1 }),
      player('c', 't3', { played: 4, goals: 4, assists: 1 }),
      player('d', 't4', { played: 5, goals: 6, assists: 0 }),
      player('e', 't5', { played: 3, goals: 1, assists: 7 }),
    ];
    const expected = ids(buildLeaderboard('goals', subjects));
    for (let turn = 0; turn < 5; turn++) {
      const shuffled = [...subjects.slice(turn), ...subjects.slice(0, turn)].reverse();
      expect(ids(buildLeaderboard('goals', shuffled))).toEqual(expected);
    }
  });

  it('returns empty lists for an empty league', () => {
    const boards = buildLeaderboards([]);
    expect(Object.values(boards).every(list => list.length === 0)).toBe(true);
  });
});

describe('tie-break criteria', () => {
  it('goals: goals, then assists, then fewer games, then rating', () => {
    const subjects = [
      player('moreGames', 't1', { played: 6, goals: 5, assists: 2, ratingAvg: 8 }),
      player('moreAssists', 't2', { played: 6, goals: 5, assists: 4, ratingAvg: 6 }),
      player('fewerGames', 't3', { played: 4, goals: 5, assists: 2, ratingAvg: 6 }),
      player('betterRating', 't4', { played: 4, goals: 5, assists: 2, ratingAvg: 7.5 }),
      player('leader', 't5', { played: 9, goals: 6, assists: 0 }),
    ];
    expect(ids(buildLeaderboard('goals', subjects))).toEqual(['leader', 'moreAssists', 'betterRating', 'fewerGames', 'moreGames']);
  });

  it('assists: assists, then goals, then fewer games, then rating', () => {
    const subjects = [
      player('a', 't1', { played: 5, assists: 7, goals: 1 }),
      player('b', 't2', { played: 5, assists: 7, goals: 3 }),
      player('c', 't3', { played: 3, assists: 7, goals: 1 }),
    ];
    expect(ids(buildLeaderboard('assists', subjects))).toEqual(['b', 'c', 'a']);
  });

  it('ratings: only from three games on; rating, then more games, then goals + assists', () => {
    const subjects = [
      player('few', 't1', { played: 2, ratingAvg: 9.5 }),
      player('some', 't2', { played: 3, ratingAvg: 7.4, goals: 1 }),
      player('many', 't3', { played: 6, ratingAvg: 7.4 }),
      player('contrib', 't4', { played: 3, ratingAvg: 7.4, goals: 2, assists: 2 }),
      player('best', 't5', { played: 4, ratingSum: 32 }),
    ];
    const entries = buildLeaderboard('ratings', subjects);
    expect(ids(entries)).toEqual(['best', 'many', 'contrib', 'some']);
    expect(entries.map(entry => entry.rank)).toEqual([1, 2, 3, 4]);
  });

  it('ratings: the same rating on 2nd and 3rd still gives two different positions', () => {
    const subjects = [
      player('first', 't1', { played: 5, ratingAvg: 8.1 }),
      player('second', 't2', { played: 5, ratingAvg: 7.5 }),
      player('third', 't3', { played: 4, ratingAvg: 7.5 }),
    ];
    const entries = buildLeaderboard('ratings', subjects);
    expect(entries.map(entry => [entry.player.id, entry.rank])).toEqual([['first', 1], ['second', 2], ['third', 3]]);
  });

  it('keepers: only goalkeepers who played; saves, then more games, then rating', () => {
    const subjects = [
      player('gk1', 't1', { played: 4, saves: 25, ratingAvg: 6 }, { position: 'GK' }),
      player('gk2', 't2', { played: 6, saves: 25, ratingAvg: 6 }, { position: 'GK' }),
      player('gk3', 't3', { played: 6, saves: 25, ratingAvg: 7 }, { position: 'GK' }),
      player('gk4', 't4', { played: 0, saves: 0 }, { position: 'GK' }),
      player('def', 't5', { played: 4, saves: 30 }),
    ];
    expect(ids(buildLeaderboard('keepers', subjects))).toEqual(['gk3', 'gk2', 'gk1']);
  });

  it('tackles: tackles, then fewer games, then rating', () => {
    const subjects = [
      player('a', 't1', { played: 5, tackles: 8, ratingAvg: 7 }),
      player('b', 't2', { played: 3, tackles: 8, ratingAvg: 6 }),
      player('c', 't3', { played: 5, tackles: 8, ratingAvg: 7.5 }),
    ];
    expect(ids(buildLeaderboard('tackles', subjects))).toEqual(['b', 'c', 'a']);
  });

  it('discipline: reds first, then yellows, then fewer games, then the name', () => {
    const subjects = [
      player('sixYellows', 't1', { played: 6, yellowCards: 6, redCards: 0 }),
      player('oneRed', 't2', { played: 6, yellowCards: 0, redCards: 1 }),
      player('redAndYellow', 't3', { played: 6, yellowCards: 1, redCards: 1 }),
      player('threeYellows', 't4', { played: 6, yellowCards: 3 }),
      player('zeca', 't5', { played: 5, yellowCards: 2 }),
      player('abel', 't6', { played: 5, yellowCards: 2 }),
      player('caio', 't7', { played: 3, yellowCards: 2 }),
    ];
    const entries = buildLeaderboard('cards', subjects);
    expect(ids(entries)).toEqual(['redAndYellow', 'oneRed', 'sixYellows', 'threeYellows', 'caio', 'abel', 'zeca']);
    expect(entries.map(entry => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('what is on the list', () => {
  it('leaves out players with nothing to show, even with NaN or missing stats', () => {
    const subjects = [player('a', 't1', { goals: Number.NaN }), player('b', 't2', undefined), player('c', 't3', { goals: 0 }), player('d', 't4', { goals: 2 })];
    expect(ids(buildLeaderboard('goals', subjects))).toEqual(['d']);
  });

  it('keeps the same card on two teams as two entries with different keys', () => {
    const subjects = [player('bender', 'psg', { goals: 2 }), player('bender', 'bot-4', { goals: 2 })];
    const entries = buildLeaderboard('goals', subjects);
    expect(entries).toHaveLength(2);
    expect(new Set(entries.map(entry => entry.key)).size).toBe(2);
  });

  it('drops an exact duplicate (same card on the same team)', () => {
    const subjects = [player('a', 't1', { goals: 3 }), player('a', 't1', { goals: 3 })];
    expect(buildLeaderboard('goals', subjects)).toHaveLength(1);
  });
});

describe('podium and list', () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => player(`p${String(i).padStart(2, '0')}`, `t${i}`, { goals: 30 - i }));

  it('the podium is always the first three of the order, the rest go to the list', () => {
    const entries = buildLeaderboard('goals', many(10));
    const { podium, rest } = splitPodium(entries);
    expect(podium.map(entry => entry.rank)).toEqual([1, 2, 3]);
    expect(rest.map(entry => entry.rank)).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });

  it('a huge tie still gives a podium of exactly three, then single positions', () => {
    const entries = buildLeaderboard('goals', Array.from({ length: 12 }, (_, i) => player(`z${String(i).padStart(2, '0')}`, `t${i}`, { goals: 4, played: 5 })));
    const { podium, rest } = splitPodium(entries);
    expect(podium).toHaveLength(3);
    expect(rest.map(entry => entry.rank)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('has fewer than three on the podium only when there are fewer than three players', () => {
    expect(splitPodium(buildLeaderboard('goals', many(2))).podium).toHaveLength(2);
    expect(splitPodium(buildLeaderboard('goals', many(0))).podium).toHaveLength(0);
  });

  it('shows the first fifteen on the screen', () => {
    expect(visibleEntries(buildLeaderboard('goals', many(40)))).toHaveLength(15);
    expect(visibleEntries(buildLeaderboard('goals', many(4)))).toHaveLength(4);
  });

  it('finds the best player of your team with his unique position and says if the screen already shows him', () => {
    const subjects = [...many(20), player('mine', 'me', { goals: 1 }), player('mine2', 'me', { goals: 1 })];
    const entries = buildLeaderboard('goals', subjects);
    const shown = visibleEntries(entries);
    const best = bestOfTeam(entries, shown, 'me');
    expect(best?.entry.player.id).toBe('mine');
    expect(best?.inList).toBe(false);
    expect(best?.entry.rank).toBe(21);
    expect(bestOfTeam(entries, shown, 'nobody')).toBeNull();
    expect(bestOfTeam(entries, shown, null)).toBeNull();
    const top = bestOfTeam(buildLeaderboard('goals', [player('mine', 'me', { goals: 99 }), ...many(5)]), shown, 'me');
    expect(top?.entry.rank).toBe(1);
  });
});

describe('describeStats', () => {
  const stats = normalizeSeasonStats({ played: 1, goals: 1, assists: 2, tackles: 1, saves: 3, yellowCards: 3, redCards: 1, ratingAvg: 7.456 });
  it('says every category in words', () => {
    expect(describeStats('cards', stats)).toBe('3 amarelos e 1 vermelho');
    expect(describeStats('goals', stats)).toBe('1 gol');
    expect(describeStats('assists', stats)).toBe('2 assistências');
    expect(describeStats('ratings', stats)).toBe('nota média 7.46 em 1 jogo');
    expect(describeStats('keepers', stats)).toBe('3 defesas');
    expect(describeStats('tackles', stats)).toBe('1 desarme');
  });
});
describe('a card sold after playing', () => {
  it('stays in the rankings with the numbers it made', () => {
    const [kept, sold] = [PLAYERS[0]!, PLAYERS[1]!];
    const line = (card: typeof kept, goals: number) => ({
      playerId: card.id, playerName: card.shortName, teamId: 'me', rating: 7, goals, assists: 0, shots: 0, tackles: 0, saves: 0,
      fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 0,
    });
    const result = {
      homeTeamId: 'me', awayTeamId: 'other', homeGoals: 5, awayGoals: 0, winner: 'me',
      playerStats: { [statKey('me', kept.id)]: line(kept, 1), [statKey('me', sold.id)]: line(sold, 4) },
    } as unknown as MatchResult;
    // The roster no longer has the sold card.
    const rows = buildCompetitionSeasonRows([{ id: 'me', name: 'Meu time', players: [kept] }], [result],
      (playerId, teamId) => normalizeSeasonStats(getPlayerSeasonStats(playerId, teamId, [result])));
    const subjects = rows.map(({ pl, team, stats }) => ({ ...pl, position: pl.position ?? '', teamId: team.id, stats }));
    expect(buildLeaderboards(subjects).goals.map(entry => [entry.player.id, entry.stats.goals])).toEqual([[sold.id, 4], [kept.id, 1]]);
  });
});
