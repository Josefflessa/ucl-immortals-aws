export const OPTIMISTIC_ONLINE_EDITS = {
  swap_player_team: ['team'],
  set_match_roles: ['team'],
  set_match_plan: ['team'],
  set_martir_targets: ['team'],
  set_padrinho_target: ['team'],
  set_evolve_point: ['team'],
  set_auto_evolve_attribute: ['team'],
  unlock_player_specialization: ['team'],
  choose_player_specialization: ['team'],
  reset_evolve_points: ['team'],
  upgrade_club_project: ['team', 'points'],
  swap_draft_players: ['draft'],
  dismiss_reinforcement: ['reinforcement'],
  dismiss_mission_resolution: ['missions'],
  trade_select: ['trade'],
} as const;

export type OptimisticField = 'team' | 'points' | 'draft' | 'reinforcement' | 'missions' | 'trade';

/** Keep only the locally edited fields until their commands have terminal replies. */
export class PendingOnlineEdits {
  private readonly ids = new Map<string, readonly OptimisticField[]>();

  start(id: string, event: string): void {
    const fields = OPTIMISTIC_ONLINE_EDITS[event as keyof typeof OPTIMISTIC_ONLINE_EDITS];
    if (fields) this.ids.set(id, fields);
  }
  finish(id: string): boolean { return this.ids.delete(id); }
  clear(): void { this.ids.clear(); }
  has(field: OptimisticField): boolean {
    let found = false;
    this.ids.forEach(fields => { if (fields.includes(field)) found = true; });
    return found;
  }
  get pending(): boolean { return this.ids.size > 0; }
}
