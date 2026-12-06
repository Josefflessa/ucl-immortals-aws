// Edição segura do formato no Modo Personalizado: a tela só oferece combinações que o jogo aceita, e depois de cada
// mudança `reshapeFormat` ajusta o que depende dela. A validação do servidor continua sendo a palavra final.
import {
  MAX_COMPETITION_TEAMS, MIN_COMPETITION_TEAMS, MIN_QUALIFIED_TEAMS, createCompetitionFormat, reinforcementWindowLimit,
  type CompetitionFormat, type ReinforcementMode,
} from '../competition';

const range = (from: number, to: number, step = 1) => Array.from({ length: Math.max(0, Math.floor((to - from) / step) + 1) }, (_, i) => from + i * step);

export function teamCountOptions(format: CompetitionFormat): number[] {
  if (format.id === 'knockout') return [4, 8, 16, 32];
  if (format.id === 'league_knockout') return range(MIN_QUALIFIED_TEAMS, MAX_COMPETITION_TEAMS, 2);
  return range(MIN_COMPETITION_TEAMS, MAX_COMPETITION_TEAMS, 2);
}

/** Grupos que fecham 16 classificados e têm times pares. */
export interface GroupLayout { groupCount: number; teamsPerGroup: number; qualifiedPerGroup: number }
export const GROUP_LAYOUTS: GroupLayout[] = [2, 4, 8].flatMap(groupCount => {
  const qualifiedPerGroup = 16 / groupCount;
  return range(2, 8, 2)
    .filter(teamsPerGroup => teamsPerGroup >= Math.max(qualifiedPerGroup, 4) && groupCount * teamsPerGroup <= MAX_COMPETITION_TEAMS)
    .map(teamsPerGroup => ({ groupCount, teamsPerGroup, qualifiedPerGroup }));
});

export function reinforcementModes(format: CompetitionFormat): ReinforcementMode[] {
  if (format.id === 'league') return ['off', 'round'];
  if (format.id === 'knockout') return ['off', 'stage'];
  return ['off', 'round', 'stage', 'round_and_stage'];
}

/** Devolve um formato coerente a partir do que a pessoa mexeu. Nunca inventa valor fora do que o jogo aceita. */
export function reshapeFormat(input: CompetitionFormat): CompetitionFormat {
  const f: CompetitionFormat = JSON.parse(JSON.stringify(input));
  const teams = teamCountOptions(f);
  if (f.id === 'groups_knockout') {
    const layout = GROUP_LAYOUTS.find(l => l.groupCount === f.groupCount && l.teamsPerGroup === f.teamsPerGroup)
      ?? GROUP_LAYOUTS.find(l => l.groupCount === 8 && l.teamsPerGroup === 4)!;
    Object.assign(f, layout, { teamCount: layout.groupCount * layout.teamsPerGroup, qualifiedTeams: 16 });
    f.groupRounds = Math.min(Math.max(1, f.groupRounds), (layout.teamsPerGroup - 1) * 2);
    f.leagueRounds = f.groupRounds;
  } else {
    f.teamCount = teams.includes(f.teamCount)
      ? f.teamCount
      : teams.reduce((best, n) => (Math.abs(n - f.teamCount) < Math.abs(best - f.teamCount) ? n : best), teams[0]);
    if (f.id === 'league') {
      f.leagueRounds = f.leagueLegs * (f.teamCount - 1);
      f.qualifiedTeams = 0;
    } else if (f.id === 'league_knockout') {
      f.leagueRounds = Math.min(Math.max(1, f.leagueRounds), f.teamCount - 1);
      f.qualifiedTeams = Math.min(Math.max(MIN_QUALIFIED_TEAMS, f.qualifiedTeams), Math.min(24, f.teamCount));
    } else {
      f.qualifiedTeams = f.teamCount;
    }
  }
  if (f.id === 'league') {
    f.knockoutLegs = 1;
    f.finalSingleLeg = true;
    f.rewards.knockoutPointsEnabled = false;
  }
  const rewards = f.rewards;
  if (!reinforcementModes(f).includes(rewards.reinforcement)) rewards.reinforcement = reinforcementModes(f)[1];
  const limit = reinforcementWindowLimit(f);
  rewards.reinforcementUntilRound = rewards.reinforcement === 'off' || rewards.reinforcementUntilRound === null
    ? null
    : Math.min(Math.max(1, rewards.reinforcementUntilRound), limit);
  // As fases são numeradas playoff 1, oitavas 2, quartas 3 e semifinal 4. Sem playoff, o 1 nunca acontece.
  if (rewards.reinforcement === 'stage' && f.id !== 'knockout' && rewards.reinforcementUntilRound === 1 && !(f.id === 'league_knockout' && f.qualifiedTeams > 16)) rewards.reinforcementUntilRound = 2;
  return f;
}

/** Trocar o tipo parte do formato oficial daquele tipo, mantendo as recompensas escolhidas. */
export function switchFormatKind(current: CompetitionFormat, id: CompetitionFormat['id']): CompetitionFormat {
  if (current.id === id) return current;
  const next = createCompetitionFormat(id);
  return reshapeFormat({
    ...next,
    rewards: {
      ...next.rewards,
      points: { ...current.rewards.points },
      pointsEnabled: current.rewards.pointsEnabled,
      reinforcementOptions: current.rewards.reinforcementOptions,
    },
  });
}
