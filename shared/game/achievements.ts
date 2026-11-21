// UCL Immortals — account achievements.
// Career goals evaluated from the competitions an account completed. They are
// permanent facts of the history (never rankings that move), so a tier, once
// reached, is never lost. Defined once here and evaluated by the server.

import { isCompetitionFinishStage, isRankedDifficulty, type CompetitionFinishStage } from './competitionRanking';
import type { CareerSummary } from './careerSummary';

/** Bumped whenever definitions or the evaluation change, to re-evaluate accounts. */
export const ACHIEVEMENTS_VERSION = 11;

export const ACHIEVEMENT_TIERS = ['bronze', 'silver', 'gold', 'legendary', 'immortal'] as const;
export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];
export const ACHIEVEMENT_TIER_LABELS: Record<AchievementTier, string> = {
  bronze: 'Bronze',
  silver: 'Prata',
  gold: 'Ouro',
  legendary: 'Lendário',
  immortal: 'Imortal',
};

/** One completed competition, as the history stores it. */
export interface CareerCompetition {
  formatId?: string;
  difficultyId: string;
  mode: 'solo' | 'online';
  finishStage: CompetitionFinishStage | null;
  champion: boolean;
  wins: number;
  draws: number;
  losses: number;
  /** Matches played; 0 when not recorded (wins + draws + losses is used then). */
  games: number;
  goals: number;
  goalsAgainst: number;
  /** Human players in the room (online); null when it was not recorded. */
  humanPlayers: number | null;
  coachId: string | null;
  crestId: string | null;
  completedAt: number;
  rankingPoints: number;
  partial?: boolean;
  /** The room ended while this player was still in the competition. */
  interrupted?: boolean;
  /** Best single player of the campaign in each record category (0 = none). */
  topPlayerGoals: number;
  topPlayerAssists: number;
  topKeeperSaves: number;
  topPlayerOverall: number;
  /** Card ids of the XI that started the final (empty when there was no final or it was not recorded). */
  finalStarterIds: string[];
  /** Brazilian players in the final's starting XI, derived server-side from finalStarterIds. */
  finalBrazilianStarterCount?: number;
  /** Compact match facts stored since achievements v4 (null for older competitions). */
  career?: CareerSummary | null;
  /** Multipliers of the amulets spent on this competition (1 when none). Only event objectives read them, never achievements. */
  amuletWeights?: { goals: number; wins: number; competitions: number };
}

/** A title "conceding few goals" (Muralha) allows at most this many. */
export const MURALHA_MAX_GOALS_AGAINST = 10;
/** Final Perfeita: winning the final by at least this margin. */
export const PERFECT_FINAL_MARGIN = 3;
/** Magnata do Futebol: credits left when a competition ends. */
export const RICH_COMPETITION_CREDITS = 2000;
/** Seleção: starters of one nation in the final's XI. */
export const NATION_TITLE_STARTERS = 6;
/** Arena Lotada: an online room with at least this many human players. */
export const ARENA_MIN_HUMAN_PLAYERS = 3;
/** Days are counted in Brasília time (UTC-3). */
const DAY_OFFSET_MS = 3 * 60 * 60 * 1000;

export interface CareerMetrics {
  competitions: number;
  titles: number;
  semifinalOrBetter: number;
  careerGoals: number;
  careerWins: number;
  titleDifficulties: number;
  immortalTitles: number;
  bestTitleStreak: number;
  unbeatenTitles: number;
  bestCompetitionGoals: number;
  tightTitles: number;
  onlineTitles: number;
  crowdedOnlineTitles: number;
  finals: number;
  runnerUps: number;
  legendaryTitles: number;
  perfectTitles: number;
  titleCoaches: number;
  titleCrests: number;
  bestCompetitionWins: number;
  bestGoalDifference: number;
  bestPlayerGoals: number;
  bestPlayerAssists: number;
  bestKeeperSaves: number;
  bestPlayerOverall: number;
  qualified: number;
  bestQualifiedStreak: number;
  matchesPlayed: number;
  rankingPoints: number;
  loyalCrest: number;
  loyalCoach: number;
  difficultiesPlayed: number;
  activeDays: number;
  immortalCompetitions: number;
  immortalSemifinals: number;
  goldOrAboveTitles: number;
  hardCompetitions: number;
  onlineCompetitions: number;
  comebackTitles: number;
  bigFinalWins: number;
  knockoutUnbeatenTitles: number;
  finalCleanSheetWins: number;
  plainTitles: number;
  maxChemistryTitles: number;
  nationTitles: number;
  unbeatenLeagues: number;
  leagueWins: number;
  topScorerCompetitions: number;
  shootoutWins: number;
  hatTricks: number;
  bigWins: number;
  careerAssists: number;
  careerCleanSheets: number;
  richCompetitions: number;
  careerMissions: number;
  careerBetsWon: number;
  careerExactBets: number;
  careerHumanWins: number;
  onlineSemifinals: number;
  onlineUnbeatenTitles: number;
  playtimeHours: number;
  bestWinStreak: number;
  bestUnbeatenStreak: number;
  comebackWins: number;
  threeGoalComebacks: number;
  threeScorerMatches: number;
  tripleAssistMatches: number;
  lateWinningMatches: number;
  fiveGoalMatches: number;
  setPieceGoals: number;
  longRangeGoals: number;
  headerGoals: number;
  counterAttackGoals: number;
  inMatchPenaltyGoals: number;
  fairPlayTitles: number;
  noReinforcementTitles: number;
  leaguePodiums: number;
  cleanSheetCompetitions: number;
  playoffTitles: number;
  economicalTitles: number;
}

/** Who drives a "most with one X" metric (the coach or crest id). */
export type CareerDetails = Partial<Record<keyof CareerMetrics, string>>;

const SEMIFINAL_OR_BETTER = new Set<CompetitionFinishStage>(['champion', 'runnerUp', 'semifinalist']);

const count = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
};

/** Largest group; ties go to the one reached most recently (iteration order). */
function mostUsed(counts: Map<string, number>): { id: string | null; total: number } {
  let best: { id: string | null; total: number } = { id: null, total: 0 };
  counts.forEach((total, id) => { if (total >= best.total) best = { id, total }; });
  return best;
}

