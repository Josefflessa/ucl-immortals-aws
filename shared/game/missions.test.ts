import { describe, expect, it } from 'vitest';
import type { MatchResult, PlayerCard, Team } from './gameEngine';
import { FORMATIONS } from './gameData';
import { createStandardRules } from './ruleset/types';
import {
  acceptMission,
  createMissionMatchContext,
  createMissionState,
  dismissMissionResolution,
  extendActiveMissionDeadlines,
  canRerollMissionBoard,
  MISSION_CATALOG,
  MISSION_MAP,
  missionDeadline,
  missionReward,
  missionRemovalCost,
  normalizeMissionState,
  removeMission,
  rotateMissionBoard,
  rerollMissionBoard,
  updateMissionsAfterMatch,
} from './missions';

function player(id: string, extra: Partial<PlayerCard> = {}): PlayerCard {
  return {
    id,
    shortName: id,
    fullName: id,
    position: 'ST',
    secondaryPositions: [],
    nation: 'Brasil',
    club: 'Clube',
    season: '2025/26',
    overall: 85,
    pace: 80,
    shooting: 80,
    passing: 80,
    dribbling: 80,
    defending: 40,
    physical: 70,
    composure: 70,
    vision: 70,
    chemistryScore: 2,
    isOOP: false,
    ...extra,
  } as PlayerCard;
}

function team(id: string, players: PlayerCard[], extra: Partial<Team> = {}): Team {
  return {
    id,
    name: id,
    coachId: 'guardiola',
    formationId: '4-3-3',
    playStyle: 'balanced',
    players,
    totalChemistry: 70,
    isBot: id !== 'home',
    ...extra,
  };
}

