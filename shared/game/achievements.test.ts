import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  addCareerCompetition,
  achievementGoalText,
  createCareerAccumulator,
  evaluateCareerAccumulator,
  evaluateAchievements,
  isCareerAccumulator,
  sanitizeShowcase,
  SHOWCASE_MAX_ITEMS,
  summarizeCareer,
  summarizeCareerAccumulator,
  type CareerCompetition,
} from './achievements';

const DAY = 24 * 60 * 60 * 1000;
let clock = Date.UTC(2026, 9, 1, 15);
const campaign = (over: Partial<CareerCompetition> = {}): CareerCompetition => ({
  difficultyId: 'gold',
  mode: 'solo',
  finishStage: 'leaguePhase',
  champion: false,
  wins: 4,
  draws: 2,
  losses: 3,
  games: 9,
  goals: 15,
  goalsAgainst: 12,
  humanPlayers: null,
  coachId: 'guardiola',
  crestId: 'real-madrid',
  completedAt: (clock += 60_000),
  rankingPoints: 2,
  topPlayerGoals: 6,
  topPlayerAssists: 4,
  topKeeperSaves: 18,
  topPlayerOverall: 92,
  ...over,
});
const title = (over: Partial<CareerCompetition> = {}) => campaign({ finishStage: 'champion', champion: true, wins: 12, draws: 2, losses: 1, games: 15, goals: 35, ...over });
const metricsOf = (career: CareerCompetition[]) => summarizeCareer(career).metrics;
const levelOf = (competitions: CareerCompetition[], id: string) => evaluateAchievements(competitions).find(entry => entry.id === id)!;

describe('achievement definitions', () => {
  it('has 80 unique achievements with strictly increasing thresholds', () => {
    expect(ACHIEVEMENTS).toHaveLength(80);
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(new Set(ACHIEVEMENTS.map(a => a.name)).size).toBe(ACHIEVEMENTS.length);
    for (const achievement of ACHIEVEMENTS) {
      const [a, b, c, d, e] = achievement.thresholds;
      expect(a).toBeGreaterThan(0);
      expect(a < b && b < c && c < d && d < e).toBe(true);
    }
    expect(ACHIEVEMENT_BY_ID.get('hours_on_the_pitch')?.thresholds).toEqual([10, 30, 60, 100, 150]);
    expect(ACHIEVEMENT_BY_ID.get('fearless')?.thresholds).toEqual([20, 50, 100, 200, 350]);
    expect(ACHIEVEMENT_BY_ID.get('win_streak')?.thresholds).toEqual([4, 6, 8, 10, 15]);
    expect(ACHIEVEMENT_BY_ID.get('unbeaten_streak')?.thresholds).toEqual([6, 9, 12, 15, 16]);
    expect(ACHIEVEMENT_BY_ID.get('veteran')?.thresholds).toEqual([10, 30, 75, 150, 300]);
    expect(ACHIEVEMENT_BY_ID.get('marathoner')?.thresholds).toEqual([100, 300, 750, 1500, 3000]);
    expect(ACHIEVEMENT_BY_ID.get('born_winner')?.thresholds).toEqual([50, 150, 400, 1000, 2000]);
    expect(ACHIEVEMENT_BY_ID.get('goal_machine')?.thresholds).toEqual([250, 750, 2000, 5000, 10000]);
    expect(ACHIEVEMENT_BY_ID.get('point_scorer')?.thresholds).toEqual([500, 1500, 3000, 6000, 10000]);
    expect(ACHIEVEMENT_BY_ID.get('regular')?.thresholds).toEqual([5, 15, 30, 60, 120]);
    for (const id of ['big_win', 'three_scorers', 'five_goal_matches']) {
      expect(ACHIEVEMENT_BY_ID.get(id)?.thresholds).toEqual([5, 15, 30, 60, 100]);
      expect(ACHIEVEMENT_BY_ID.get(id)?.byDifficulty).toBe(true);
    }
    for (const id of [
      'shootout_king', 'hat_trick', 'safe_vault', 'win_streak', 'unbeaten_streak', 'comeback_wins',
      'assist_hattricks', 'late_winners', 'set_piece_goals', 'long_range_goals', 'header_goals',
      'counterattack_goals', 'in_match_penalties', 'three_goal_comebacks', 'golden_waiter', 'mission_runner', 'seer',
      'born_winner', 'goal_machine', 'contender',
    ]) {
      expect(ACHIEVEMENT_BY_ID.get(id)?.byDifficulty).toBe(true);
    }
    for (const id of ['fair_play_titles', 'no_reinforcement_titles', 'league_podiums', 'clean_sheet_competitions', 'playoff_titles', 'economical_titles']) {
      expect(ACHIEVEMENT_BY_ID.get(id)?.byDifficulty).toBe(true);
    }
  });
});