/** Career metrics from completed competitions in completion order (oldest first). */
export function summarizeCareer(competitions: readonly CareerCompetition[]): { metrics: CareerMetrics; details: CareerDetails } {
  const titleDifficulties = new Set<string>();
  const titleCoaches = new Set<string>();
  const titleCrests = new Set<string>();
  const difficulties = new Set<string>();
  const days = new Set<string>();
  const coachUse = new Map<string, number>();
  const crestUse = new Map<string, number>();
  let titleStreak = 0;
  let qualifiedStreak = 0;
  const m: CareerMetrics = {
    competitions: 0, titles: 0, semifinalOrBetter: 0, careerGoals: 0, careerWins: 0,
    titleDifficulties: 0, immortalTitles: 0, bestTitleStreak: 0, unbeatenTitles: 0, bestCompetitionGoals: 0,
    tightTitles: 0, onlineTitles: 0, crowdedOnlineTitles: 0, finals: 0, runnerUps: 0, legendaryTitles: 0,
    perfectTitles: 0, titleCoaches: 0, titleCrests: 0, bestCompetitionWins: 0, bestGoalDifference: 0,
    bestPlayerGoals: 0, bestPlayerAssists: 0, bestKeeperSaves: 0, bestPlayerOverall: 0, qualified: 0,
    bestQualifiedStreak: 0, matchesPlayed: 0, rankingPoints: 0, loyalCrest: 0, loyalCoach: 0,
    difficultiesPlayed: 0, activeDays: 0, immortalCompetitions: 0, immortalSemifinals: 0,
    goldOrAboveTitles: 0, hardCompetitions: 0, onlineCompetitions: 0, onlineSemifinals: 0, onlineUnbeatenTitles: 0,
    comebackTitles: 0, bigFinalWins: 0, knockoutUnbeatenTitles: 0, finalCleanSheetWins: 0, plainTitles: 0,
    maxChemistryTitles: 0, nationTitles: 0, unbeatenLeagues: 0, leagueWins: 0, topScorerCompetitions: 0,
    shootoutWins: 0, hatTricks: 0, bigWins: 0, careerAssists: 0, careerCleanSheets: 0,
    richCompetitions: 0, careerMissions: 0, careerBetsWon: 0, careerExactBets: 0, careerHumanWins: 0,
    playtimeHours: 0, bestWinStreak: 0, bestUnbeatenStreak: 0, comebackWins: 0, threeGoalComebacks: 0,
    threeScorerMatches: 0, tripleAssistMatches: 0, lateWinningMatches: 0, fiveGoalMatches: 0,
    setPieceGoals: 0, longRangeGoals: 0, headerGoals: 0, counterAttackGoals: 0, inMatchPenaltyGoals: 0,
    fairPlayTitles: 0, noReinforcementTitles: 0, leaguePodiums: 0, cleanSheetCompetitions: 0,
    playoffTitles: 0, economicalTitles: 0,
  };

  for (const c of competitions) {
    if (!c.partial) m.competitions += 1;
    const champion = !c.partial && (c.champion || c.finishStage === 'champion');
    const wins = count(c.wins);
    const draws = count(c.draws);
    const losses = count(c.losses);
    const goals = count(c.goals);
    const goalsAgainst = count(c.goalsAgainst);
    const semifinal = !c.interrupted && (champion || (!!c.finishStage && SEMIFINAL_OR_BETTER.has(c.finishStage)));
    const qualified = !c.interrupted && (champion || (!!c.finishStage && c.finishStage !== 'leaguePhase'));
    const online = c.mode === 'online';
    const immortal = c.difficultyId === 'immortal';

    m.careerGoals += goals;
    m.careerWins += wins;
    m.matchesPlayed += count(c.games) || wins + draws + losses;
    m.rankingPoints += count(c.rankingPoints);
    m.bestCompetitionGoals = Math.max(m.bestCompetitionGoals, goals);
    m.bestCompetitionWins = Math.max(m.bestCompetitionWins, wins);
    m.bestGoalDifference = Math.max(m.bestGoalDifference, goals - goalsAgainst);
    m.bestPlayerGoals = Math.max(m.bestPlayerGoals, count(c.topPlayerGoals));
    m.bestPlayerAssists = Math.max(m.bestPlayerAssists, count(c.topPlayerAssists));
    m.bestKeeperSaves = Math.max(m.bestKeeperSaves, count(c.topKeeperSaves));
    m.bestPlayerOverall = Math.max(m.bestPlayerOverall, count(c.topPlayerOverall));
    if (semifinal) m.semifinalOrBetter += 1;
    if (!c.partial && (champion || c.finishStage === 'runnerUp')) m.finals += 1;
    if (!c.partial && c.finishStage === 'runnerUp' && !champion) m.runnerUps += 1;
    if (qualified) m.qualified += 1;
    qualifiedStreak = qualified ? qualifiedStreak + 1 : 0;
    m.bestQualifiedStreak = Math.max(m.bestQualifiedStreak, qualifiedStreak);
    titleStreak = champion ? titleStreak + 1 : 0;
    m.bestTitleStreak = Math.max(m.bestTitleStreak, titleStreak);
    if (!c.partial && isRankedDifficulty(c.difficultyId)) difficulties.add(c.difficultyId);
    if (!c.partial && c.coachId) coachUse.set(c.coachId, (coachUse.get(c.coachId) ?? 0) + 1);
    if (!c.partial && c.crestId) crestUse.set(c.crestId, (crestUse.get(c.crestId) ?? 0) + 1);
    if (!c.partial && Number.isFinite(c.completedAt) && c.completedAt > 0) days.add(new Date(c.completedAt - DAY_OFFSET_MS).toISOString().slice(0, 10));
    if (!c.partial && immortal) {
      m.immortalCompetitions += 1;
    }
    if (!c.partial && (c.difficultyId === 'legendary' || immortal)) m.hardCompetitions += 1;
    if (!c.partial && online) {
      m.onlineCompetitions += 1;
    }
    if (immortal && semifinal) m.immortalSemifinals += 1;
    if (online && semifinal) m.onlineSemifinals += 1;
    const facts = c.career;
    if (facts) {
      m.shootoutWins += count(facts.shootoutWins);
      m.hatTricks += count(facts.hatTricks);
      m.bigWins += count(facts.bigWins);
      m.careerAssists += count(facts.assists);
      m.careerCleanSheets += count(facts.cleanSheets);
      m.careerMissions += count(facts.missionsCompleted);
      m.careerBetsWon += count(facts.betsWon);
      m.careerExactBets += count(facts.exactBets);
      m.careerHumanWins += count(facts.humanWins);
      if (c.formatId === 'league_knockout') {
        m.bestWinStreak = Math.max(m.bestWinStreak, count(facts.bestWinStreak));
        m.bestUnbeatenStreak = Math.max(m.bestUnbeatenStreak, count(facts.bestUnbeatenStreak));
        m.comebackWins += count(facts.comebackWins);
        m.threeGoalComebacks += count(facts.threeGoalComebackWins);
        m.threeScorerMatches += count(facts.threeScorerMatches);
        m.tripleAssistMatches += count(facts.tripleAssistMatches);
        m.lateWinningMatches += count(facts.lateWinningMatches);
        m.fiveGoalMatches += count(facts.fiveGoalMatches);
        m.setPieceGoals += count(facts.setPieceGoals);
        m.longRangeGoals += count(facts.longRangeGoals);
        m.headerGoals += count(facts.headerGoals);
        m.counterAttackGoals += count(facts.counterAttackGoals);
        m.inMatchPenaltyGoals += count(facts.inMatchPenaltyGoals);
        if (!c.partial && facts.leaguePosition !== null && facts.leaguePosition >= 1 && facts.leaguePosition <= 3) m.leaguePodiums += 1;
        const games = count(c.games) || wins + draws + losses;
        if (!c.partial && games > 0 && count(facts.cleanSheets) === games) m.cleanSheetCompetitions += 1;
        if (!c.partial && champion && facts.leaguePosition !== null && facts.leaguePosition > 8 && facts.leaguePosition <= 24) m.playoffTitles += 1;
        if (!c.partial && champion && facts.finalCredits != null && count(facts.finalCredits) <= 100) m.economicalTitles += 1;
      }
      if (!c.partial && count(facts.finalCredits) >= RICH_COMPETITION_CREDITS) m.richCompetitions += 1;
      if (!c.interrupted && facts.leagueMatches > 0 && facts.leagueLosses === 0) m.unbeatenLeagues += 1;
      if (!c.interrupted && facts.leaguePosition === 1) m.leagueWins += 1;
      if (!c.partial && facts.ownTopScorer) m.topScorerCompetitions += 1;
      if (!c.partial && facts.finalCleanSheetWin) m.finalCleanSheetWins += 1;
      if (!c.partial && facts.finalWinMargin >= PERFECT_FINAL_MARGIN) m.bigFinalWins += 1;
      if (champion) {
        if (c.formatId === 'league_knockout' && !c.partial && facts.noRedCards === true) m.fairPlayTitles += 1;
        if (c.formatId === 'league_knockout' && !c.partial && facts.noReinforcements === true) m.noReinforcementTitles += 1;
        if (facts.knockoutLosses > 0) m.comebackTitles += 1;
        if (facts.knockoutMatches > 0 && facts.knockoutLosses === 0) m.knockoutUnbeatenTitles += 1;
        if (facts.finalPlainXI) m.plainTitles += 1;
        if (facts.finalChemistry > 100) m.maxChemistryTitles += 1;
        if (facts.finalMaxSameNation >= NATION_TITLE_STARTERS) m.nationTitles += 1;
      }
    }

    if (!champion) continue;
    m.titles += 1;
    if (isRankedDifficulty(c.difficultyId)) titleDifficulties.add(c.difficultyId);
    if (immortal) m.immortalTitles += 1;
    if (c.difficultyId === 'legendary') m.legendaryTitles += 1;
    if (c.difficultyId === 'gold' || c.difficultyId === 'legendary' || immortal) m.goldOrAboveTitles += 1;
    if (losses === 0) m.unbeatenTitles += 1;
    if (losses === 0 && draws === 0 && wins > 0) m.perfectTitles += 1;
    if (goalsAgainst <= MURALHA_MAX_GOALS_AGAINST) m.tightTitles += 1;
    if (c.coachId) titleCoaches.add(c.coachId);
    if (c.crestId) titleCrests.add(c.crestId);
    if (online) {
      m.onlineTitles += 1;
      if (losses === 0) m.onlineUnbeatenTitles += 1;
      if ((c.humanPlayers ?? 0) >= ARENA_MIN_HUMAN_PLAYERS) m.crowdedOnlineTitles += 1;
    }
  }

  m.titleDifficulties = titleDifficulties.size;
  m.titleCoaches = titleCoaches.size;
  m.titleCrests = titleCrests.size;
  m.difficultiesPlayed = difficulties.size;
  m.activeDays = days.size;
  const loyalCoach = mostUsed(coachUse);
  const loyalCrest = mostUsed(crestUse);
  m.loyalCoach = loyalCoach.total;
  m.loyalCrest = loyalCrest.total;
  const details: CareerDetails = {};
  if (loyalCoach.id) details.loyalCoach = loyalCoach.id;
  if (loyalCrest.id) details.loyalCrest = loyalCrest.id;
  return { metrics: m, details };
}

