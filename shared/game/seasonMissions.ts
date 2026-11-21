// UCL Immortals — season missions (docs/design/features/proxima-temporada.md).
// Account-level daily and weekly missions that fill the season pass. They are measured only from
// the competition history the server already stores, so progress is derived, never sent by the client.
// They are unrelated to the campaign's mission board (shared/game/missions.ts).

import {
  COMPETITION_FINISH_STAGES, RANKED_DIFFICULTY_IDS,
  type CompetitionFinishStage, type RankedDifficultyId,
} from './competitionRanking';
import { seasonBounds } from './seasons';

/** Seasons before this one have no pass or missions (season 0 is the history before seasons). */
export const SEASON_MISSIONS_FIRST_SEASON = 1;
export const DAILY_MISSION_XP = 30;
export const WEEKLY_MISSION_XP = 150;
/** Extra daily missions of the Imortal track (it also gets one extra weekly mission). */
const PREMIUM_EXTRA_DAILY = 2;
export const SEASON_WEEK_MS = 7 * 86_400_000;
const DAY_MS = 86_400_000;
/** São Paulo has no daylight saving time: its midnight is 03:00 UTC. */
const SAO_PAULO_OFFSET_MS = 3 * 3_600_000;

export type SeasonMissionKind = 'daily' | 'weekly';

type MissionFilter = { mode?: 'solo' | 'online'; minDifficulty?: RankedDifficultyId };
export type SeasonMissionRule = MissionFilter & (
  | { kind: 'competitions'; count: number }
  | { kind: 'reach'; stage: CompetitionFinishStage; count: number }
  | { kind: 'champion'; count: number }
  | { kind: 'points'; value: number }
  | { kind: 'distinct_difficulties'; value: number }
  | { kind: 'distinct_days'; value: number }
);

export interface SeasonMissionDefinition {
  id: string;
  kind: SeasonMissionKind;
  /** Daily missions draw one of each group, so a day never repeats the same kind of goal. */
  group: 'play' | 'far' | 'challenge' | 'weekly';
  title: string;
  description: string;
  xp: number;
  rule: SeasonMissionRule;
  /** Needs an online competition (a weekly board always has at least one). */
  online: boolean;
}

const daily = (id: string, group: 'play' | 'far' | 'challenge', title: string, description: string, rule: SeasonMissionRule): SeasonMissionDefinition =>
  ({ id, kind: 'daily', group, title, description, xp: DAILY_MISSION_XP, rule, online: rule.mode === 'online' });
const weekly = (id: string, title: string, description: string, rule: SeasonMissionRule): SeasonMissionDefinition =>
  ({ id, kind: 'weekly', group: 'weekly', title, description, xp: WEEKLY_MISSION_XP, rule, online: rule.mode === 'online' });

