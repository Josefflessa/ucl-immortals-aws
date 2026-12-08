// How the competition hub is organised on a phone. The hub has nine screens (`HubTab`); on a phone they are
// grouped under five destinations of a bottom bar, and the groups with more than one screen get a row of
// segments under the header. Pure rules, so the grouping can be tested without drawing anything.

export type HubTab = 'standings' | 'fixtures' | 'bracket' | 'results' | 'squad' | 'scorers' | 'shop' | 'market' | 'missions';
export type HubGroup = 'round' | 'table' | 'club' | 'shop' | 'stats';

export interface HubFormat {
  /** The competition is (or has reached) the knockout stage. */
  isKnockout: boolean;
  /** A knockout competition that came out of a league or group phase, so it still has a table. */
  hasLeagueClassification: boolean;
  /** An online room: the market also lists players for the room and swaps them, not only sells to the bank. */
  online?: boolean;
  /** Áreas que as regras deixam ligadas (Modo Personalizado). Ausente = todas. */
  areas?: { shop: boolean; sell: boolean; market: boolean };
}

export interface HubNavItem {
  id: HubGroup;
  label: string;
}

export interface HubSegment {
  id: HubTab;
  label: string;
}

const GROUP_OF: Record<HubTab, HubGroup> = {
  fixtures: 'round',
  standings: 'table',
  bracket: 'table',
  squad: 'club',
  shop: 'shop',
  market: 'shop',
  missions: 'round', // opened from the missions strip on the round screen, not from a tab or a segment
  scorers: 'stats',
  results: 'round', // the history is the round seen from behind: a segment next to it
};

export function hubGroupOf(tab: HubTab): HubGroup {
  return GROUP_OF[tab];
}

/** The destinations of the bottom bar, in order. */
export function hubNavItems({ isKnockout, areas }: HubFormat): HubNavItem[] {
  return [
    { id: 'round', label: isKnockout ? 'Confrontos' : 'Rodada' },
    { id: 'table', label: isKnockout ? 'Chave' : 'Tabela' },
    { id: 'club', label: 'Clube' },
    ...(!areas || areas.shop || areas.market ? [{ id: 'shop' as const, label: 'Mercado' }] : []),
    { id: 'stats', label: 'Estatísticas' },
  ];
}

/** The screens inside a group. One screen means no row of segments. */
export function hubGroupSegments(group: HubGroup, { isKnockout, hasLeagueClassification, online = false, areas }: HubFormat): HubSegment[] {
  switch (group) {
    case 'round': return [{ id: 'fixtures', label: isKnockout ? 'Confrontos' : 'Rodada' }, { id: 'results', label: 'Histórico' }];
    case 'table': return [isKnockout && !hasLeagueClassification ? { id: 'bracket', label: 'Chaveamento' } : { id: 'standings', label: 'Classificação' }];
    case 'club': return [{ id: 'squad', label: 'Meu clube' }];
    case 'shop': return [
      ...(!areas || areas.shop ? [{ id: 'shop' as const, label: 'Loja' }] : []),
      ...(!areas || areas.market ? [{ id: 'market' as const, label: online ? (!areas || areas.sell ? 'Vender e trocar' : 'Trocar') : 'Vender jogadores' }] : []),
    ];
    case 'stats': return [{ id: 'scorers', label: 'Estatísticas' }];
  }
}

/** The screen a destination opens first. */
export function hubGroupEntry(group: HubGroup, format: HubFormat): HubTab {
  return hubGroupSegments(group, format)[0].id;
}
