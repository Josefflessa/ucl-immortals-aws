// How hard the bots are, and how that grows through a campaign.
//
// A difficulty level sets two things: how good the bots are when the competition opens, and how much
// better they get by the final. The player's team grows along the way (new cards, traits that evolve,
// reinforcements), so the opposition grows too: the start is not a wall and the end is not a stroll.
//
// "Progress" runs from 0 (first round) to 1 (the final). Every round of the league counts one step and
// every knockout round one and a half, so the league warms up slowly and the knockout tightens fast,
// like a real competition where the survivors are the best sides.

import type { CompetitionFormat } from '../competition';
import type { Team } from './teamModel';
import type { Player } from '../gameData';

const LEAGUE_ROUND_WEIGHT = 1;
const KNOCKOUT_ROUND_WEIGHT = 1.6;

/** The bot strengths of the five levels (Bronze to Imortal): the stops the curves below are read at. */
const LEVEL_STRENGTHS = [0.45, 0.62, 0.75, 0.88, 0.97] as const;

/** Bot strength multiplier at the first round and at the final, per level. */
const MULTIPLIER_START = [1.00, 1.04, 1.08, 1.12, 1.16] as const;
const MULTIPLIER_END = [1.20, 1.30, 1.40, 1.50, 1.60] as const;

function atLevel(table: readonly number[], strength: number): number {
  if (strength <= LEVEL_STRENGTHS[0]) return table[0];
  for (let i = 0; i < LEVEL_STRENGTHS.length - 1; i++) {
    if (strength <= LEVEL_STRENGTHS[i + 1]) {
      const u = (strength - LEVEL_STRENGTHS[i]) / (LEVEL_STRENGTHS[i + 1] - LEVEL_STRENGTHS[i]);
      return table[i] + (table[i + 1] - table[i]) * u;
    }
  }
  return table[table.length - 1];
}

/** How a bot's strength grows through the campaign. 'standard' is the official curve (Modo Personalizado picks the others). */
export const BOT_GROWTH_IDS = ['flat', 'late', 'standard', 'early'] as const;
export type BotGrowth = (typeof BOT_GROWTH_IDS)[number];

/** Reshapes the point of the campaign for a growth style: flat stays at the opening strength, late holds back until the knockout, early gets strong fast. Every style stays inside the official curve. */
export function shapeCampaignProgress(progress: number, growth: BotGrowth | undefined): number {
  const p = Math.max(0, Math.min(1, progress));
  switch (growth) {
    case 'flat': return 0;
    case 'late': return p * p;
    case 'early': return Math.sqrt(p);
    default: return p;
  }
}

/** Custom opening/final strength percentages (Modo Personalizado). Omitted fields fall back to the difficulty's official curve. */
export interface BotStrengthCurve {
  startPct?: number;
  endPct?: number;
}

/** Official opening and final strength percentages for a difficulty index (0 = Bronze .. 4 = Imortal). */
export function botDefaultCurvePercents(levelIndex: number): { startPct: number; endPct: number } {
  const i = Math.max(0, Math.min(LEVEL_STRENGTHS.length - 1, levelIndex));
  return { startPct: Math.round(MULTIPLIER_START[i] * 100), endPct: Math.round(MULTIPLIER_END[i] * 100) };
}

/** The multiplier on a bot's strength at a point of the campaign (0 = first round, 1 = the final). */
export function botStrengthMultiplier(botStrength: number, progress = 0, custom?: BotStrengthCurve): number {
  const p = Math.max(0, Math.min(1, progress));
  const start = custom?.startPct !== undefined ? custom.startPct / 100 : atLevel(MULTIPLIER_START, botStrength);
  const end = custom?.endPct !== undefined ? custom.endPct / 100 : atLevel(MULTIPLIER_END, botStrength);
  return Math.round((start + (end - start) * p) * 100) / 100;
}

/** The bots' squad when a competition opens, per level: average overall of the starting XI and team chemistry (sampled from `generateBotTeam`; the test keeps it honest). */
export const BOT_SQUAD_PROFILE = [
  { overall: 79, chemistry: 31 },
  { overall: 80, chemistry: 34 },
  { overall: 82, chemistry: 41 },
  { overall: 85, chemistry: 48 },
  { overall: 87, chemistry: 58 },
] as const;

