export function isCustomReportReturnToMenu(phase: string, previousPhase: string, previousWasCustom: boolean): boolean {
  return phase === 'menu' && previousPhase === 'report' && previousWasCustom;
}
