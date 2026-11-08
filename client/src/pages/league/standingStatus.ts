// Where the player's club stands against the qualification zones, in one sentence and one tone. Shared by the
// summary card (desktop) and the standing strip of the round screen (phone), so both say the same thing.
export interface StandingStatusInput {
  isLeagueOnly: boolean;
  isGroupStage: boolean;
  groupQualified: boolean;
  directQual: boolean;
  playoffQual: boolean;
  playerGroupLabel?: string | null;
  directTeams: number;
  qualifiedTeams: number;
}

export function standingStatus(input: StandingStatusInput): { text: string; tone: 'success' | 'info' | 'danger' } {
  const { isLeagueOnly, isGroupStage, groupQualified, directQual, playoffQual, playerGroupLabel, directTeams, qualifiedTeams } = input;
  const good = isLeagueOnly || groupQualified || directQual;
  const tone = good ? 'success' : playoffQual ? 'info' : 'danger';
  const text = isLeagueOnly
    ? 'Competição decidida pela tabela'
    : isGroupStage
      ? groupQualified ? `Classificado pelo grupo ${playerGroupLabel ?? ''}` : 'Fora da zona de classificação do grupo'
      : directQual
        ? `Classificação direta às oitavas (top ${directTeams})`
        : playoffQual
          ? `Zona de playoff (${directTeams + 1}º a ${qualifiedTeams}º)`
          : `Fora da zona de classificação (top ${qualifiedTeams})`;
  return { text, tone };
}