// Every goal asks for at least two competitions (and more than 100 points, the most one competition pays), so
// a single title never closes a whole board. A test keeps it that way.
export const DAILY_SEASON_MISSIONS: readonly SeasonMissionDefinition[] = [
  // Jogar
  daily('d_play_3', 'play', 'Em campo', 'Concluir 3 competições.', { kind: 'competitions', count: 3 }),
  daily('d_play_2', 'play', 'Primeiros jogos', 'Concluir 2 competições.', { kind: 'competitions', count: 2 }),
  daily('d_play_legend_2', 'play', 'Nível alto', 'Concluir 2 competições no Lendário ou acima.', { kind: 'competitions', count: 2, minDifficulty: 'legendary' }),
  daily('d_play_silver_3', 'play', 'Sequência de prata', 'Concluir 3 competições no Prata ou acima.', { kind: 'competitions', count: 3, minDifficulty: 'silver' }),
  daily('d_play_gold_3', 'play', 'Mão pesada', 'Concluir 3 competições no Ouro ou acima.', { kind: 'competitions', count: 3, minDifficulty: 'gold' }),
  daily('d_play_solo_3', 'play', 'Treino solo', 'Concluir 3 competições no modo solo.', { kind: 'competitions', count: 3, mode: 'solo' }),
  daily('d_play_silver_4', 'play', 'Rodada dupla', 'Concluir 4 competições no Prata ou acima.', { kind: 'competitions', count: 4, minDifficulty: 'silver' }),
  daily('d_play_immortal_2', 'play', 'Sem medo', 'Concluir 2 competições no Imortal.', { kind: 'competitions', count: 2, minDifficulty: 'immortal' }),
  daily('d_play_gold_2', 'play', 'Ritmo de ouro', 'Concluir 2 competições no Ouro ou acima.', { kind: 'competitions', count: 2, minDifficulty: 'gold' }),
  // Ir longe
  daily('d_reach_sf_gold_2', 'far', 'Reta final', 'Chegar às semifinais ou além 2 vezes no Ouro ou acima.', { kind: 'reach', stage: 'semifinalist', count: 2, minDifficulty: 'gold' }),
  daily('d_reach_final_2', 'far', 'Decisão', 'Chegar à final (vice ou campeão) 2 vezes em qualquer dificuldade.', { kind: 'reach', stage: 'runnerUp', count: 2 }),
  daily('d_reach_qf_legend_2', 'far', 'Mata-mata duro', 'Chegar às quartas ou além 2 vezes no Lendário ou acima.', { kind: 'reach', stage: 'quarterfinalist', count: 2, minDifficulty: 'legendary' }),
  daily('d_reach_qf_3', 'far', 'Sempre nas quartas', 'Chegar às quartas ou além 3 vezes.', { kind: 'reach', stage: 'quarterfinalist', count: 3 }),
  daily('d_reach_sf_silver_3', 'far', 'Três semifinais', 'Chegar às semifinais ou além 3 vezes no Prata ou acima.', { kind: 'reach', stage: 'semifinalist', count: 3, minDifficulty: 'silver' }),
  daily('d_reach_sf_2', 'far', 'Entre os quatro', 'Chegar às semifinais ou além 2 vezes.', { kind: 'reach', stage: 'semifinalist', count: 2 }),
  daily('d_reach_sf_legend_2', 'far', 'Elite', 'Chegar às semifinais ou além 2 vezes no Lendário ou acima.', { kind: 'reach', stage: 'semifinalist', count: 2, minDifficulty: 'legendary' }),
  daily('d_reach_r16_gold_3', 'far', 'Passar de fase', 'Chegar às oitavas ou além 3 vezes no Ouro ou acima.', { kind: 'reach', stage: 'roundOf16', count: 3, minDifficulty: 'gold' }),
  daily('d_reach_final_gold_2', 'far', 'Duas decisões', 'Chegar à final 2 vezes no Ouro ou acima.', { kind: 'reach', stage: 'runnerUp', count: 2, minDifficulty: 'gold' }),
  // Desafio
  daily('d_points_150', 'challenge', 'Pontuar', 'Somar 150 pontos de competição no dia.', { kind: 'points', value: 150 }),
  daily('d_play_4', 'challenge', 'Maratona', 'Concluir 4 competições.', { kind: 'competitions', count: 4 }),
  daily('d_champion_2', 'challenge', 'Duas taças', 'Ser campeão 2 vezes no Prata ou acima.', { kind: 'champion', count: 2, minDifficulty: 'silver' }),
  daily('d_points_200', 'challenge', 'Placar alto', 'Somar 200 pontos de competição no dia.', { kind: 'points', value: 200 }),
  daily('d_champion_gold_2', 'challenge', 'Dobradinha de ouro', 'Ser campeão 2 vezes no Ouro ou acima.', { kind: 'champion', count: 2, minDifficulty: 'gold' }),
  daily('d_points_120', 'challenge', 'Somar pontos', 'Somar 120 pontos de competição no dia.', { kind: 'points', value: 120 }),
  daily('d_play_5', 'challenge', 'Dia de jogo', 'Concluir 5 competições.', { kind: 'competitions', count: 5 }),
  daily('d_champion_any_2', 'challenge', 'Duas conquistas', 'Ser campeão 2 vezes em qualquer dificuldade.', { kind: 'champion', count: 2 }),
  daily('d_points_legend_130', 'challenge', 'Peso pesado', 'Somar 130 pontos de competição no Lendário ou acima.', { kind: 'points', value: 130, minDifficulty: 'legendary' }),
];