describe('levels by difficulty', () => {
  it('each level of a by-difficulty achievement only counts its difficulty or above', () => {
    const goals = (difficultyId: string) => campaign({ difficultyId, goals: 57 });
    // 57 goals on Bronze: Bronze and Prata count, but Ouro starts at 60.
    expect(levelOf([goals('bronze')], 'firepower')).toMatchObject({ level: 1, progress: 0 });
    // On Ouro it reaches Prata; progress towards Ouro counts Ouro+ only.
    expect(levelOf([goals('bronze'), goals('gold')], 'firepower')).toMatchObject({ level: 2, progress: 57 });
    expect(levelOf([goals('immortal')], 'firepower')).toMatchObject({ level: 2, progress: 57 });
    // Veterano measures career volume, so it ignores the difficulty.
    expect(levelOf(Array.from({ length: 5 }, () => campaign({ difficultyId: 'bronze' })), 'veteran').level).toBe(0);
  });

  it('names the difficulty in the goal from Prata up', () => {
    const firepower = ACHIEVEMENT_BY_ID.get('firepower')!;
    expect(achievementGoalText(firepower, 0)).toBe('Marque 25 gols numa única competição');
    expect(achievementGoalText(firepower, 2)).toBe('Marque 60 gols numa única competição no Ouro ou acima');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('ladder')!, 2)).not.toMatch(/ou acima/);
  });

  it('requires the medal difficulty for higher career-performance levels', () => {
    const bronze = campaign({ difficultyId: 'bronze', wins: 100 });
    const immortal = campaign({ difficultyId: 'immortal', wins: 100 });
    expect(levelOf([bronze], 'born_winner')).toMatchObject({ level: 1, progress: 0 });
    expect(levelOf([immortal], 'born_winner')).toMatchObject({ level: 1, progress: 100 });
  });

  it('only counts completed competitions toward exploration and career completion totals', () => {
    const abandoned = campaign({ difficultyId: 'immortal', partial: true, mode: 'online' });
    const completed = campaign({ difficultyId: 'silver', partial: false, mode: 'online' });
    expect(metricsOf([abandoned])).toMatchObject({
      competitions: 0, immortalCompetitions: 0, hardCompetitions: 0, onlineCompetitions: 0,
      difficultiesPlayed: 0, activeDays: 0, loyalCoach: 0, loyalCrest: 0,
    });
    expect(levelOf([abandoned], 'explorer').level).toBe(0);
    expect(metricsOf([abandoned, completed])).toMatchObject({
      competitions: 1, onlineCompetitions: 1, difficultiesPlayed: 1, activeDays: 1,
      loyalCoach: 1, loyalCrest: 1,
    });
    expect(levelOf([abandoned, completed], 'explorer')).toMatchObject({ level: 1, progress: 1 });
  });
});

describe('goal texts', () => {
  it('use the singular for a single time and the plural otherwise', () => {
    const immortal = ACHIEVEMENT_BY_ID.get('immortal_legend')!;
    expect(achievementGoalText(immortal, 0)).toBe('Seja campeão no Imortal');
    expect(achievementGoalText(immortal, 1)).toBe('Seja campeão 3 vezes no Imortal');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('iron_wall')!, 0)).toBe('Seja campeão 2 vezes sofrendo no máximo 10 gols');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('goal_machine')!, 2)).toBe('Marque 2.000 gols na carreira no Ouro ou acima');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('hours_on_the_pitch')!, 4)).toBe('Jogue 150 horas ativas');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('winning_coach')!, 0)).toBe('Seja campeão com 2 treinadores diferentes');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('crest_collector')!, 0)).toBe('Seja campeão com 2 escudos diferentes');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('in_match_penalties')!, 0)).toBe('Converta 3 pênaltis durante as partidas');
    expect(achievementGoalText(ACHIEVEMENT_BY_ID.get('clean_sheet_competitions')!, 0)).toBe('Conclua 2 competições sem sofrer gols');
    for (const achievement of ACHIEVEMENTS) {
      for (const tier of [0, 1, 2, 3, 4]) expect(achievementGoalText(achievement, tier)).not.toMatch(/(^|\s)1 vezes/);
    }
  });
});