export type AchievementCategory = 'titles' | 'campaign' | 'matches' | 'career' | 'difficulty' | 'online';
export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  titles: 'Títulos',
  campaign: 'Campanha',
  matches: 'Partidas',
  career: 'Carreira',
  difficulty: 'Dificuldade',
  online: 'Online',
};

/** What the progress detail refers to (shown as "com <name>"). */
export type AchievementDetailKind = 'coach' | 'crest';

export interface AchievementDefinition {
  id: string;
  name: string;
  category: AchievementCategory;
  metric: keyof CareerMetrics;
  /** Explicit targets for Bronze, Prata, Ouro, Lendário and Imortal. */
  thresholds: readonly [number, number, number, number, number];
  /** Goal for a tier threshold (handles the singular). */
  goal: (n: string, one: boolean) => string;
  detail?: AchievementDetailKind;
  /** Each level only counts competitions at the difficulty of the same name or above
   * (Bronze: any; Prata: Prata+; Ouro: Ouro+; Lendário: Lendário+; Imortal: Imortal). */
  byDifficulty?: true;
}

/** Ranked difficulty index (bronze 0 … immortal 4); -1 for anything else. */
const DIFFICULTY_RANK = new Map<string, number>([['bronze', 0], ['silver', 1], ['gold', 2], ['legendary', 3], ['immortal', 4]]);
/** Lowest difficulty that counts for each level of a byDifficulty achievement. */
const TIER_DIFFICULTY_FLOOR = [0, 1, 2, 3, 4] as const;
const TIER_DIFFICULTY_LABEL = ['', 'Prata', 'Ouro', 'Lendário', 'Imortal'] as const;