export const WEEKLY_SEASON_MISSIONS: readonly SeasonMissionDefinition[] = [
  weekly('w_play_12', 'Presença', 'Concluir 12 competições.', { kind: 'competitions', count: 12 }),
  weekly('w_play_20', 'Semana cheia', 'Concluir 20 competições.', { kind: 'competitions', count: 20 }),
  weekly('w_online_6', 'Em sala', 'Concluir 6 competições online.', { kind: 'competitions', count: 6, mode: 'online' }),
  weekly('w_online_10', 'Casa lotada', 'Concluir 10 competições online.', { kind: 'competitions', count: 10, mode: 'online' }),
  weekly('w_solo_10', 'Treino pesado', 'Concluir 10 competições no modo solo.', { kind: 'competitions', count: 10, mode: 'solo' }),
  weekly('w_gold_8', 'Nível de ouro', 'Concluir 8 competições no Ouro ou acima.', { kind: 'competitions', count: 8, minDifficulty: 'gold' }),
  weekly('w_legend_6', 'Lendas em campo', 'Concluir 6 competições no Lendário ou acima.', { kind: 'competitions', count: 6, minDifficulty: 'legendary' }),
  weekly('w_immortal_4', 'Imortais', 'Concluir 4 competições no Imortal.', { kind: 'competitions', count: 4, minDifficulty: 'immortal' }),
  weekly('w_champion_4', 'Tetra da semana', 'Ser campeão 4 vezes no Lendário ou Imortal.', { kind: 'champion', count: 4, minDifficulty: 'legendary' }),
  weekly('w_champion_6_gold', 'Colecionador de taças', 'Ser campeão 6 vezes no Ouro ou acima.', { kind: 'champion', count: 6, minDifficulty: 'gold' }),
  weekly('w_champion_5_silver', 'Penta', 'Ser campeão 5 vezes no Prata ou acima.', { kind: 'champion', count: 5, minDifficulty: 'silver' }),
  weekly('w_final_4', 'Sempre na final', 'Chegar à final 4 vezes no Ouro ou acima.', { kind: 'reach', stage: 'runnerUp', count: 4, minDifficulty: 'gold' }),
  weekly('w_final_6', 'Seis decisões', 'Chegar à final 6 vezes em qualquer dificuldade.', { kind: 'reach', stage: 'runnerUp', count: 6 }),
  weekly('w_sf_8_silver', 'Fixo nas semifinais', 'Chegar às semifinais ou além 8 vezes no Prata ou acima.', { kind: 'reach', stage: 'semifinalist', count: 8, minDifficulty: 'silver' }),
  weekly('w_qf_8_legend', 'Mata-mata de elite', 'Chegar às quartas ou além 8 vezes no Lendário ou acima.', { kind: 'reach', stage: 'quarterfinalist', count: 8, minDifficulty: 'legendary' }),
  weekly('w_online_champion_4', 'Taça em sala', 'Ser campeão online 4 vezes no Ouro ou acima.', { kind: 'champion', count: 4, mode: 'online', minDifficulty: 'gold' }),
  weekly('w_online_final_5', 'Finais em sala', 'Chegar à final 5 vezes no modo online.', { kind: 'reach', stage: 'runnerUp', count: 5, mode: 'online' }),
  weekly('w_points_600', 'Pontuação', 'Somar 600 pontos de competição na semana.', { kind: 'points', value: 600 }),
  weekly('w_points_900', 'Placar da semana', 'Somar 900 pontos de competição na semana.', { kind: 'points', value: 900 }),
  weekly('w_points_online_400', 'Pontos em sala', 'Somar 400 pontos de competição no online.', { kind: 'points', value: 400, mode: 'online' }),
  weekly('w_points_legend_500', 'Pontos de elite', 'Somar 500 pontos de competição no Lendário ou acima.', { kind: 'points', value: 500, minDifficulty: 'legendary' }),
  weekly('w_difficulties_4', 'Todos os níveis', 'Concluir competições em 4 dificuldades diferentes.', { kind: 'distinct_difficulties', value: 4 }),
  weekly('w_difficulties_5', 'Escada completa', 'Concluir competições nas 5 dificuldades.', { kind: 'distinct_difficulties', value: 5 }),
  weekly('w_days_6', 'Rotina', 'Jogar em 6 dias diferentes da semana.', { kind: 'distinct_days', value: 6 }),
  weekly('w_days_7', 'Sem folga', 'Jogar em todos os 7 dias da semana.', { kind: 'distinct_days', value: 7 }),
  weekly('w_days_5_gold', 'Ouro todo dia', 'Jogar em 5 dias diferentes no Ouro ou acima.', { kind: 'distinct_days', value: 5, minDifficulty: 'gold' }),
  weekly('w_online_days_4', 'Frequentador', 'Jogar online em 4 dias diferentes.', { kind: 'distinct_days', value: 4, mode: 'online' }),
];

export const SEASON_MISSION_BY_ID: ReadonlyMap<string, SeasonMissionDefinition> =
  new Map([...DAILY_SEASON_MISSIONS, ...WEEKLY_SEASON_MISSIONS].map(mission => [mission.id, mission]));