describe('career evaluation', () => {
  it('keeps the incremental accumulator identical to the full evaluator across ordered history prefixes', () => {
    clock = Date.UTC(2026, 9, 1, 15);
    const difficulties = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unranked'];
    const stages: CareerCompetition['finishStage'][] = ['champion', 'runnerUp', 'semifinalist', 'quarterfinalist', 'playoff', 'leaguePhase', null];
    const career = Array.from({ length: 84 }, (_, index) => campaign({
      difficultyId: difficulties[index % difficulties.length],
      mode: index % 4 === 0 ? 'online' : 'solo',
      finishStage: stages[index % stages.length],
      champion: index % 11 === 0,
      wins: index % 17,
      losses: index % 5,
      goals: index % 79,
      goalsAgainst: index % 41,
      humanPlayers: index % 3 === 0 ? 4 : null,
      coachId: index % 5 === 0 ? null : `coach-${index % 7}`,
      crestId: index % 6 === 0 ? null : `crest-${index % 9}`,
      completedAt: Date.UTC(2026, 9, 1 + (index % 19), 2 + (index % 20)),
      rankingPoints: index % 23,
      partial: index % 8 === 0,
      career: index % 3 === 0 ? null : {
        version: 1, knockoutLosses: index % 4, knockoutMatches: index % 9, shootoutWins: index % 2,
        finalWinMargin: index % 5, finalCleanSheetWin: index % 7 === 0, hatTricks: index % 6, bigWins: index % 4,
        cleanSheets: index % 12, assists: index % 29, leagueMatches: 8, leagueLosses: index % 3,
        leaguePosition: index % 25, ownTopScorer: index % 2 === 0, finalChemistry: index % 120,
        finalPlainXI: index % 2 === 0, finalMaxSameNation: index % 12,
      },
    }));
    const accumulator = createCareerAccumulator();
    for (let end = 0; end <= career.length; end += 1) {
      if (end > 0) addCareerCompetition(accumulator, career[end - 1]);
      const prefix = career.slice(0, end);
      const expected = summarizeCareer(prefix);
      const actual = summarizeCareerAccumulator(accumulator);
      expect(actual).toEqual({
        ...expected,
        byFloor: [0, 1, 2, 3, 4].map(floor => floor === 0
          ? expected.metrics
          : summarizeCareer(prefix.filter(item => ['bronze', 'silver', 'gold', 'legendary', 'immortal'].indexOf(item.difficultyId) >= floor)).metrics),
      });
      expect(evaluateCareerAccumulator(accumulator, end * 3600)).toEqual(evaluateAchievements(prefix, end * 3600));
    }
    expect(isCareerAccumulator(JSON.parse(JSON.stringify(accumulator)))).toBe(true);
    expect(isCareerAccumulator({ ...accumulator, version: 99 })).toBe(false);
  });

  it('counts titles, streaks and per-difficulty titles from the history order', () => {
    const career = [title(), title({ difficultyId: 'immortal' }), campaign(), title({ difficultyId: 'bronze' }), title(), title()];
    expect(metricsOf(career)).toMatchObject({ titles: 5, bestTitleStreak: 3, titleDifficulties: 3, immortalTitles: 1, competitions: 6, goldOrAboveTitles: 4 });
    // Prata needs titles on Prata or above: the Bronze title does not count there.
    expect(levelOf(career, 'trophy_collector')).toMatchObject({ level: 1, progress: 4 });
    expect(levelOf(career, 'dynasty')).toMatchObject({ level: 1, progress: 2 });
    expect(levelOf(career, 'ladder')).toMatchObject({ level: 3, progress: 3 });
  });

  it('only campaign facts count: unbeaten, perfect and tight titles, best single campaign', () => {
    const career = [
      title({ losses: 0, draws: 0, goalsAgainst: 8 }),
      title({ losses: 0, draws: 1, goalsAgainst: 20 }),
      title({ losses: 2, goalsAgainst: 5 }),
      campaign({ losses: 0, goals: 52, goalsAgainst: 10, wins: 13 }), // not champion: no Invicto
    ];
    const metrics = metricsOf(career);
    expect(metrics).toMatchObject({ unbeatenTitles: 2, perfectTitles: 1, tightTitles: 2, bestCompetitionGoals: 52, bestCompetitionWins: 13, bestGoalDifference: 42 });
    expect(levelOf(career, 'firepower').level).toBe(2);
    expect(levelOf(career, 'goal_difference').level).toBe(3);
  });

  it('finals, runner-ups and the qualified streak', () => {
    const career = [title(), campaign({ finishStage: 'runnerUp' }), campaign({ finishStage: 'playoff' }), campaign(), campaign({ finishStage: 'quarterfinalist' })];
    expect(metricsOf(career)).toMatchObject({ finals: 2, runnerUps: 1, qualified: 4, bestQualifiedStreak: 3, semifinalOrBetter: 2 });
  });

  it('best players of a campaign come from its records', () => {
    const career = [campaign({ topPlayerGoals: 21, topPlayerAssists: 9 }), campaign({ topKeeperSaves: 44, topPlayerOverall: 131 })];
    expect(metricsOf(career)).toMatchObject({ bestPlayerGoals: 21, bestPlayerAssists: 9, bestKeeperSaves: 44, bestPlayerOverall: 131 });
    expect(levelOf(career, 'top_scorer').level).toBe(3);
    expect(levelOf(career, 'galactic_squad').level).toBe(2);
  });

  it('loyalty follows the most used coach and crest, and reports which one', () => {
    const career = [
      ...Array.from({ length: 6 }, () => campaign({ coachId: 'ancelotti', crestId: 'milan' })),
      ...Array.from({ length: 4 }, () => campaign({ coachId: 'guardiola', crestId: 'milan' })),
    ];
    const partnership = levelOf(career, 'lasting_partnership');
    expect(partnership).toMatchObject({ level: 0, progress: 6, detail: 'ancelotti' });
    expect(levelOf(career, 'loyal_crest')).toMatchObject({ level: 1, progress: 10, detail: 'milan' });
    expect(levelOf(career, 'veteran').detail).toBeNull();
  });

  it('distinct coaches and crests with titles, difficulties played and active days', () => {
    clock = Date.UTC(2026, 9, 1, 15);
    const career = [
      title({ coachId: 'a', crestId: 'x', difficultyId: 'bronze' }),
      title({ coachId: 'b', crestId: 'x', completedAt: clock + DAY }),
      campaign({ difficultyId: 'immortal', completedAt: clock + 2 * DAY }),
      // 01:00 UTC is still the previous day in Brasília.
      campaign({ completedAt: Date.UTC(2026, 9, 4, 1) }),
    ];
    expect(metricsOf(career)).toMatchObject({ titleCoaches: 2, titleCrests: 1, difficultiesPlayed: 3, activeDays: 3 });
  });

  it('career totals: matches, ranking points and hard difficulties', () => {
    const career = [
      campaign({ games: 0, wins: 5, draws: 1, losses: 2, rankingPoints: 40, difficultyId: 'legendary' }),
      campaign({ games: 12, rankingPoints: 100, difficultyId: 'immortal', finishStage: 'semifinalist' }),
    ];
    expect(metricsOf(career)).toMatchObject({ matchesPlayed: 20, rankingPoints: 140, hardCompetitions: 2, immortalCompetitions: 1, immortalSemifinals: 1 });
  });

  it('online titles, crowded rooms and online feats', () => {
    const career = [
      title({ mode: 'online', humanPlayers: 4, losses: 0 }),
      title({ mode: 'online', humanPlayers: 2 }),
      title({ mode: 'online', humanPlayers: null }),
      campaign({ mode: 'online', finishStage: 'semifinalist' }),
    ];
    expect(metricsOf(career)).toMatchObject({ onlineTitles: 3, crowdedOnlineTitles: 1, onlineCompetitions: 4, onlineSemifinals: 4, onlineUnbeatenTitles: 1 });
  });

  it('an empty career has every achievement locked', () => {
    expect(evaluateAchievements([]).every(entry => entry.level === 0)).toBe(true);
  });
});

describe('showcase and rarity', () => {
  it('accepts known items only, without duplicates, up to the limit', () => {
    expect(sanitizeShowcase([{ type: 'achievement', id: 'veteran' }, { type: 'record', difficultyId: 'gold', category: 'goals' }]))
      .toEqual([{ type: 'achievement', id: 'veteran' }, { type: 'record', difficultyId: 'gold', category: 'goals' }]);
    expect(sanitizeShowcase([{ type: 'achievement', id: 'nope' }])).toBeNull();
    expect(sanitizeShowcase([{ type: 'record', difficultyId: 'easy', category: 'goals' }])).toBeNull();
    expect(sanitizeShowcase([{ type: 'achievement', id: 'veteran' }, { type: 'achievement', id: 'veteran' }])).toBeNull();
    expect(sanitizeShowcase(Array.from({ length: SHOWCASE_MAX_ITEMS + 1 }, () => ({ type: 'achievement', id: 'veteran' })))).toBeNull();
  });
});