/** What a level shows before choosing it: the squad at the start, and the evolution that stretches it to the final. */
export function botLevelSummary(levelIndex: number) {
  const { overall, chemistry } = BOT_SQUAD_PROFILE[levelIndex];
  const strength = LEVEL_STRENGTHS[levelIndex];
  const startPercent = Math.round(botStrengthMultiplier(strength, 0) * 100);
  const endPercent = Math.round(botStrengthMultiplier(strength, 1) * 100);
  return { chemistry, startPercent, endPercent, startOverall: Math.round(overall * startPercent / 100), endOverall: Math.round(overall * endPercent / 100) };
}

/** How many knockout rounds a format plays (24 teams: playoff, round of 16, quarters, semis, final). */
export function knockoutRoundCount(format: CompetitionFormat): number {
  if (format.id === 'league') return 0;
  const entrants = format.id === 'knockout' ? format.teamCount : format.qualifiedTeams;
  return entrants >= 2 ? Math.ceil(Math.log2(entrants)) : 0;
}

/** How many rounds of league (or of the group stage) come before the knockout. */
export function leagueStageCount(format: CompetitionFormat): number {
  if (format.id === 'knockout') return 0;
  return format.id === 'groups_knockout' ? format.groupRounds || format.leagueRounds : format.leagueRounds;
}

export type CampaignStage =
  | { phase: 'league'; round: number }
  /** `fromFinal`: 0 for the final, 1 for the semis, 2 for the quarters, and so on back. */
  | { phase: 'knockout'; fromFinal: number };

/** 0 at the first round of the competition, 1 at the final. */
export function campaignProgress(format: CompetitionFormat | undefined, stage: CampaignStage): number {
  if (!format) return 0;
  const leagueRounds = Math.max(0, leagueStageCount(format));
  const knockoutRounds = knockoutRoundCount(format);
  const total = leagueRounds * LEAGUE_ROUND_WEIGHT + knockoutRounds * KNOCKOUT_ROUND_WEIGHT;
  // The last stage is where the curve ends: what counts is the weight of everything before it.
  const span = total - (knockoutRounds > 0 ? KNOCKOUT_ROUND_WEIGHT : LEAGUE_ROUND_WEIGHT);
  if (span <= 0) return 0;
  let before: number;
  if (stage.phase === 'league') {
    before = (Math.max(1, Math.min(leagueRounds || 1, stage.round)) - 1) * LEAGUE_ROUND_WEIGHT;
  } else {
    const index = Math.max(0, knockoutRounds - 1 - Math.max(0, stage.fromFinal));
    before = leagueRounds * LEAGUE_ROUND_WEIGHT + index * KNOCKOUT_ROUND_WEIGHT;
  }
  return Math.max(0, Math.min(1, before / span));
}

/** How far a knockout round is from the final (the bracket names its rounds). */
export function roundsFromFinal(round: string): number {
  switch (round) {
    case 'final': return 0;
    case 'semis': case 'semiFinals': case 'semi': return 1;
    case 'quarters': case 'quarterFinals': return 2;
    case 'round16': return 3;
    default: return 4; // playoffs
  }
}

const BOT_STATS = ['overall', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'vision', 'composure'] as const;

/** Aplica a evolução sobre os valores originais, mesmo quando a carta já foi projetada para outra fase. */
export function withBotEvolution<T extends Player>(player: T, percent: number): T {
  const base = player.botBaseStats ?? Object.fromEntries(BOT_STATS.map(key => [key, player[key]])) as NonNullable<Player['botBaseStats']>;
  const values = Object.fromEntries(BOT_STATS.map(key => [key, Math.round(base[key] * percent / 100)]));
  return { ...player, ...values, botBaseStats: base, botEvolutionPercent: percent };
}

/** A cópia do bot recebe os atributos da fase sem alterar o elenco salvo. */
export function withCampaignProgress<T extends Team>(team: T, progress: number): T {
  if (!team.isBot || team.botStrength === undefined) return team;
  const custom = team.botStartPct !== undefined || team.botEndPct !== undefined
    ? { startPct: team.botStartPct, endPct: team.botEndPct }
    : undefined;
  const percent = Math.round(botStrengthMultiplier(team.botStrength, shapeCampaignProgress(progress, team.botGrowth), custom) * 100);
  if (team.campaignProgress === progress && team.players.every(player => player.botEvolutionPercent === percent && player.botBaseStats)) return team;
  return { ...team, campaignProgress: progress, players: team.players.map(player => withBotEvolution(player, percent)) };
}
