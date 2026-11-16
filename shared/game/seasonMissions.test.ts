import { describe, expect, it } from 'vitest';
import {
  dailyMissionPeriod, dailyMissionsForKey, DAILY_MISSION_XP, evaluateSeasonMission, SEASON_MISSION_BY_ID, seasonMissionBoard,
  seasonMissionXp, weeklyMissionPeriod, weeklyMissionsForKey, WEEKLY_MISSION_XP, WEEKLY_SEASON_MISSIONS, DAILY_SEASON_MISSIONS, type SeasonMissionRow,
} from './seasonMissions';
import { seasonBounds } from './seasons';

const START = seasonBounds(1).start;
const row = (over: Partial<SeasonMissionRow> = {}): SeasonMissionRow => ({
  mode: 'solo', difficultyId: 'gold', finishStage: 'champion', champion: true, points: 45, completedAt: START + 3_600_000, ...over,
});

describe('season missions', () => {
  it('draws one mission per daily group and three weekly ones, the same for every account', () => {
    for (let day = 0; day < 60; day += 1) {
      const key = `2026-12-${day}`;
      const missions = dailyMissionsForKey(key);
      expect(missions.map(mission => mission.group)).toEqual(['play', 'far', 'challenge']);
      expect(dailyMissionsForKey(key)).toEqual(missions);
      const weekly = weeklyMissionsForKey(`1:w${day}`);
      expect(new Set(weekly.map(mission => mission.id)).size).toBe(3);
      expect(weekly.some(mission => mission.online)).toBe(true);
    }
  });

  it('adds two extra daily and one extra weekly mission for the Imortal track, without repeats', () => {
    for (let day = 0; day < 60; day += 1) {
      const base = dailyMissionsForKey(`2026-12-${day}`);
      const extra = dailyMissionsForKey(`2026-12-${day}`, true);
      expect(extra.slice(0, 3)).toEqual(base);
      expect(extra).toHaveLength(5);
      expect(new Set(extra.map(mission => mission.id)).size).toBe(5);
      const weekBase = weeklyMissionsForKey(`1:w${day}`);
      const weekExtra = weeklyMissionsForKey(`1:w${day}`, true);
      expect(weekExtra.slice(0, 3)).toEqual(weekBase);
      expect(new Set(weekExtra.map(mission => mission.id)).size).toBe(4);
    }
  });

  it('counts the extra missions in the board and the XP only with the Imortal track', () => {
    const now = START + 3_600_000 * 20;
    const board = seasonMissionBoard(1, [], now, true);
    expect(board.daily.missions.filter(status => status.extra)).toHaveLength(2);
    expect(board.weekly.missions.filter(status => status.extra)).toHaveLength(1);
    expect(seasonMissionBoard(1, [], now).daily.missions.some(status => status.extra)).toBe(false);
    const rows = Array.from({ length: 12 }, (_, i) => row({ completedAt: START + 1000 + i, champion: true, points: 100 }));
    expect(seasonMissionXp(1, rows, now, true)).toBeGreaterThan(seasonMissionXp(1, rows, now));
  });

  it('splits the season into São Paulo days and 7-day blocks that never pass the season end', () => {
    const bounds = seasonBounds(1);
    expect(dailyMissionPeriod(1, START + 5)).toMatchObject({ key: '2026-11-15', start: START, end: START + 86_400_000 });
    expect(dailyMissionPeriod(1, START + 86_400_000 - 1).key).toBe('2026-11-15');
    expect(dailyMissionPeriod(1, START + 86_400_000).key).toBe('2026-11-16');
    expect(weeklyMissionPeriod(1, START + 6 * 86_400_000)).toMatchObject({ key: '1:w0' });
    expect(weeklyMissionPeriod(1, START + 7 * 86_400_000)).toMatchObject({ key: '1:w1' });
    const last = weeklyMissionPeriod(1, bounds.end - 1);
    expect(last.end).toBe(bounds.end);
    expect(last.end - last.start).toBeLessThan(7 * 86_400_000);
  });

  it('measures each rule only from competitions completed inside the period', () => {
    const period = dailyMissionPeriod(1, START + 1);
    const get = (id: string) => SEASON_MISSION_BY_ID.get(id)!;
    expect(evaluateSeasonMission(get('d_play_3'), [], period)).toEqual({ progress: 0, target: 3, done: false });
    expect(evaluateSeasonMission(get('d_play_3'), [row(), row(), row({ completedAt: period.end })], period)).toMatchObject({ progress: 2, done: false });
    expect(evaluateSeasonMission(get('d_play_3'), [row(), row(), row()], period).done).toBe(true);
    expect(evaluateSeasonMission(get('w_online_6'), Array.from({ length: 6 }, () => row()), period).done).toBe(false);
    expect(evaluateSeasonMission(get('w_online_6'), Array.from({ length: 6 }, () => row({ mode: 'online' })), period).done).toBe(true);
    expect(evaluateSeasonMission(get('d_play_legend_2'), [row({ difficultyId: 'gold' }), row({ difficultyId: 'legendary' })], period).done).toBe(false);
    expect(evaluateSeasonMission(get('d_play_legend_2'), [row({ difficultyId: 'legendary' }), row({ difficultyId: 'immortal' })], period).done).toBe(true);
    const qf = (finishStage: SeasonMissionRow['finishStage']) => row({ difficultyId: 'legendary', champion: false, finishStage });
    expect(evaluateSeasonMission(get('d_reach_qf_legend_2'), [qf('roundOf16'), qf('roundOf16')], period).done).toBe(false);
    expect(evaluateSeasonMission(get('d_reach_qf_legend_2'), [qf('quarterfinalist'), qf('quarterfinalist')], period).done).toBe(true);
    expect(evaluateSeasonMission(get('d_reach_qf_legend_2'), [qf('quarterfinalist'), qf(null)], period).done).toBe(false);
    const runnerUp = row({ champion: false, finishStage: 'runnerUp' });
    expect(evaluateSeasonMission(get('d_reach_final_2'), [runnerUp, row({ champion: false, finishStage: 'semifinalist' })], period).done).toBe(false);
    expect(evaluateSeasonMission(get('d_reach_final_2'), [runnerUp, row()], period).done).toBe(true);
    expect(evaluateSeasonMission(get('d_points_150'), [row({ points: 80 }), row({ points: 70 })], period)).toEqual({ progress: 150, target: 150, done: true });
    expect(evaluateSeasonMission(get('d_play_4'), [row(), row(), row(), row(), row()], period).progress).toBe(4);
    expect(evaluateSeasonMission(get('d_champion_2'), [row({ difficultyId: 'bronze' }), row({ difficultyId: 'silver' })], period).done).toBe(false);
    // Unranked difficulties never count.
    expect(evaluateSeasonMission(get('d_play_3'), [row({ difficultyId: 'custom' }), row({ difficultyId: 'custom' }), row({ difficultyId: 'custom' })], period).done).toBe(false);
  });

  it('keeps a pool of at least 25 daily and 25 weekly missions, each with a unique id', () => {
    expect(DAILY_SEASON_MISSIONS.length).toBeGreaterThanOrEqual(25);
    expect(DAILY_SEASON_MISSIONS.every(mission => mission.rule.mode !== 'online' && !mission.online)).toBe(true);
    expect(WEEKLY_SEASON_MISSIONS.length).toBeGreaterThanOrEqual(25);
    const ids = [...DAILY_SEASON_MISSIONS, ...WEEKLY_SEASON_MISSIONS].map(mission => mission.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const group of ['play', 'far', 'challenge'] as const) {
      expect(DAILY_SEASON_MISSIONS.filter(mission => mission.group === group).length).toBeGreaterThanOrEqual(8);
    }
  });

  it('no daily or weekly mission is done by a single competition', () => {
    const period = dailyMissionPeriod(1, START + 1);
    const champion = [row({ mode: 'online', difficultyId: 'immortal' })];
    for (const mission of [...DAILY_SEASON_MISSIONS, ...WEEKLY_SEASON_MISSIONS]) {
      expect(evaluateSeasonMission(mission, champion, mission.kind === 'daily' ? period : weeklyMissionPeriod(1, START)).done, mission.id).toBe(false);
    }
  });

  it('counts distinct difficulties and days in a week, and asks for a real week of play', () => {
    const week = weeklyMissionPeriod(1, START);
    const diff = SEASON_MISSION_BY_ID.get('w_difficulties_4')!;
    const days = SEASON_MISSION_BY_ID.get('w_days_6')!;
    const rows = ['bronze', 'silver', 'gold', 'legendary'].map((difficultyId, i) => row({ difficultyId, completedAt: START + i * 86_400_000 + 1000 }));
    expect(evaluateSeasonMission(diff, rows, week).done).toBe(true);
    expect(evaluateSeasonMission(days, rows, week)).toMatchObject({ progress: 4, done: false });
    // No weekly goal is reachable with one average day of play (3 competitions).
    const oneDay = Array.from({ length: 3 }, () => row({ mode: 'online', difficultyId: 'immortal' }));
    for (const mission of WEEKLY_SEASON_MISSIONS) expect(evaluateSeasonMission(mission, oneDay, week).done, mission.id).toBe(false);
  });

  it('derives XP from every past day and week, so an unopened screen loses nothing', () => {
    // Plenty of play on each of three days, so the draw (which can change with the pool) always pays something.
    const rows = [0, 1, 2].flatMap(day => Array.from({ length: 10 }, (_, i) => row({ mode: 'online', difficultyId: 'immortal', completedAt: START + day * 86_400_000 + (i + 1) * 1000 })));
    const now = START + 3 * 86_400_000;
    const xp = seasonMissionXp(1, rows, now);
    expect(xp).toBeGreaterThan(0);
    expect(xp % DAILY_MISSION_XP).toBe(0);
    expect(seasonMissionXp(1, rows, now + 86_400_000)).toBeGreaterThanOrEqual(xp);
    expect(seasonMissionXp(1, [], now)).toBe(0);
    expect(seasonMissionXp(0, rows, now)).toBe(0);
    expect(seasonMissionXp(1, rows, seasonBounds(1).end + 5 * 86_400_000)).toBe(seasonMissionXp(1, rows, seasonBounds(1).end - 1));
    expect(WEEKLY_MISSION_XP).toBe(150);
  });

  it('shows the board of the last day of a finished season', () => {
    const board = seasonMissionBoard(1, [], seasonBounds(1).end + 99);
    expect(board.daily.period.key).toBe('2026-12-31');
    expect(board.weekly.missions).toHaveLength(3);
  });
});