export const CAREER_ACCUMULATOR_VERSION = 3;
export interface CareerAccumulatorFloor {
  metrics: CareerMetrics;
  titleDifficulties: string[];
  titleCoaches: string[];
  titleCrests: string[];
  difficulties: string[];
  days: string[];
  coachUse: [string, number][];
  crestUse: [string, number][];
  titleStreak: number;
  qualifiedStreak: number;
}
export interface CareerAccumulator {
  version: typeof CAREER_ACCUMULATOR_VERSION;
  count: number;
  floors: CareerAccumulatorFloor[];
}

const times = (n: string, one: boolean, text: string) => (one ? text : `${text} ${n} vezes`);

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // Títulos
  { id: 'trophy_collector', name: 'Colecionador de Taças', category: 'titles', metric: 'titles', thresholds: [3, 8, 15, 30, 50], goal: (n, one) => times(n, one, 'Seja campeão'), byDifficulty: true },
  { id: 'finalist', name: 'Finalista', category: 'titles', metric: 'finals', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => times(n, one, 'Chegue à final'), byDifficulty: true },
  { id: 'persistent_runner_up', name: 'Vice Persistente', category: 'titles', metric: 'runnerUps', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Seja vice-campeão' : `Seja vice-campeão ${n} vezes`), byDifficulty: true },
  { id: 'dynasty', name: 'Hegemonia', category: 'titles', metric: 'bestTitleStreak', thresholds: [3, 5, 8, 12, 20], goal: n => `Seja campeão em ${n} competições seguidas`, byDifficulty: true },
  { id: 'ladder', name: 'Escalada', category: 'titles', metric: 'titleDifficulties', thresholds: [1, 2, 3, 4, 5], goal: (n, one) => (one ? 'Seja campeão em uma dificuldade' : `Seja campeão em ${n} dificuldades diferentes`) },
  { id: 'perfect_campaign', name: 'Campanha Perfeita', category: 'titles', metric: 'perfectTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Seja campeão vencendo todos os jogos'), byDifficulty: true },
  { id: 'winning_coach', name: 'Treinador Vencedor', category: 'titles', metric: 'titleCoaches', thresholds: [2, 4, 8, 15, 25], goal: (n, one) => (one ? 'Seja campeão com um treinador' : `Seja campeão com ${n} treinadores diferentes`), byDifficulty: true },
  { id: 'crest_collector', name: 'Colecionador de Escudos', category: 'titles', metric: 'titleCrests', thresholds: [2, 4, 8, 15, 25], goal: (n, one) => (one ? 'Seja campeão com um escudo' : `Seja campeão com ${n} escudos diferentes`), byDifficulty: true },
  // Campanha
  { id: 'unbeaten', name: 'Invicto', category: 'campaign', metric: 'unbeatenTitles', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => times(n, one, 'Seja campeão sem perder um jogo'), byDifficulty: true },
  { id: 'iron_wall', name: 'Muralha', category: 'campaign', metric: 'tightTitles', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => one ? `Seja campeão sofrendo no máximo ${MURALHA_MAX_GOALS_AGAINST} gols` : `Seja campeão ${n} vezes sofrendo no máximo ${MURALHA_MAX_GOALS_AGAINST} gols`, byDifficulty: true },
  { id: 'firepower', name: 'Ataque Devastador', category: 'campaign', metric: 'bestCompetitionGoals', thresholds: [25, 40, 60, 80, 100], goal: n => `Marque ${n} gols numa única competição`, byDifficulty: true },
  { id: 'steamroller', name: 'Rolo Compressor', category: 'campaign', metric: 'bestCompetitionWins', thresholds: [6, 8, 10, 12, 15], goal: n => `Vença ${n} jogos numa única competição`, byDifficulty: true },
  { id: 'goal_difference', name: 'Saldo Arrasador', category: 'campaign', metric: 'bestGoalDifference', thresholds: [15, 25, 40, 60, 80], goal: n => `Termine uma competição com saldo de +${n} gols`, byDifficulty: true },
  { id: 'top_scorer', name: 'Artilheiro', category: 'campaign', metric: 'bestPlayerGoals', thresholds: [8, 15, 20, 30, 40], goal: n => `Tenha um jogador com ${n} gols numa competição`, byDifficulty: true },
  { id: 'maestro', name: 'Maestro', category: 'campaign', metric: 'bestPlayerAssists', thresholds: [5, 10, 15, 20, 30], goal: n => `Tenha um jogador com ${n} assistências numa competição`, byDifficulty: true },
  { id: 'brick_keeper', name: 'Paredão', category: 'campaign', metric: 'bestKeeperSaves', thresholds: [15, 25, 40, 60, 80], goal: n => `Tenha um goleiro com ${n} defesas numa competição`, byDifficulty: true },
  { id: 'galactic_squad', name: 'Elenco Galáctico', category: 'campaign', metric: 'bestPlayerOverall', thresholds: [100, 120, 140, 160, 180], goal: n => `Tenha um jogador com geral efetivo ${n} numa competição`, byDifficulty: true },
  { id: 'qualified', name: 'Classificado', category: 'campaign', metric: 'qualified', thresholds: [3, 10, 20, 40, 75], goal: (n, one) => (one ? 'Passe da fase de liga uma vez' : `Passe da fase de liga ${n} vezes`), byDifficulty: true },
  { id: 'consistency', name: 'Regularidade', category: 'campaign', metric: 'bestQualifiedStreak', thresholds: [4, 8, 12, 16, 20], goal: n => `Passe da fase de liga em ${n} competições seguidas`, byDifficulty: true },
  { id: 'comeback_champion', name: 'Virada Histórica', category: 'titles', metric: 'comebackTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Seja campeão depois de perder um jogo do mata-mata'), byDifficulty: true },
  { id: 'perfect_final', name: 'Final Perfeita', category: 'titles', metric: 'bigFinalWins', thresholds: [2, 4, 8, 15, 25], goal: (n, one) => times(n, one, 'Vença a final por 3 gols ou mais'), byDifficulty: true },
  { id: 'knockout_unbeaten', name: 'Invicto no Mata-mata', category: 'titles', metric: 'knockoutUnbeatenTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Seja campeão sem perder um jogo do mata-mata'), byDifficulty: true },
  { id: 'final_wall', name: 'Muralha na Final', category: 'titles', metric: 'finalCleanSheetWins', thresholds: [2, 4, 8, 15, 25], goal: (n, one) => times(n, one, 'Vença a final sem sofrer gols'), byDifficulty: true },
  { id: 'pure_blood', name: 'Puro-Sangue', category: 'titles', metric: 'plainTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Seja campeão sem característica especial no XI da final'), byDifficulty: true },
  { id: 'max_chemistry', name: 'Química Máxima', category: 'titles', metric: 'maxChemistryTitles', thresholds: [1, 2, 4, 8, 15], goal: (n, one) => times(n, one, 'Seja campeão com química acima de 100'), byDifficulty: true },
  { id: 'national_team', name: 'Seleção', category: 'titles', metric: 'nationTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Seja campeão com 6 titulares da mesma nação na final'), byDifficulty: true },
  { id: 'league_unbeaten', name: 'Imbatível na Liga', category: 'campaign', metric: 'unbeatenLeagues', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Termine a fase de liga sem derrota'), byDifficulty: true },
  { id: 'league_leader', name: 'Liderança Absoluta', category: 'campaign', metric: 'leagueWins', thresholds: [3, 8, 15, 30, 50], goal: (n, one) => times(n, one, 'Termine a fase de liga em 1º'), byDifficulty: true },
  { id: 'tournament_top_scorer', name: 'Artilheiro do Torneio', category: 'campaign', metric: 'topScorerCompetitions', thresholds: [3, 8, 15, 30, 50], goal: (n, one) => times(n, one, 'Tenha o artilheiro da competição'), byDifficulty: true },
  { id: 'tycoon', name: 'Magnata do Futebol', category: 'campaign', metric: 'richCompetitions', thresholds: [3, 8, 15, 30, 50], goal: (n, one) => times(n, one, 'Termine uma competição com 2.000 créditos ou mais'), byDifficulty: true },
  // Carreira
  { id: 'shootout_king', name: 'Rei dos Pênaltis', category: 'matches', metric: 'shootoutWins', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Vença uma disputa de pênaltis' : `Vença ${n} disputas de pênaltis`), byDifficulty: true },
  { id: 'hat_trick', name: 'Hat-trick', category: 'matches', metric: 'hatTricks', thresholds: [3, 8, 15, 30, 50], goal: (n, one) => (one ? 'Tenha um jogador marcando 3 gols numa partida' : `Tenha jogadores marcando 3 gols numa partida ${n} vezes`), byDifficulty: true },
  { id: 'big_win', name: 'Goleada Histórica', category: 'matches', metric: 'bigWins', thresholds: [5, 15, 30, 60, 100], goal: n => `Vença ${n} partidas por 6 gols ou mais`, byDifficulty: true },
  { id: 'golden_waiter', name: 'Garçom de Ouro', category: 'career', metric: 'careerAssists', thresholds: [25, 75, 200, 500, 1000], goal: n => `Some ${n} assistências na carreira`, byDifficulty: true },
  { id: 'mission_runner', name: 'Cumpridor de Missões', category: 'career', metric: 'careerMissions', thresholds: [25, 75, 200, 500, 1000], goal: n => `Conclua ${n} missões`, byDifficulty: true },
  { id: 'seer', name: 'Vidente', category: 'career', metric: 'careerBetsWon', thresholds: [25, 75, 200, 500, 1000], goal: n => `Acerte ${n} apostas`, byDifficulty: true },
  { id: 'exact_score', name: 'Placar Cravado', category: 'matches', metric: 'careerExactBets', thresholds: [3, 8, 15, 30, 50], goal: n => `Acerte o placar exato em ${n} apostas` },
  { id: 'safe_vault', name: 'Cofre Fechado', category: 'matches', metric: 'careerCleanSheets', thresholds: [10, 25, 50, 100, 200], goal: n => `Termine ${n} jogos sem sofrer gols`, byDifficulty: true },
  { id: 'contender', name: 'Sempre na Briga', category: 'career', metric: 'semifinalOrBetter', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => times(n, one, 'Chegue à semifinal ou além'), byDifficulty: true },
  { id: 'veteran', name: 'Veterano', category: 'career', metric: 'competitions', thresholds: [10, 30, 75, 150, 300], goal: n => `Conclua ${n} competições` },
  { id: 'marathoner', name: 'Maratonista', category: 'career', metric: 'matchesPlayed', thresholds: [100, 300, 750, 1500, 3000], goal: n => `Dispute ${n} partidas` },
  { id: 'born_winner', name: 'Vencedor Nato', category: 'career', metric: 'careerWins', thresholds: [50, 150, 400, 1000, 2000], goal: n => `Vença ${n} partidas`, byDifficulty: true },
  { id: 'goal_machine', name: 'Máquina de Gols', category: 'career', metric: 'careerGoals', thresholds: [250, 750, 2000, 5000, 10000], goal: n => `Marque ${n} gols na carreira`, byDifficulty: true },
  { id: 'point_scorer', name: 'Pontuador', category: 'career', metric: 'rankingPoints', thresholds: [500, 1500, 3000, 6000, 10000], goal: n => `Some ${n} pontos de ranking` },
  { id: 'loyal_crest', name: 'Fiel ao Escudo', category: 'career', metric: 'loyalCrest', thresholds: [10, 30, 75, 150, 300], goal: n => `Conclua ${n} competições com o mesmo escudo`, detail: 'crest' },
  { id: 'lasting_partnership', name: 'Parceria Duradoura', category: 'career', metric: 'loyalCoach', thresholds: [10, 30, 75, 150, 300], goal: n => `Conclua ${n} competições com o mesmo técnico`, detail: 'coach' },
  { id: 'explorer', name: 'Explorador', category: 'career', metric: 'difficultiesPlayed', thresholds: [1, 2, 3, 4, 5], goal: (n, one) => (one ? 'Conclua uma competição em uma dificuldade' : `Conclua competições em ${n} dificuldades diferentes`) },
  { id: 'regular', name: 'Frequentador', category: 'career', metric: 'activeDays', thresholds: [5, 15, 30, 60, 120], goal: n => `Conclua competições em ${n} dias diferentes` },
  // Dificuldade
  { id: 'immortal_legend', name: 'Lenda Imortal', category: 'difficulty', metric: 'immortalTitles', thresholds: [1, 3, 8, 15, 30], goal: (n, one) => (one ? 'Seja campeão no Imortal' : `Seja campeão ${n} vezes no Imortal`) },
  { id: 'legendary_legend', name: 'Lenda do Lendário', category: 'difficulty', metric: 'legendaryTitles', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => (one ? 'Seja campeão no Lendário' : `Seja campeão ${n} vezes no Lendário`) },
  { id: 'immortal_challenge', name: 'Desafio Imortal', category: 'difficulty', metric: 'immortalCompetitions', thresholds: [3, 10, 25, 50, 100], goal: n => `Conclua ${n} competições no Imortal` },
  { id: 'immortal_giant', name: 'Gigante do Imortal', category: 'difficulty', metric: 'immortalSemifinals', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Chegue à semifinal ou além no Imortal' : `Chegue à semifinal ou além ${n} vezes no Imortal`) },
  { id: 'level_up', name: 'Subindo de Nível', category: 'difficulty', metric: 'goldOrAboveTitles', thresholds: [3, 8, 15, 30, 60], goal: n => `Seja campeão ${n} vezes no Ouro ou acima` },
  { id: 'fearless', name: 'Sem Medo', category: 'difficulty', metric: 'hardCompetitions', thresholds: [20, 50, 100, 200, 350], goal: n => `Conclua ${n} competições no Lendário ou Imortal` },
  // Online
  { id: 'room_king', name: 'Rei da Sala', category: 'online', metric: 'onlineTitles', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => (one ? 'Seja campeão no online' : `Seja campeão ${n} vezes no online`) },
  { id: 'packed_arena', name: 'Arena Lotada', category: 'online', metric: 'crowdedOnlineTitles', thresholds: [2, 5, 10, 20, 30], goal: (n, one) => times(n, one, `Seja campeão online numa sala com ${ARENA_MIN_HUMAN_PLAYERS}+ jogadores`) },
  { id: 'multiplayer', name: 'Multiplayer', category: 'online', metric: 'onlineCompetitions', thresholds: [3, 8, 15, 30, 60], goal: n => `Conclua ${n} competições online` },
  { id: 'online_contender', name: 'Competidor Online', category: 'online', metric: 'onlineSemifinals', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => (one ? 'Chegue à semifinal ou além no online' : `Chegue à semifinal ou além ${n} vezes no online`) },
  { id: 'friends_nemesis', name: 'Algoz dos Amigos', category: 'online', metric: 'careerHumanWins', thresholds: [5, 15, 40, 100, 200], goal: n => `Vença ${n} partidas contra times de outros jogadores no online` },
  { id: 'online_unbeaten', name: 'Invicto Online', category: 'online', metric: 'onlineUnbeatenTitles', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => times(n, one, 'Seja campeão online sem perder um jogo') },
  // Novas conquistas — partidas e campanhas do formato padrão (8 rodadas + mata-mata).
  { id: 'hours_on_the_pitch', name: 'Horas em Campo', category: 'career', metric: 'playtimeHours', thresholds: [10, 30, 60, 100, 150], goal: n => `Jogue ${n} horas ativas` },
  { id: 'win_streak', name: 'Sequência de Vitórias', category: 'matches', metric: 'bestWinStreak', thresholds: [4, 6, 8, 10, 15], goal: n => `Vença ${n} partidas seguidas em uma competição`, byDifficulty: true },
  { id: 'unbeaten_streak', name: 'Invicto em Série', category: 'matches', metric: 'bestUnbeatenStreak', thresholds: [6, 9, 12, 15, 16], goal: n => `Fique ${n} partidas seguidas sem perder em uma competição`, byDifficulty: true },
  { id: 'comeback_wins', name: 'Virada no Apito', category: 'matches', metric: 'comebackWins', thresholds: [2, 5, 10, 20, 40], goal: (n, one) => (one ? 'Vença uma partida depois de ficar atrás no placar' : `Vença ${n} partidas depois de ficar atrás no placar`), byDifficulty: true },
  { id: 'three_scorers', name: 'Trio de Artilheiros', category: 'matches', metric: 'threeScorerMatches', thresholds: [5, 15, 30, 60, 100], goal: n => `Tenha três marcadores diferentes em ${n} partidas`, byDifficulty: true },
  { id: 'assist_hattricks', name: 'Garçom da Partida', category: 'matches', metric: 'tripleAssistMatches', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Tenha um jogador dando 3 ou mais assistências em uma partida'), byDifficulty: true },
  { id: 'late_winners', name: 'Gol no Apagar das Luzes', category: 'matches', metric: 'lateWinningMatches', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Vença com gol decisivo aos 80 minutos ou depois'), byDifficulty: true },
  { id: 'five_goal_matches', name: 'Artilharia Pesada', category: 'matches', metric: 'fiveGoalMatches', thresholds: [5, 15, 30, 60, 100], goal: n => `Marque 5 ou mais gols em ${n} partidas`, byDifficulty: true },
  { id: 'set_piece_goals', name: 'Bola Parada Mortal', category: 'matches', metric: 'setPieceGoals', thresholds: [5, 20, 50, 100, 200], goal: n => `Marque ${n} gols de escanteio ou falta direta`, byDifficulty: true },
  { id: 'long_range_goals', name: 'Golaço de Longe', category: 'matches', metric: 'longRangeGoals', thresholds: [10, 25, 50, 100, 200], goal: n => `Marque ${n} gols de longa distância`, byDifficulty: true },
  { id: 'header_goals', name: 'Cabeçada Fatal', category: 'matches', metric: 'headerGoals', thresholds: [5, 20, 50, 100, 200], goal: n => `Marque ${n} gols de cabeça`, byDifficulty: true },
  { id: 'counterattack_goals', name: 'Contra-Ataque Letal', category: 'matches', metric: 'counterAttackGoals', thresholds: [5, 20, 50, 100, 200], goal: n => `Marque ${n} gols em contra-ataques`, byDifficulty: true },
  { id: 'in_match_penalties', name: 'Frieza na Marca da Cal', category: 'matches', metric: 'inMatchPenaltyGoals', thresholds: [3, 8, 15, 25, 40], goal: n => `Converta ${n} pênaltis durante as partidas`, byDifficulty: true },
  { id: 'fair_play_titles', name: 'Fair Play', category: 'titles', metric: 'fairPlayTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Seja campeão sem cartão vermelho' : `Seja campeão sem cartão vermelho em ${n} competições`), byDifficulty: true },
  { id: 'no_reinforcement_titles', name: 'Campeão sem Reforços', category: 'titles', metric: 'noReinforcementTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Seja campeão sem contratar jogadores' : `Seja campeão sem contratar jogadores em ${n} competições`), byDifficulty: true },
  { id: 'league_podiums', name: 'Pódio da Liga', category: 'campaign', metric: 'leaguePodiums', thresholds: [3, 8, 15, 30, 50], goal: (n, one) => (one ? 'Termine entre os três primeiros em uma fase de liga' : `Termine entre os três primeiros em ${n} fases de liga`), byDifficulty: true },
  { id: 'clean_sheet_competitions', name: 'Campanha Intransponível', category: 'campaign', metric: 'cleanSheetCompetitions', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Conclua uma competição sem sofrer gols' : `Conclua ${n} competições sem sofrer gols`), byDifficulty: true },
  { id: 'playoff_titles', name: 'Campeão do Playoff', category: 'titles', metric: 'playoffTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Seja campeão após disputar o playoff' : `Seja campeão após disputar o playoff em ${n} competições`), byDifficulty: true },
  { id: 'economical_titles', name: 'Campeão Econômico', category: 'titles', metric: 'economicalTitles', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => (one ? 'Seja campeão terminando com até 100 créditos' : `Seja campeão terminando com até 100 créditos em ${n} competições`), byDifficulty: true },
  { id: 'three_goal_comebacks', name: 'Virada de Três Gols', category: 'matches', metric: 'threeGoalComebacks', thresholds: [2, 5, 10, 20, 35], goal: (n, one) => times(n, one, 'Vença uma partida depois de ficar três gols atrás'), byDifficulty: true },
];

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map(achievement => [achievement.id, achievement]));

/** Targets for Bronze, Prata, Ouro, Lendário and Imortal. */
export function achievementThresholds(definition: AchievementDefinition): readonly [number, number, number, number, number] {
  return definition.thresholds;
}

export function achievementGoalText(definition: AchievementDefinition, tierIndex: number): string {
  const tier = Math.max(0, Math.min(4, tierIndex));
  const threshold = achievementThresholds(definition)[tier];
  const goal = definition.goal(threshold.toLocaleString('pt-BR'), threshold === 1);
  return definition.byDifficulty && tier > 0 ? `${goal} no ${TIER_DIFFICULTY_LABEL[tier]} ou acima` : goal;
}

/** 0 = locked, 1..5 = Bronze..Imortal. */
export type AchievementLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface AchievementProgress {
  id: string;
  level: AchievementLevel;
  progress: number;
  /** Coach or crest id driving the progress, for achievements with a detail. */
  detail: string | null;
}

export function levelFor(definition: AchievementDefinition, value: number): AchievementLevel {
  let level = 0;
  achievementThresholds(definition).forEach((threshold, index) => { if (value >= threshold) level = index + 1; });
  return level as AchievementLevel;
}

const SET_METRICS = new Set<keyof CareerMetrics>(['titleDifficulties', 'titleCoaches', 'titleCrests', 'difficultiesPlayed', 'activeDays', 'loyalCrest', 'loyalCoach']);
const MAX_METRICS = new Set<keyof CareerMetrics>([
  'bestCompetitionGoals', 'bestCompetitionWins', 'bestGoalDifference', 'bestPlayerGoals', 'bestPlayerAssists', 'bestKeeperSaves', 'bestPlayerOverall',
  'bestWinStreak', 'bestUnbeatenStreak',
]);

function emptyCareerAccumulatorFloor(): CareerAccumulatorFloor {
  return {
    metrics: summarizeCareer([]).metrics,
    titleDifficulties: [], titleCoaches: [], titleCrests: [], difficulties: [], days: [], coachUse: [], crestUse: [],
    titleStreak: 0, qualifiedStreak: 0,
  };
}

export function createCareerAccumulator(): CareerAccumulator {
  return { version: CAREER_ACCUMULATOR_VERSION, count: 0, floors: TIER_DIFFICULTY_FLOOR.map(() => emptyCareerAccumulatorFloor()) };
}

function addCount(entries: [string, number][], id: string | null): void {
  if (!id) return;
  const existing = entries.find(entry => entry[0] === id);
  if (existing) existing[1] += 1;
  else entries.push([id, 1]);
}

function addUnique(values: string[], value: string | null): void {
  if (value && !values.includes(value)) values.push(value);
}

/** Adds one competition in completion order while retaining the same tie and streak rules as summarizeCareer. */
export function addCareerCompetition(accumulator: CareerAccumulator, competition: CareerCompetition): void {
  const rank = DIFFICULTY_RANK.get(competition.difficultyId) ?? -1;
  const one = summarizeCareer([competition]);
  const champion = !competition.partial && (competition.champion || competition.finishStage === 'champion');
  const qualified = champion || (!!competition.finishStage && competition.finishStage !== 'leaguePhase');
  const day = Number.isFinite(competition.completedAt) && competition.completedAt > 0
    ? new Date(competition.completedAt - DAY_OFFSET_MS).toISOString().slice(0, 10)
    : null;

  for (let index = 0; index < accumulator.floors.length; index += 1) {
    if (index > 0 && rank < index) continue;
    const floor = accumulator.floors[index];
    const metrics = floor.metrics as Record<keyof CareerMetrics, number>;
    const single = one.metrics as Record<keyof CareerMetrics, number>;
    floor.titleStreak = champion ? floor.titleStreak + 1 : 0;
    floor.qualifiedStreak = qualified ? floor.qualifiedStreak + 1 : 0;
    for (const key of Object.keys(metrics) as (keyof CareerMetrics)[]) {
      if (key === 'playtimeHours' || SET_METRICS.has(key)) continue;
      if (key === 'bestTitleStreak') metrics[key] = Math.max(metrics[key], floor.titleStreak);
      else if (key === 'bestQualifiedStreak') metrics[key] = Math.max(metrics[key], floor.qualifiedStreak);
      else if (MAX_METRICS.has(key)) metrics[key] = Math.max(metrics[key], single[key]);
      else metrics[key] += single[key];
    }

    addUnique(floor.difficulties, !competition.partial && isRankedDifficulty(competition.difficultyId) ? competition.difficultyId : null);
    addUnique(floor.titleDifficulties, champion && isRankedDifficulty(competition.difficultyId) ? competition.difficultyId : null);
    addUnique(floor.titleCoaches, champion ? competition.coachId : null);
    addUnique(floor.titleCrests, champion ? competition.crestId : null);
    if (!competition.partial) {
      addUnique(floor.days, day);
      addCount(floor.coachUse, competition.coachId);
      addCount(floor.crestUse, competition.crestId);
    }
    metrics.titleDifficulties = floor.titleDifficulties.length;
    metrics.titleCoaches = floor.titleCoaches.length;
    metrics.titleCrests = floor.titleCrests.length;
    metrics.difficultiesPlayed = floor.difficulties.length;
    metrics.activeDays = floor.days.length;
    metrics.loyalCoach = mostUsed(new Map(floor.coachUse)).total;
    metrics.loyalCrest = mostUsed(new Map(floor.crestUse)).total;
  }
  accumulator.count += 1;
}

export function buildCareerAccumulator(competitions: readonly CareerCompetition[]): CareerAccumulator {
  const accumulator = createCareerAccumulator();
  for (const competition of competitions) addCareerCompetition(accumulator, competition);
  return accumulator;
}

export function isCareerAccumulator(value: unknown): value is CareerAccumulator {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<CareerAccumulator>;
  if (row.version !== CAREER_ACCUMULATOR_VERSION || !Number.isSafeInteger(row.count) || (row.count ?? -1) < 0 || !Array.isArray(row.floors) || row.floors.length !== 5) return false;
  const metricKeys = Object.keys(summarizeCareer([]).metrics) as (keyof CareerMetrics)[];
  return row.floors.every(floor => {
    if (!floor || typeof floor !== 'object' || !floor.metrics || typeof floor.metrics !== 'object') return false;
    if (!metricKeys.every(key => Number.isFinite(floor.metrics[key]) && floor.metrics[key] >= 0)) return false;
    if (![floor.titleDifficulties, floor.titleCoaches, floor.titleCrests, floor.difficulties, floor.days].every(list => Array.isArray(list) && list.every(item => typeof item === 'string'))) return false;
    if (![floor.coachUse, floor.crestUse].every(list => Array.isArray(list) && list.every(entry => Array.isArray(entry) && typeof entry[0] === 'string' && Number.isSafeInteger(entry[1]) && entry[1] > 0))) return false;
    return Number.isSafeInteger(floor.titleStreak) && floor.titleStreak >= 0
      && Number.isSafeInteger(floor.qualifiedStreak) && floor.qualifiedStreak >= 0;
  });
}

export function summarizeCareerAccumulator(accumulator: CareerAccumulator): { metrics: CareerMetrics; details: CareerDetails; byFloor: CareerMetrics[] } {
  const byFloor = accumulator.floors.map(floor => ({ ...floor.metrics }));
  const floor = accumulator.floors[0];
  const metrics = byFloor[0];
  const coach = mostUsed(new Map(floor.coachUse));
  const crest = mostUsed(new Map(floor.crestUse));
  const details: CareerDetails = {};
  if (coach.id) details.loyalCoach = coach.id;
  if (crest.id) details.loyalCrest = crest.id;
  return { metrics, details, byFloor };
}

function evaluateCareerMetrics(metrics: CareerMetrics, details: CareerDetails, byFloor: CareerMetrics[]): AchievementProgress[] {
  return ACHIEVEMENTS.map(definition => {
    if (!definition.byDifficulty) {
      const progress = metrics[definition.metric];
      return {
        id: definition.id,
        level: levelFor(definition, progress),
        progress,
        detail: definition.detail ? details[definition.metric] ?? null : null,
      };
    }
    // A higher floor only drops competitions and the thresholds increase, so meeting
    // a level always means meeting the ones below it.
    let level = 0;
    achievementThresholds(definition).forEach((threshold, index) => { if (byFloor[index][definition.metric] >= threshold) level = index + 1; });
    // Progress is shown towards the next level, so it is counted at that level's floor.
    const progress = byFloor[Math.min(level, 4)][definition.metric];
    return { id: definition.id, level: level as AchievementLevel, progress, detail: null };
  });
}

export function evaluateCareerAccumulator(accumulator: CareerAccumulator, playtimeSeconds = 0): AchievementProgress[] {
  const summary = summarizeCareerAccumulator(accumulator);
  summary.metrics.playtimeHours = count(playtimeSeconds / 3600);
  summary.byFloor[0].playtimeHours = summary.metrics.playtimeHours;
  return evaluateCareerMetrics(summary.metrics, summary.details, summary.byFloor);
}

export function evaluateAchievements(competitions: readonly CareerCompetition[], playtimeSeconds = 0): AchievementProgress[] {
  const { metrics, details } = summarizeCareer(competitions);
  metrics.playtimeHours = count(playtimeSeconds / 3600);
  const byFloor = TIER_DIFFICULTY_FLOOR.map(floor => floor === 0
    ? metrics
    : summarizeCareer(competitions.filter(c => (DIFFICULTY_RANK.get(c.difficultyId) ?? -1) >= floor)).metrics);
  return evaluateCareerMetrics(metrics, details, byFloor);
}

export function tierForLevel(level: number): AchievementTier | null {
  return level >= 1 && level <= 5 ? ACHIEVEMENT_TIERS[level - 1] : null;
}

/** Rarity wording for "N% of players have it". */
// ── Showcase (mural) ──
export const SHOWCASE_MAX_ITEMS = 6;
export const RECORD_CATEGORIES = ['goals', 'assists', 'saves', 'effective_overall'] as const;
export type RecordCategory = (typeof RECORD_CATEGORIES)[number];
export type ShowcaseItem =
  | { type: 'achievement'; id: string }
  | { type: 'record'; difficultyId: string; category: RecordCategory }
  | { type: 'card'; cardId: string; albumLevel?: 1 | 2 | 3 | 4 | 5 };

/** Validates a client-sent showcase: known items, no duplicates, bounded size. */
export function sanitizeShowcase(raw: unknown): ShowcaseItem[] | null {
  if (!Array.isArray(raw) || raw.length > SHOWCASE_MAX_ITEMS) return null;
  const items: ShowcaseItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null;
    const item = entry as Record<string, unknown>;
    let normalized: ShowcaseItem;
    if (item.type === 'achievement' && typeof item.id === 'string' && ACHIEVEMENT_BY_ID.has(item.id)) {
      normalized = { type: 'achievement', id: item.id };
    } else if (item.type === 'record'
      && isRankedDifficulty(item.difficultyId)
      && (RECORD_CATEGORIES as readonly unknown[]).includes(item.category)) {
      normalized = { type: 'record', difficultyId: item.difficultyId, category: item.category as RecordCategory };
    } else if (item.type === 'card'
      && typeof item.cardId === 'string'
      && item.cardId.length > 0
      && item.cardId.length <= 128) {
      normalized = { type: 'card', cardId: item.cardId };
    } else {
      return null;
    }
    const key = showcaseKey(normalized);
    if (seen.has(key)) return null;
    seen.add(key);
    items.push(normalized);
  }
  return items;
}

export function showcaseKey(item: ShowcaseItem): string {
  if (item.type === 'achievement') return `a:${item.id}`;
  if (item.type === 'record') return `r:${item.difficultyId}:${item.category}`;
  return `c:${item.cardId}`;
}

/** Normalizes a stored finish stage for career evaluation. */
export function careerFinishStage(value: unknown): CompetitionFinishStage | null {
  return isCompetitionFinishStage(value) ? value : null;
}