// ── Periods ──

export interface MissionPeriod {
  kind: SeasonMissionKind;
  /** Unique per period: `YYYY-MM-DD` for a day, `<season>:w<n>` for a week. */
  key: string;
  start: number;
  /** Exclusive. A day never crosses its season's end, nor does a week. */
  end: number;
}

function saoPauloDayStart(timeMs: number): number {
  return Math.floor((timeMs - SAO_PAULO_OFFSET_MS) / DAY_MS) * DAY_MS + SAO_PAULO_OFFSET_MS;
}

/** The São Paulo calendar day of a timestamp, as `YYYY-MM-DD`. */
export function saoPauloDateKey(timeMs: number): string {
  return new Date(timeMs - SAO_PAULO_OFFSET_MS).toISOString().slice(0, 10);
}

export function dailyMissionPeriod(season: number, now: number): MissionPeriod {
  const bounds = seasonBounds(season);
  const dayStart = saoPauloDayStart(now);
  return { kind: 'daily', key: saoPauloDateKey(dayStart), start: Math.max(dayStart, bounds.start), end: Math.min(dayStart + DAY_MS, bounds.end) };
}

/** Weeks are 7-day blocks counted from the season's start, so the last one can be shorter. */
export function weeklyMissionPeriod(season: number, now: number): MissionPeriod {
  const bounds = seasonBounds(season);
  const index = Math.max(0, Math.floor((now - bounds.start) / SEASON_WEEK_MS));
  const start = bounds.start + index * SEASON_WEEK_MS;
  return { kind: 'weekly', key: `${season}:w${index}`, start, end: Math.min(start + SEASON_WEEK_MS, bounds.end) };
}

// ── Draw ──

function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