function result(overrides: Partial<MatchResult> = {}): MatchResult {
  return {
    homeTeamId: 'home',
    awayTeamId: 'away',
    homeGoals: 1,
    awayGoals: 0,
    winner: 'home',
    durationMinutes: 90,
    events: [{ minute: 12, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' }],
    stats: {
      homePos: 55,
      awayPos: 45,
      homeShots: 10,
      awayShots: 5,
      homeShotsOnTarget: 6,
      awayShotsOnTarget: 1,
      homeFouls: 0,
      awayFouls: 0,
      homeSaves: 1,
      awaySaves: 5,
      homeCorners: 10,
      awayCorners: 2,
    },
    playerStats: {
      'home::h1': { playerId: 'h1', playerName: 'h1', teamId: 'home', rating: 8, goals: 1, assists: 0, shots: 3, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
    },
    ...overrides,
  };
}

describe('mission board', () => {
  it('filters custom offers on creation, rotation, refresh and save restoration', () => {
    const rules = createStandardRules();
    rules.traits.allowed = ['goleador'];
    rules.build.formations = ['4-3-3'];
    rules.build.tactics = ['balanced'];
    rules.build.benchLimit = 0;
    rules.build.coachPrime = false;
    rules.match.cards = 'off';
    rules.match.injuries = 'off';
    rules.pool.rarities = ['gold'];
    rules.pool.nations = ['Brasil'];
    const impossible = ['noe_win', 'garcom_goleador_win', 'twelfth_man_win', 'deep_bench', 'five_defenders', 'counter_tactic', 'tactic_chameleon', 'prime_coach', 'opponent_red_win', 'gamesmanship', 'overcome_injury', 'bronze_core_win', 'all_regular_rarities_win', 'seven_nations'];
    const common = ['first_win', 'convincing_win', 'clean_sheet_win', 'win_by_one'];
    for (const id of impossible) {
      const saved = { ...createMissionState('save'), boardIds: [id, ...common], active: [{ missionId: id, progress: 1, matchesRemaining: 2, acceptedCycleKey: 'L1' }] };
      const restored = normalizeMissionState(saved, 'save', 'L1', rules);
      expect(restored.boardIds, id).not.toContain(id);
      expect(restored.active[0]).toEqual(saved.active[0]);
    }
    for (let i = 0; i < 100; i++) {
      const initial = createMissionState(`custom-${i}`, 'L1', rules);
      const rotated = rotateMissionBoard(initial, 'seed', 'L2', rules);
      const rerolled = rerollMissionBoard(rotated, 'seed', 2, rules)!;
      for (const board of [initial, rotated, rerolled]) {
        expect(board.boardIds).toHaveLength(5);
        expect(board.boardIds.filter(id => impossible.includes(id))).toEqual([]);
      }
    }
    const compatible = { ...createMissionState('save'), boardIds: ['goleador_hat_trick', ...common] };
    expect(normalizeMissionState(compatible, 'save', 'L1', rules).boardIds).toEqual(compatible.boardIds);
    expect(normalizeMissionState({ ...compatible, boardIds: ['noe_win', ...common] }, 'save').boardIds[0]).toBe('noe_win');
  });

  it('contains the expanded catalog, rarity missions and no duplicate ids', () => {
    expect(MISSION_CATALOG).toHaveLength(264);
    expect(new Set(MISSION_CATALOG.map(definition => definition.id)).size).toBe(264);
    expect(MISSION_MAP.dominance_complete).toBeDefined();
    expect(MISSION_MAP.five_wins).toBeDefined();
    expect(MISSION_MAP.prodigy_goals_win).toBeDefined();
    expect(MISSION_MAP.chemistry_superior).toBeUndefined();
    expect(MISSION_MAP.efficiency_lethal).toBeUndefined();
    expect(MISSION_MAP.wall).toBeUndefined();
    expect(MISSION_MAP.absolute_pressure).toBeUndefined();
    expect(MISSION_MAP.no_conceded_corners).toBeUndefined();
    expect(MISSION_MAP.total_block).toBeUndefined();
    expect(MISSION_MAP.martir_win).toBeDefined();
    expect(MISSION_MAP.double_in_form_win).toBeDefined();
    expect(MISSION_MAP.nomade_decisive_win).toBeDefined();
    expect(MISSION_MAP.two_goal_margin_win).toBeDefined();
    expect(MISSION_MAP.three_goal_margin_win).toBeDefined();
    expect(MISSION_MAP.second_half_clean_win).toBeDefined();
    expect(MISSION_MAP.level_at_half_win).toBeDefined();
    expect(MISSION_MAP.late_comeback_win).toBeDefined();
    expect(MISSION_MAP.first_last_goal_win).toBeDefined();
    expect(MISSION_MAP.two_assists_same_player_win).toBeDefined();
    expect(MISSION_MAP.two_assistors_win).toBeDefined();
    expect(MISSION_MAP.two_defenders_score_win).toBeDefined();
    expect(MISSION_MAP.two_midfielders_score_win).toBeDefined();
    expect(MISSION_MAP.all_sectors_score_win).toBeDefined();
    expect(MISSION_MAP.three_same_half_goals_win).toBeDefined();
    expect(MISSION_MAP.two_each_half_win).toBeDefined();
    expect(MISSION_MAP.equalizer_retake_lead_win).toBeDefined();
    expect(MISSION_MAP.fifteen_shots_win).toBeDefined();
    expect(MISSION_MAP.five_corners_win).toBeDefined();
    expect(MISSION_MAP.no_opponent_target_shots_win).toBeDefined();
    expect(MISSION_MAP.more_target_shots_win).toBeDefined();
    expect(MISSION_MAP.more_corners_win).toBeDefined();
    expect(MISSION_MAP.balanced_tactic_win).toBeDefined();
    expect(MISSION_MAP.pressing_433_win).toBeDefined();
    expect(MISSION_MAP.possession_532_win).toBeDefined();
    expect(MISSION_MAP.coach_identity_chemistry_win).toBeDefined();
    expect(MISSION_MAP.mid_chemistry_win).toBeDefined();
    expect(MISSION_MAP.goleador_two_goals_win).toBeDefined();
    expect(MISSION_MAP.garcom_assist_win).toBeDefined();
    expect(MISSION_MAP.in_form_goal_win).toBeDefined();
    expect(MISSION_MAP.all_regular_rarities_win).toBeDefined();
    expect(MISSION_MAP.all_rarities_win).toBeDefined();
    expect(MISSION_MAP.one_unique_win).toBeDefined();
  });

  it('evaluates rarity missions with and without Unique cards', () => {
    const rarities = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'] as const;
    const home = team('home', [
      ...rarities.map((rarity, index) => player(`rarity-${index}`, { rarity })),
      ...Array.from({ length: 5 }, (_, index) => player(`extra-${index}`, { rarity: 'bronze' })),
    ]);
    const away = team('away', [player('a1')]);
    const context = createMissionMatchContext(home, away, result({
      playerStats: {},
      stats: { ...result().stats, homeFouls: 2, awayFouls: 5 },
    }))!;
    const stateFor = (missionId: string) => ({
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: [missionId],
      active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    });
    const completes = (missionId: string) => updateMissionsAfterMatch(stateFor(missionId), context, `L1:${missionId}`).completed;

    expect(completes('all_regular_rarities_win')).toEqual(['all_regular_rarities_win']);
    expect(completes('all_rarities_win')).toEqual(['all_rarities_win']);
    expect(completes('one_unique_win')).toEqual(['one_unique_win']);
    expect(completes('disciplined_marking_win')).toEqual(['disciplined_marking_win']);

    const regularOnly = team('home', [
      ...rarities.slice(0, 5).map((rarity, index) => player(`regular-${index}`, { rarity })),
      ...Array.from({ length: 6 }, (_, index) => player(`regular-extra-${index}`, { rarity: 'bronze' })),
    ]);
    const regularContext = createMissionMatchContext(regularOnly, away, result({ playerStats: {} }))!;
    const regularState = stateFor('all_rarities_win');
    expect(updateMissionsAfterMatch(regularState, regularContext, 'L1:regular-only').completed).toEqual([]);
  });

  it('creates a deterministic five-offer board and accepts at most two missions', () => {
    const first = createMissionState('seed', 'L1');
    const second = createMissionState('seed', 'L1');
    expect(first.boardIds).toHaveLength(5);
    expect(first.boardIds).toEqual(second.boardIds);
    expect(new Set(first.boardIds).size).toBe(5);
    expect(first.boardIds.every(id => MISSION_MAP[id])).toBe(true);

    const seenAcrossRounds = new Set<string>();
    for (let index = 0; index < 500; index++) {
      createMissionState(`seed-${index}`, 'L1').boardIds.forEach(id => seenAcrossRounds.add(id));
    }
    expect(seenAcrossRounds.has('three_wins')).toBe(true);
    expect(seenAcrossRounds.has('hat_trick')).toBe(true);
    expect(seenAcrossRounds.has('counter_tactic')).toBe(true);
    expect(seenAcrossRounds.size).toBeGreaterThan(150);

    const one = acceptMission(first, first.boardIds[0]);
    expect(one?.active).toHaveLength(1);
    const two = acceptMission(one!, first.boardIds[1]);
    expect(two?.active).toHaveLength(2);
    expect(acceptMission(two!, first.boardIds[2])).toBeNull();
  });

  it('keeps five visible offers when active missions survive rotation or reroll', () => {
    const state = createMissionState('active-board', 'L1');
    const activeMissionId = state.boardIds[0];
    const active = {
      ...state,
      active: [{ missionId: activeMissionId, progress: 0, matchesRemaining: 2, acceptedCycleKey: 'L1' }],
    };

    const rotated = rotateMissionBoard(active, 'active-board', 'L2');
    expect(rotated.boardIds).toHaveLength(5);
    expect(new Set(rotated.boardIds).size).toBe(5);
    expect(rotated.boardIds).not.toContain(activeMissionId);

    const repaired = normalizeMissionState({ ...active, boardIds: [] }, 'active-board', 'L2');
    expect(repaired.boardIds).toHaveLength(5);
    expect(repaired.boardIds).not.toContain(activeMissionId);

    const rerolled = rerollMissionBoard(active, 'active-board', 2)!;
    expect(rerolled.boardIds).toHaveLength(5);
    expect(new Set(rerolled.boardIds).size).toBe(5);
    expect(rerolled.boardIds).not.toContain(activeMissionId);
    expect(rerolled.boardIds.some(id => state.boardIds.includes(id))).toBe(false);
  });

  it('uses the final score and penalty winner to evaluate extra-time missions', () => {
    const home = team('home', [player('h1')]);
    const away = team('away', [player('a1')]);
    const base = { version: 1 as const, cycleKey: 'L1', boardIds: ['clean_sheet_win'], active: [{ missionId: 'clean_sheet_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    const context = createMissionMatchContext(home, away, result());
    expect(context).not.toBeNull();
    const completed = updateMissionsAfterMatch(base, context!, 'L1:home:away');
    expect(completed.reward).toBe(55);
    expect(completed.completed).toEqual(['clean_sheet_win']);
    expect(completed.state.active).toHaveLength(0);
    expect(completed.state.missionResolution).toEqual({ matchKey: 'L1:home:away', completed: ['clean_sheet_win'], expired: [] });
    expect(dismissMissionResolution(completed.state).missionResolution).toBeNull();

    const extraTime = createMissionMatchContext(home, away, result({ durationMinutes: 120 }));
    const extraTimeWin = updateMissionsAfterMatch(base, extraTime!, 'K:extra');
    expect(extraTimeWin.completed).toEqual(['clean_sheet_win']);

    const penaltyResult = result({ homeGoals: 1, awayGoals: 1, winner: null, penaltyWinner: 'home', durationMinutes: 120, events: [] });
    const penaltyHome = team('home', [player('h1')], { totalChemistry: 90 });
    const penaltyAway = team('away', [player('a1')]);
    const penaltyContext = createMissionMatchContext(penaltyHome, penaltyAway, penaltyResult)!;
    const penaltyState = {
      ...base,
      boardIds: ['first_win', 'perfect_chemistry'],
      active: ['first_win', 'perfect_chemistry'].map(missionId => ({ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' })),
    };
    const penaltyWin = updateMissionsAfterMatch(penaltyState, penaltyContext, 'K:pens-home');
    expect(penaltyWin.completed).toEqual(['first_win', 'perfect_chemistry']);

    const penaltyLoss = createMissionMatchContext(penaltyAway, penaltyHome, penaltyResult)!;
    expect(updateMissionsAfterMatch({ ...base, boardIds: ['first_win'], active: [{ ...base.active[0], missionId: 'first_win' }] }, penaltyLoss, 'K:pens-away').completed)
      .toEqual([]);
  });

  it('excludes unavailable reserves from bench missions using kickoff discipline', () => {
    const starters = Array.from({ length: 11 }, (_, index) => player(`h${index + 1}`, { colecionador: index === 0 }));
    const reserves = Array.from({ length: 12 }, (_, index) => player(`r${index + 1}`, { decimoHomem: index === 11 }));
    const home = team('home', [...starters, ...reserves]);
    const away = team('away', [player('a1')]);
    const blocked = createMissionMatchContext(home, away, result({
      kickoffUnavailablePlayerIds: { home: ['r1', 'r2', 'r3', 'r12'] },
    }))!;
    const available = createMissionMatchContext(home, away, result())!;
    const stateFor = (missionId: string) => ({
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: [missionId],
      active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    });
    const completes = (missionId: string, context: ReturnType<typeof createMissionMatchContext>) =>
      updateMissionsAfterMatch(stateFor(missionId), context!, `L1:${missionId}`).completed;

    expect(completes('deep_bench', blocked)).toEqual([]);
    expect(completes('collector_deep_bench_win', blocked)).toEqual([]);
    expect(completes('twelfth_man_play', blocked)).toEqual([]);
    expect(completes('deep_bench', available)).toEqual(['deep_bench']);
    expect(completes('collector_deep_bench_win', available)).toEqual(['collector_deep_bench_win']);
    expect(completes('twelfth_man_play', available)).toEqual(['twelfth_man_play']);
  });

  it('applies all Núcleo de Missões effects through shared mission rules', () => {
    const state = {
      ...createMissionState('missions-effects', 'L1'),
      boardIds: ['first_win', 'clean_sheet_win', 'hat_trick', 'three_wins', 'counter_tactic'],
    };
    expect(missionDeadline('first_win', 1)).toBe(1);
    expect(missionDeadline('first_win', 4)).toBe(2);
    expect(missionReward('clean_sheet_win', 1)).toBe(55);
    expect(missionReward('clean_sheet_win', 5)).toBe(85);
    expect(missionRemovalCost('hat_trick', 1)).toBe(125);
    expect(missionRemovalCost('hat_trick', 3)).toBe(0);
    const accepted = acceptMission(state, 'first_win', 4);
    expect(accepted?.active[0].matchesRemaining).toBe(2);
    expect(extendActiveMissionDeadlines(accepted!, 3, 4).active[0].matchesRemaining).toBe(3);
  });

  it('permite um único reroll do mural por ciclo no nível 2', () => {
    const state = createMissionState('reroll', 'L1');
    expect(canRerollMissionBoard(state, 1)).toBe(false);
    expect(canRerollMissionBoard(state, 2)).toBe(true);
    const rerolled = rerollMissionBoard(state, 'reroll', 2);
    expect(rerolled).not.toBeNull();
    expect(rerolled?.boardIds).toHaveLength(5);
    expect(rerolled?.boardIds).not.toEqual(state.boardIds);
    expect(rerolled?.rerollUsedCycleKey).toBe('L1');
    expect(rerolled && canRerollMissionBoard(rerolled, 2)).toBe(false);
  });

  it('expires an unfinished mission and charges the rarity-based removal cost', () => {
    const state = createMissionState('seed', 'L1');
    const active = { ...state, boardIds: ['hat_trick'], active: [{ missionId: 'hat_trick', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }] };
    expect(missionRemovalCost('hat_trick')).toBe(125);
    expect(removeMission(active, 'hat_trick', 124)).toBeNull();
    const removed = removeMission(active, 'hat_trick', 125);
    expect(removed?.cost).toBe(125);
    expect(removed?.state.active).toHaveLength(0);
  });

  it('recognizes the Lobo chemistry challenge using the chemistry at kickoff', () => {
    const lobo = player('h1', { lobo: true });
    const home = team('home', [lobo], { totalChemistry: 40 });
    const away = team('away', [player('a1')]);
    const state = { version: 1 as const, cycleKey: 'L1', boardIds: ['lobo_win'], active: [{ missionId: 'lobo_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    const context = createMissionMatchContext(home, away, result());
    const updated = updateMissionsAfterMatch(state, context!, 'L1:lobo');
    expect(updated.completed).toEqual(['lobo_win']);
    expect(updated.reward).toBe(270);
  });

  it('uses inclusive chemistry thresholds that match every active chemistry mission', () => {
    const away = team('away', [player('a1')]);
    const qualifies = (missionId: string, chemistry: number) => {
      const home = team('home', [player('h1')], { totalChemistry: chemistry });
      const context = createMissionMatchContext(home, away, result())!;
      const state = {
        version: 1 as const,
        cycleKey: 'L1',
        boardIds: [missionId],
        active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
        history: [],
        processedMatchKeys: [],
        missionResolution: null,
      };
      return updateMissionsAfterMatch(state, context, `L1:${missionId}:${chemistry}`).completed.length > 0;
    };

    for (const [missionId, lower, upper] of [
      ['chemistry_range', 70, 79],
      ['chemistry_85_89', 85, 89],
      ['mid_chemistry_win', 50, 59],
    ] as const) {
      expect(qualifies(missionId, lower)).toBe(true);
      expect(qualifies(missionId, upper)).toBe(true);
      expect(qualifies(missionId, lower - 1)).toBe(false);
      expect(qualifies(missionId, upper + 1)).toBe(false);
    }
    expect(qualifies('low_chemistry', 0)).toBe(true);
    expect(qualifies('low_chemistry', 10)).toBe(true);
    expect(qualifies('low_chemistry', 11)).toBe(false);
    expect(qualifies('perfect_chemistry', 89)).toBe(false);
    expect(qualifies('perfect_chemistry', 90)).toBe(true);
  });

  it('recognizes a Coringa outside its natural positions and does not count it as the other secondary-position starter', () => {
    const homePlayers = [
      player('gk', { position: 'GK' }),
      player('lb', { position: 'LB' }),
      player('cb1', { position: 'CB' }),
      player('cb2', { position: 'CB' }),
      player('rb', { position: 'RB' }),
      player('secondary-1', { position: 'ST', secondaryPositions: ['CM'] }),
      player('cdm', { position: 'CDM' }),
      player('secondary-2', { position: 'ST', secondaryPositions: ['CM'] }),
      player('joker', { position: 'CB', coringa: true }),
      player('st', { position: 'ST' }),
      player('rw', { position: 'RW' }),
    ];
    const home = team('home', homePlayers);
    const away = team('away', [player('a1')]);
    const context = createMissionMatchContext(home, away, result())!;
    const stateFor = (missionId: string) => ({
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: [missionId],
      active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    });

    expect(updateMissionsAfterMatch(stateFor('coringa_win'), context, 'L1:coringa').completed)
      .toEqual(['coringa_win']);
    expect(updateMissionsAfterMatch(stateFor('coringa_adapted_win'), context, 'L1:coringa-adapted').completed)
      .toEqual(['coringa_adapted_win']);

    // Now one other secondary-position starter is enough: without any, it does not count.
    const oneSecondary = [...homePlayers];
    oneSecondary[5] = player('regular-cm-1', { position: 'CM' });
    oneSecondary[7] = player('regular-cm', { position: 'CM' });
    const negativeContext = createMissionMatchContext(team('home', oneSecondary), away, result())!;
    expect(updateMissionsAfterMatch(stateFor('coringa_adapted_win'), negativeContext, 'L1:coringa-adapted-negative').completed)
      .toEqual([]);
  });

  it('detects that a team was still losing after minute 60 before scoring the equalizer', () => {
    const home = team('home', [player('h1'), player('h2')]);
    const away = team('away', [player('a1')]);
    const context = createMissionMatchContext(home, away, result({
      homeGoals: 2,
      awayGoals: 1,
      events: [
        { minute: 30, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
        { minute: 70, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 80, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
      ],
    }))!;
    const state = { version: 1 as const, cycleKey: 'L1', boardIds: ['late_comeback_win'], active: [{ missionId: 'late_comeback_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    expect(updateMissionsAfterMatch(state, context, 'L1:late-comeback-after-cutoff').completed)
      .toEqual(['late_comeback_win']);
  });

  it('keeps the same formation for the new same-value streak mission', () => {
    const home = team('home', [player('h1')], { formationId: '4-4-2', playStyle: 'counter' });
    const away = team('away', [player('a1')]);
    const state = { version: 1 as const, cycleKey: 'L1', boardIds: ['same_formation_streak'], active: [{ missionId: 'same_formation_streak', progress: 0, matchesRemaining: 3, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    const context = createMissionMatchContext(home, away, result());
    const first = updateMissionsAfterMatch(state, context!, 'L1:one');
    const second = updateMissionsAfterMatch(first.state, context!, 'L1:two');
    const third = updateMissionsAfterMatch(second.state, context!, 'L1:three');
    expect(first.state.active[0].progress).toBe(1);
    expect(second.state.active[0].progress).toBe(2);
    expect(third.completed).toEqual(['same_formation_streak']);
  });

  it('evaluates the new position and assist-based match missions', () => {
    const homePlayers = [
      player('h1', { position: 'CB' }),
      player('h2', { position: 'CM' }),
      player('h3', { position: 'ST' }),
    ];
    const home = team('home', homePlayers);
    const away = team('away', [player('a1')]);
    const match = result({
      events: [
        { minute: 12, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 28, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
      ],
      playerStats: {
        'home::h1': { playerId: 'h1', playerName: 'h1', teamId: 'home', rating: 8, goals: 1, assists: 1, shots: 3, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
        'home::h2': { playerId: 'h2', playerName: 'h2', teamId: 'home', rating: 8, goals: 1, assists: 1, shots: 3, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
        'home::h3': { playerId: 'h3', playerName: 'h3', teamId: 'home', rating: 8, goals: 0, assists: 1, shots: 3, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
      },
    });
    const context = createMissionMatchContext(home, away, match)!;
    const defenderState = { version: 1 as const, cycleKey: 'L1', boardIds: ['defender_goal_win'], active: [{ missionId: 'defender_goal_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    const assistState = { ...defenderState, boardIds: ['three_assistors'], active: [{ missionId: 'three_assistors', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }] };
    expect(updateMissionsAfterMatch(defenderState, context, 'L1:defender').completed).toEqual(['defender_goal_win']);
    expect(updateMissionsAfterMatch(assistState, context, 'L1:assist').completed).toEqual(['three_assistors']);
  });

  it.each([
    ['sintonia_win', 'sintonia'], ['sintonia_chemistry_win', 'sintonia'], ['linhagem_win', 'linhagem'],
  ] as const)('reconhece %s apenas com o portador titular', (missionId, trait) => {
    const homePlayers = [player('h1', { [trait]: true })];
    const away = team('away', [player('a1')]);
    const state = { version: 1 as const, cycleKey: 'L1', boardIds: [missionId], active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    const context = createMissionMatchContext(team('home', homePlayers), away, result())!;
    expect(updateMissionsAfterMatch(state, context, `L1:${missionId}`).completed).toEqual([missionId]);
    const without = createMissionMatchContext(team('home', [player('h1')]), away, result())!;
    expect(updateMissionsAfterMatch(state, without, `L1:${missionId}:sem`).completed).toEqual([]);
  });

  it('does not treat a Faz-Tudo mastered role as out of position for missions', () => {
    const roles = FORMATIONS.find(formation => formation.id === '4-3-3')!.positions.map(position => position.role);
    const trainedSlot = roles.findIndex(role => role !== 'GK');
    const trainedRole = roles[trainedSlot];
    const homePlayers = roles.map((role, index) => player(`starter-${index}`, { position: role }));
    homePlayers[trainedSlot] = player('faz-tudo', { position: 'GK', fazTudo: true, masteredPositions: [trainedRole] });
    const home = team('home', homePlayers);
    const away = team('away', [player('a1')]);
    const context = createMissionMatchContext(home, away, result())!;
    const state = {
      version: 1 as const, cycleKey: 'L1', boardIds: ['faz_tudo_win'],
      active: [{ missionId: 'faz_tudo_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
      history: [], processedMatchKeys: [], missionResolution: null,
    };

    expect(updateMissionsAfterMatch(state, context, 'L1:faz-tudo-mastered').completed).toEqual([]);
    homePlayers[trainedSlot] = player('faz-tudo', { position: 'GK', fazTudo: true });
    const unmastered = createMissionMatchContext(team('home', homePlayers), away, result())!;
    expect(updateMissionsAfterMatch(state, unmastered, 'L1:faz-tudo-unmastered').completed).toEqual(['faz_tudo_win']);
  });

  it('evaluates the approved expansion across match events, stats and setup', () => {
    const homePlayers = [
      player('h1', { position: 'CB', goleador: true }),
      player('h2', { position: 'CM', garcom: true }),
      player('h3', { position: 'ST', inForm: true }),
    ];
    const home = team('home', homePlayers, { totalChemistry: 85 });
    const away = team('away', [player('a1')]);
    const match = result({
      homeGoals: 4,
      awayGoals: 2,
      events: [
        { minute: 10, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 40, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
        { minute: 61, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
        { minute: 70, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
        { minute: 80, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h3' },
        { minute: 85, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
      ],
      stats: {
        homePos: 58,
        awayPos: 42,
        homeShots: 15,
        awayShots: 6,
        homeShotsOnTarget: 8,
        awayShotsOnTarget: 2,
        homeFouls: 0,
        awayFouls: 0,
        homeSaves: 1,
        awaySaves: 5,
        homeCorners: 6,
        awayCorners: 4,
      },
      playerStats: {
        'home::h1': { playerId: 'h1', playerName: 'h1', teamId: 'home', rating: 9, goals: 2, assists: 0, shots: 5, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 4 },
        'home::h2': { playerId: 'h2', playerName: 'h2', teamId: 'home', rating: 8, goals: 1, assists: 2, shots: 4, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
        'home::h3': { playerId: 'h3', playerName: 'h3', teamId: 'home', rating: 8, goals: 1, assists: 0, shots: 4, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
      },
    });
    const context = createMissionMatchContext(home, away, match)!;
    const stateFor = (missionId: string) => ({
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: [missionId],
      active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    });
    const completes = (missionId: string) => updateMissionsAfterMatch(stateFor(missionId), context, `L1:${missionId}`).completed;

    expect(completes('level_at_half_win')).toEqual(['level_at_half_win']);
    expect(completes('late_comeback_win')).toEqual(['late_comeback_win']);
    expect(completes('first_last_goal_win')).toEqual(['first_last_goal_win']);
    expect(completes('equalizer_retake_lead_win')).toEqual(['equalizer_retake_lead_win']);
    expect(completes('two_defenders_score_win')).toEqual([]);
    expect(completes('all_sectors_score_win')).toEqual(['all_sectors_score_win']);
    expect(completes('three_same_half_goals_win')).toEqual(['three_same_half_goals_win']);
    expect(completes('fifteen_shots_win')).toEqual(['fifteen_shots_win']);
    expect(completes('five_corners_win')).toEqual(['five_corners_win']);
    expect(completes('more_target_shots_win')).toEqual(['more_target_shots_win']);
    expect(completes('more_corners_win')).toEqual(['more_corners_win']);
    expect(completes('coach_identity_chemistry_win')).toEqual(['coach_identity_chemistry_win']);
    expect(completes('goleador_two_goals_win')).toEqual(['goleador_two_goals_win']);
    expect(completes('garcom_assist_win')).toEqual(['garcom_assist_win']);
    expect(completes('in_form_goal_win')).toEqual(['in_form_goal_win']);
  });

  it('evaluates exact scorelines and confirms that the first lead is never surrendered', () => {
    const home = team('home', [player('h1'), player('h2')]);
    const away = team('away', [player('a1')]);
    const match = result({
      homeGoals: 2,
      awayGoals: 0,
      events: [
        { minute: 12, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 70, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
      ],
      playerStats: {
        'home::h1': { playerId: 'h1', playerName: 'h1', teamId: 'home', rating: 8, goals: 1, assists: 0, shots: 3, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
        'home::h2': { playerId: 'h2', playerName: 'h2', teamId: 'home', rating: 8, goals: 1, assists: 0, shots: 3, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 2 },
      },
    });
    const context = createMissionMatchContext(home, away, match)!;
    const exactState = { version: 1 as const, cycleKey: 'L1', boardIds: ['exactly_two_goals_win'], active: [{ missionId: 'exactly_two_goals_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    const heldState = { ...exactState, boardIds: ['held_lead_win'], active: [{ missionId: 'held_lead_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }] };
    expect(updateMissionsAfterMatch(exactState, context, 'L1:exact').completed).toEqual(['exactly_two_goals_win']);
    expect(updateMissionsAfterMatch(heldState, context, 'L1:held').completed).toEqual(['held_lead_win']);
  });

  it('evaluates the corrected goal, tactic and late-game rules', () => {
    const home = team('home', [player('h1'), player('h2'), player('h3')]);
    const away = team('away', [player('a1')]);
    const stateFor = (missionId: string) => ({
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: [missionId],
      active: [{ missionId, progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    });

    const perfect = createMissionMatchContext(home, away, result({
      homeGoals: 3,
      awayGoals: 0,
      events: [
        { minute: 10, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 40, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
        { minute: 80, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h3' },
      ],
    }))!;
    expect(updateMissionsAfterMatch(stateFor('perfect_victory_win'), perfect, 'L1:perfect').completed)
      .toEqual(['perfect_victory_win']);

    const opponentTactic = createMissionMatchContext(home, away, result({
      events: [{ minute: 30, type: 'tactic', description: 'tática', teamId: 'away', tacticAction: 'counter' }],
    }))!;
    expect(updateMissionsAfterMatch(stateFor('plan_b'), opponentTactic, 'L1:opponent-tactic').completed)
      .toEqual([]);

    const alreadyLeadingLate = createMissionMatchContext(home, away, result({
      homeGoals: 3,
      awayGoals: 0,
      events: [
        { minute: 10, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 20, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
        { minute: 80, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h3' },
      ],
    }))!;
    expect(updateMissionsAfterMatch(stateFor('late_decisive_goal'), alreadyLeadingLate, 'L1:already-leading').completed)
      .toEqual([]);

    const losingAt60AndEqualizingLater = createMissionMatchContext(home, away, result({
      homeGoals: 2,
      awayGoals: 1,
      events: [
        { minute: 60, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
        { minute: 70, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 80, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h2' },
      ],
    }))!;
    expect(updateMissionsAfterMatch(stateFor('late_comeback_win'), losingAt60AndEqualizingLater, 'L1:exact-60').completed)
      .toEqual(['late_comeback_win']);
  });

  it('requires the same player to score twice for the Prodígio mission', () => {
    const home = team('home', [player('h1', { prodigio: true }), player('h2')]);
    const away = team('away', [player('a1')]);
    const match = result({
      homeGoals: 2,
      events: [
        { minute: 12, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
        { minute: 67, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1' },
      ],
      playerStats: {
        'home::h1': { playerId: 'h1', playerName: 'h1', teamId: 'home', rating: 9, goals: 2, assists: 0, shots: 4, tackles: 0, saves: 0, fouls: 0, yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 3 },
      },
    });
    const context = createMissionMatchContext(home, away, match)!;
    const state = { version: 1 as const, cycleKey: 'L1', boardIds: ['prodigy_goals_win'], active: [{ missionId: 'prodigy_goals_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };
    expect(updateMissionsAfterMatch(state, context, 'L1:prodigy').completed).toEqual(['prodigy_goals_win']);
  });

  it('keeps clean-sheet draws valid and simplifies Mártir to a participation mission', () => {
    const home = team('home', [player('h1', { martir: true })]);
    const away = team('away', [player('a1')]);
    const draw = result({ homeGoals: 0, awayGoals: 0, winner: undefined, events: [] });
    const context = createMissionMatchContext(home, away, draw)!;

    const defenseState = {
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: ['three_clean_sheets'],
      active: [{ missionId: 'three_clean_sheets', progress: 0, matchesRemaining: 3, acceptedCycleKey: 'L1' }],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    };
    const defenseUpdate = updateMissionsAfterMatch(defenseState, context, 'L1:draw-clean');
    expect(defenseUpdate.state.active[0].progress).toBe(1);
    expect(defenseUpdate.completed).toEqual([]);

    const martirState = { ...defenseState, boardIds: ['martir_win'], active: [{ missionId: 'martir_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }] };
    const martirUpdate = updateMissionsAfterMatch(martirState, context, 'L1:martir');
    expect(martirUpdate.completed).toEqual(['martir_win']);
    expect(martirUpdate.reward).toBe(85);
  });

  it('uses event minutes for first-goal missions', () => {
    const home = team('home', [player('variant-0')]);
    const away = team('away', [player('a1')]);
    const match = result({
      homeGoals: 1,
      awayGoals: 0,
      events: [
        { minute: 70, type: 'goal', description: 'gol', teamId: 'home', playerId: 'variant-0' },
        { minute: 10, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
      ],
      playerStats: {},
    });
    const context = createMissionMatchContext(home, away, match)!;
    const firstGoalState = { version: 1 as const, cycleKey: 'L1', boardIds: ['first_goal_win'], active: [{ missionId: 'first_goal_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };

    expect(updateMissionsAfterMatch(firstGoalState, context, 'L1:first-goal').completed).toEqual([]);
  });

  it('lets the Nômade mission focus on contribution without requiring a chemistry link', () => {
    const home = team('home', [player('h1', { nomade: true })], { totalChemistry: 0 });
    const away = team('away', [player('a1')]);
    const context = createMissionMatchContext(home, away, result())!;
    const state = { version: 1 as const, cycleKey: 'L1', boardIds: ['nomade_decisive_win'], active: [{ missionId: 'nomade_decisive_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }], history: [], processedMatchKeys: [], missionResolution: null };

    expect(updateMissionsAfterMatch(state, context, 'L1:nomade').completed).toEqual(['nomade_decisive_win']);

    const basicNomadeState = { ...state, boardIds: ['nomade_win'], active: [{ missionId: 'nomade_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' }] };
    expect(updateMissionsAfterMatch(basicNomadeState, context, 'L1:nomade-basic').completed).toEqual(['nomade_win']);
  });

  it('keeps completed and expired missions together in the same post-match resolution', () => {
    const home = team('home', [player('h1')]);
    const away = team('away', [player('a1')]);
    const context = createMissionMatchContext(home, away, result())!;
    const state = {
      version: 1 as const,
      cycleKey: 'L1',
      boardIds: ['clean_sheet_win', 'hat_trick'],
      active: [
        { missionId: 'clean_sheet_win', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' },
        { missionId: 'hat_trick', progress: 0, matchesRemaining: 1, acceptedCycleKey: 'L1' },
      ],
      history: [],
      processedMatchKeys: [],
      missionResolution: null,
    };

    const updated = updateMissionsAfterMatch(state, context, 'L1:mixed-resolution');
    expect(updated.completed).toEqual(['clean_sheet_win']);
    expect(updated.expired).toEqual(['hat_trick']);
    expect(updated.reward).toBe(55);
    expect(updated.state.missionResolution).toEqual({
      matchKey: 'L1:mixed-resolution',
      completed: ['clean_sheet_win'],
      expired: ['hat_trick'],
    });
  });
});


describe('match-reading missions', () => {
  const stateFor = (missionId: string, extra: Partial<{ progress: number; matchesRemaining: number; lastSequenceValue: string }> = {}) => ({
    version: 1 as const,
    cycleKey: 'L1',
    boardIds: [missionId],
    active: [{ missionId, progress: 0, matchesRemaining: MISSION_MAP[missionId].deadline, acceptedCycleKey: 'L1', ...extra }],
    history: [],
    processedMatchKeys: [],
    missionResolution: null,
  });
  const stat = (teamId: string, playerId: string, extra: Record<string, number> = {}) => ({
    playerId, playerName: playerId, teamId, rating: 6.5, goals: 0, assists: 0, shots: 0, tackles: 0, saves: 0, fouls: 0,
    yellowCards: 0, redCards: 0, keyPasses: 0, interceptions: 0, shotsOnTarget: 0, ...extra,
  });
  // Real cards always carry a traits list; the team-strength missions read it.
  const card = (id: string, extra: Partial<PlayerCard> = {}) => player(id, { traits: [], ...extra });
  const home = team('home', [
    card('gk', { position: 'GK', rarity: 'gold' }),
    card('cb', { position: 'CB', rarity: 'bronze', nation: 'Itália', club: 'Milan' }),
    card('cm', { position: 'CM', rarity: 'silver', nation: 'Brasil', club: 'Milan' }),
    card('h1', { position: 'ST', rarity: 'legendary', overall: 95, nation: 'Brasil' }),
  ]);
  const away = team('away', [card('a1', { overall: 99 }), card('a2', { overall: 98 })]);

  it('preserves a negative goal-difference total across save normalization', () => {
    const loss = createMissionMatchContext(home, away, result({ homeGoals: 0, awayGoals: 3, winner: 'away', events: [], playerStats: {} }))!;
    const afterLoss = updateMissionsAfterMatch(stateFor('goal_difference_run'), loss, 'L1:loss');
    const restored = normalizeMissionState(afterLoss.state, 'mission-test', 'L1');
    expect(restored.active[0]).toMatchObject({ progress: -3, matchesRemaining: 2 });

    const winByFour = createMissionMatchContext(home, away, result({ homeGoals: 4, awayGoals: 0, winner: 'home', events: [], playerStats: {} }))!;
    const afterFour = updateMissionsAfterMatch(restored, winByFour, 'L2:four');
    expect(afterFour.state.active[0].progress).toBe(1);

    const winByOne = createMissionMatchContext(home, away, result({ homeGoals: 1, awayGoals: 0, winner: 'home', events: [], playerStats: {} }))!;
    const afterOne = updateMissionsAfterMatch(afterFour.state, winByOne, 'L3:one');
    expect(afterOne.completed).toEqual([]);
    expect(afterOne.expired).toEqual(['goal_difference_run']);

    const malformed = normalizeMissionState({
      ...restored,
      active: [{ ...restored.active[0], progress: Number.POSITIVE_INFINITY }],
    }, 'mission-test', 'L1');
    expect(malformed.active[0].progress).toBe(0);
  });

  it('completes authorship, rating and discipline missions from one match', () => {
    const match = result({
      homeGoals: 3,
      awayGoals: 2,
      events: [
        { minute: 10, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
        { minute: 15, type: 'goal', description: 'gol', teamId: 'home', playerId: 'h1', assisterId: 'cm' },
        { minute: 30, type: 'goal', description: 'gol', teamId: 'away', playerId: 'a1' },
        { minute: 38, type: 'goal', description: 'gol', teamId: 'home', playerId: 'cb', assisterId: 'h1' },
        { minute: 70, type: 'goal', description: 'gol', teamId: 'home', playerId: 'cm', assisterId: 'h1' },
        { minute: 50, type: 'yellow', description: 'amarelo', teamId: 'home', playerId: 'cb' },
        { minute: 60, type: 'yellow', description: 'amarelo', teamId: 'home', playerId: 'cm' },
        { minute: 80, type: 'red', description: 'vermelho', teamId: 'home', playerId: 'cm' },
      ],
      playerStats: {
        'home::gk': stat('home', 'gk', { rating: 9.2 }),
        'home::cb': stat('home', 'cb', { rating: 8.1, goals: 1 }),
        'home::cm': stat('home', 'cm', { rating: 7.2, goals: 1, assists: 1 }),
        'home::h1': stat('home', 'h1', { rating: 8.4, goals: 1, assists: 2 }),
        'away::a1': stat('away', 'a1', { rating: 5.8, goals: 2 }),
        'away::a2': stat('away', 'a2', { rating: 6.0 }),
      },
    });
    const context = createMissionMatchContext(home, away, match)!;
    const completes = (id: string) => updateMissionsAfterMatch(stateFor(id), context, 'L1:' + id).completed;
    for (const id of ['win_conceding_two', 'giant_killer', 'quick_reply', 'team_goals', 'linked_goal', 'playmaker_spread',
      'rarity_scorers', 'top_rating', 'gala_pair', 'tuned_team', 'keeper_motm', 'star_marked', 'star_decides', 'stars_score', 'base_scores',
      'total_attack', 'gamesmanship', 'down_to_ten']) {
      expect(completes(id), id).toEqual([id]);
    }
    for (const id of ['draw_with_goals', 'solo_goals', 'goals_from_behind', 'no_star_needed', 'own_goal_for', 'opponent_booked', 'overcome_injury']) {
      expect(completes(id), id).toEqual([]);
    }
  });

  it('sums goal difference across matches and keeps the same player in a streak', () => {
    const win = createMissionMatchContext(home, away, result({ homeGoals: 4, awayGoals: 0, playerStats: { 'home::h1': stat('home', 'h1', { goals: 1, rating: 7.6 }) } }))!;
    const loss = createMissionMatchContext(home, away, result({ homeGoals: 0, awayGoals: 1, winner: 'away', events: [], playerStats: {} }))!;
    const afterWin = updateMissionsAfterMatch(stateFor('goal_difference_run'), win, 'L1:a');
    expect(afterWin.state.active[0].progress).toBe(4);
    const afterLoss = updateMissionsAfterMatch(afterWin.state, loss, 'L2:b');
    expect(afterLoss.state.active[0].progress).toBe(3);
    expect(updateMissionsAfterMatch(afterLoss.state, win, 'L3:c').completed).toEqual(['goal_difference_run']);

    const streak = updateMissionsAfterMatch(stateFor('scorer_streak', { progress: 2, lastSequenceValue: 'h1' }), win, 'L1:s');
    expect(streak.completed).toEqual(['scorer_streak']);
    const otherScorer = createMissionMatchContext(home, away, result({ playerStats: { 'home::cb': stat('home', 'cb', { goals: 1 }) } }))!;
    const reset = updateMissionsAfterMatch(stateFor('scorer_streak', { progress: 2, lastSequenceValue: 'h1' }), otherScorer, 'L1:r');
    expect(reset.state.active[0]).toMatchObject({ progress: 1 });
  });

  it('follows every scorer in a scorer streak, not only the first one picked', () => {
    const scored = (...ids: string[]) => createMissionMatchContext(home, away, result({
      playerStats: Object.fromEntries(ids.map(id => [`home::${id}`, stat('home', id, { goals: 1 })])),
    }))!;
    // h1 and cb score in the first match; then only one of them keeps scoring, 3 matches in a row.
    for (const keeps of ['h1', 'cb']) {
      const first = updateMissionsAfterMatch(stateFor('scorer_streak', { matchesRemaining: 10 }), scored('h1', 'cb'), 'L1:a');
      const second = updateMissionsAfterMatch(first.state, scored(keeps), 'L2:b');
      expect(second.state.active[0].progress, keeps).toBe(2);
      expect(updateMissionsAfterMatch(second.state, scored(keeps), 'L3:c').completed, keeps).toEqual(['scorer_streak']);
    }
    // A match without goals breaks every streak.
    const second = updateMissionsAfterMatch(updateMissionsAfterMatch(stateFor('scorer_streak', { matchesRemaining: 10 }), scored('h1'), 'L1:a').state, scored('h1'), 'L2:b');
    const blank = updateMissionsAfterMatch(second.state, scored(), 'L3:d');
    expect(blank.state.active[0]).toMatchObject({ progress: 0 });
    expect(blank.state.active[0].lastSequenceValue).toBeUndefined();
  });
});
