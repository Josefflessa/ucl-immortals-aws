// How the competition hub is organised on a phone. The hub has nine screens (`HubTab`); on a phone they are
// grouped under five destinations of a bottom bar, and the groups with more than one screen get a row of
// segments under the header. Pure rules, so the grouping can be tested without drawing anything.

export type HubTab = 'standings' | 'fixtures' | 'bracket' | 'results' | 'squad' | 'scorers' | 'shop' | 'market' | 'missions';
export type HubGroup = 'round' | 'table' | 'club' | 'shop' | 'more';

export interface HubFormat {
  /** The competition is (or has reached) the knockout stage. */
  isKnockout: boolean;
  /** A knockout competition that came out of a league or group phase, so it still has a table. */
  hasLeagueClassification: boolean;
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
  missions: 'round', // opened from the banner on the round screen, not from a tab
  scorers: 'more',
  results: 'more',
};

export function hubGroupOf(tab: HubTab): HubGroup {
  return GROUP_OF[tab];
}

/** The destinations of the bottom bar, in order. */
export function hubNavItems({ isKnockout }: HubFormat): HubNavItem[] {
  return [
    { id: 'round', label: isKnockout ? 'Confrontos' : 'Rodada' },
    { id: 'table', label: isKnockout ? 'Chave' : 'Tabela' },
    { id: 'club', label: 'Clube' },
    { id: 'shop', label: 'Mercado' },
    { id: 'more', label: 'Mais' },
  ];
}

/** The screens inside a group. One screen means no row of segments. */
export function hubGroupSegments(group: HubGroup, { isKnockout, hasLeagueClassification }: HubFormat): HubSegment[] {
  switch (group) {
    case 'round': return [{ id: 'fixtures', label: isKnockout ? 'Confrontos' : 'Rodada' }];
    case 'table': return [isKnockout && !hasLeagueClassification ? { id: 'bracket', label: 'Chaveamento' } : { id: 'standings', label: 'Classificação' }];
    case 'club': return [{ id: 'squad', label: 'Meu clube' }];
    case 'shop': return [{ id: 'shop', label: 'Loja' }, { id: 'market', label: 'Transferências' }];
    case 'more': return [{ id: 'scorers', label: 'Estatísticas' }, { id: 'results', label: 'Histórico' }];
  }
}

/** The screen a destination opens first. */
export function hubGroupEntry(group: HubGroup, format: HubFormat): HubTab {
  return hubGroupSegments(group, format)[0].id;
}