function seededRandom(seed: string): () => number {
  let state = hashString(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One mission of each group, the same for every account on a given day.
 * The Imortal track adds two extra missions from the rest of the pool (the same ones for every Imortal account).
 */
export function dailyMissionsForKey(key: string, premium = false): SeasonMissionDefinition[] {
  const picked = (['play', 'far', 'challenge'] as const).map(group => {
    const options = DAILY_SEASON_MISSIONS.filter(mission => mission.group === group);
    return options[Math.floor(seededRandom(`${key}:${group}`)() * options.length)]!;
  });
  if (!premium) return picked;
  const rest = DAILY_SEASON_MISSIONS.filter(mission => !picked.includes(mission));
  const random = seededRandom(`${key}:premium`);
  for (let i = 0; i < PREMIUM_EXTRA_DAILY; i += 1) picked.push(rest.splice(Math.floor(random() * rest.length), 1)[0]!);
  return picked;
}

/**
 * Three of the pool, the same for every account in a given week, and at least one needs the online mode.
 * The Imortal track adds a fourth one.
 */
export function weeklyMissionsForKey(key: string, premium = false): SeasonMissionDefinition[] {
  const random = seededRandom(`${key}:weekly`);
  const order = [...WEEKLY_SEASON_MISSIONS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const picked = order.slice(0, 3);
  if (!picked.some(mission => mission.online)) picked[2] = order.find(mission => mission.online)!;
  if (premium) picked.push(order.find(mission => !picked.includes(mission))!);
  return picked;
}

export function missionsForPeriod(period: MissionPeriod, premium = false): SeasonMissionDefinition[] {
  return period.kind === 'daily' ? dailyMissionsForKey(period.key, premium) : weeklyMissionsForKey(period.key, premium);
}

// ── Evaluation ──

/** The part of a stored competition that the missions read. */
export interface SeasonMissionRow {
  mode: 'solo' | 'online';
  difficultyId: string;
  /** Null for a legacy record whose stage is unknown. */
  finishStage: CompetitionFinishStage | null;
  champion: boolean;
  points: number;
  completedAt: number;
  /**
   * Competição em Dobro: how many competitions this one counts as for "complete competitions" missions (1 when none).
   * A future mission that counts goals or wins must also multiply by the Gols and Vitórias em Dobro weights
   * (`$.amulets.goals` and `$.amulets.wins` of the saved report, read in `server/season-pass.ts`).
   */
  weight?: number;
}

export interface SeasonMissionProgress {
  progress: number;
  target: number;
  done: boolean;
}

function difficultyRank(id: string): number {
  return (RANKED_DIFFICULTY_IDS as readonly string[]).indexOf(id);
}

function stageRank(stage: CompetitionFinishStage): number {
  return COMPETITION_FINISH_STAGES.indexOf(stage);
}

function matchesFilter(row: SeasonMissionRow, rule: MissionFilter): boolean {
  if (difficultyRank(row.difficultyId) < 0) return false;
  if (rule.mode && row.mode !== rule.mode) return false;
  return !rule.minDifficulty || difficultyRank(row.difficultyId) >= difficultyRank(rule.minDifficulty);
}

/** Progress of one mission over the competitions completed inside its period. Progress stops at the target. */
export function evaluateSeasonMission(definition: SeasonMissionDefinition, rows: readonly SeasonMissionRow[], period: Pick<MissionPeriod, 'start' | 'end'>): SeasonMissionProgress {
  const rule = definition.rule;
  const inPeriod = rows.filter(row => row.completedAt >= period.start && row.completedAt < period.end && matchesFilter(row, rule));
  let count: number;
  let target: number;
  switch (rule.kind) {
    case 'competitions':
      count = inPeriod.reduce((sum, row) => sum + (row.weight ?? 1), 0);
      target = rule.count;
      break;
    case 'reach':
      count = inPeriod.filter(row => (row.champion ? 0 : row.finishStage === null ? Infinity : stageRank(row.finishStage)) <= stageRank(rule.stage)).length;
      target = rule.count;
      break;
    case 'champion':
      count = inPeriod.filter(row => row.champion).length;
      target = rule.count;
      break;
    case 'points':
      count = inPeriod.reduce((sum, row) => sum + Math.max(0, row.points), 0);
      target = rule.value;
      break;
    case 'distinct_difficulties':
      count = new Set(inPeriod.map(row => row.difficultyId)).size;
      target = rule.value;
      break;
    case 'distinct_days':
      count = new Set(inPeriod.map(row => saoPauloDateKey(row.completedAt))).size;
      target = rule.value;
      break;
  }
  return { progress: Math.min(count, target), target, done: count >= target };
}

// ── Board and XP ──

export interface SeasonMissionStatus extends SeasonMissionProgress {
  mission: SeasonMissionDefinition;
  /** An extra mission that only the Imortal track has. */
  extra: boolean;
}

export interface SeasonMissionBoardPart {
  period: MissionPeriod;
  missions: SeasonMissionStatus[];
}

function boardPart(period: MissionPeriod, rows: readonly SeasonMissionRow[], premium: boolean): SeasonMissionBoardPart {
  const base = missionsForPeriod(period).length;
  return {
    period,
    missions: missionsForPeriod(period, premium).map((mission, index) => ({ mission, extra: index >= base, ...evaluateSeasonMission(mission, rows, period) })),
  };
}

/** Today's and this week's missions with their progress (for a season that is over, its last day and week). */
export function seasonMissionBoard(season: number, rows: readonly SeasonMissionRow[], now: number, premium = false): { daily: SeasonMissionBoardPart; weekly: SeasonMissionBoardPart } {
  const bounds = seasonBounds(season);
  const at = Math.min(Math.max(now, bounds.start), bounds.end - 1);
  return { daily: boardPart(dailyMissionPeriod(season, at), rows, premium), weekly: boardPart(weeklyMissionPeriod(season, at), rows, premium) };
}

/**
 * Season XP, derived from the history alone: the missions every past and current day or week drew,
 * counted when done. There is no claim to forget, and a lost mission board cannot lose XP.
 * The catalogue and the draw must not change while a season runs.
 * With the Imortal track, the extra missions of every past day and week count too, so buying it mid-season is not a loss.
 */
export function seasonMissionXp(season: number, rows: readonly SeasonMissionRow[], now: number, premium = false): number {
  if (season < SEASON_MISSIONS_FIRST_SEASON) return 0;
  const bounds = seasonBounds(season);
  const last = Math.min(now, bounds.end - 1);
  let xp = 0;
  for (let t = bounds.start; t <= last; t += DAY_MS) {
    xp += boardPart(dailyMissionPeriod(season, t), rows, premium).missions.filter(status => status.done).reduce((sum, status) => sum + status.mission.xp, 0);
  }
  for (let t = bounds.start; t <= last; t += SEASON_WEEK_MS) {
    xp += boardPart(weeklyMissionPeriod(season, t), rows, premium).missions.filter(status => status.done).reduce((sum, status) => sum + status.mission.xp, 0);
  }
  return xp;
}
