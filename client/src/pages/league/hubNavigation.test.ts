import { describe, it, expect } from 'vitest';
import { hubGroupEntry, hubGroupOf, hubGroupSegments, hubNavItems, type HubTab } from './hubNavigation';

const LEAGUE = { isKnockout: false, hasLeagueClassification: false };
const KNOCKOUT_AFTER_LEAGUE = { isKnockout: true, hasLeagueClassification: true };
const KNOCKOUT_ONLY = { isKnockout: true, hasLeagueClassification: false };

const ALL_TABS: HubTab[] = ['standings', 'fixtures', 'bracket', 'results', 'squad', 'scorers', 'shop', 'market', 'missions'];

describe('hub navigation on a phone', () => {
  it('puts every screen of the hub under one of the five destinations', () => {
    const ids = hubNavItems(LEAGUE).map(item => item.id);
    expect(ids).toEqual(['round', 'table', 'club', 'shop', 'stats']);
    for (const tab of ALL_TABS) expect(ids).toContain(hubGroupOf(tab));
  });

  it('every screen can be reached from its group', () => {
    for (const format of [LEAGUE, KNOCKOUT_AFTER_LEAGUE, KNOCKOUT_ONLY]) {
      const reachable = new Set<HubTab>();
      for (const item of hubNavItems(format)) hubGroupSegments(item.id, format).forEach(segment => reachable.add(segment.id));
      // The bracket is a screen of its own only when there is no table; otherwise it is a sub-view of the table.
      // Missions are opened from the banner on the round screen, not from a segment.
      const expected = ALL_TABS.filter(tab => tab !== 'missions' && tab !== (format.hasLeagueClassification || !format.isKnockout ? 'bracket' : 'standings'));
      for (const tab of expected) expect(reachable.has(tab)).toBe(true);
    }
  });

  it('a destination opens the first screen of its group, and that screen belongs to the group', () => {
    for (const format of [LEAGUE, KNOCKOUT_AFTER_LEAGUE, KNOCKOUT_ONLY]) {
      for (const item of hubNavItems(format)) expect(hubGroupOf(hubGroupEntry(item.id, format))).toBe(item.id);
    }
  });

  it('shop groups the store and the market; the round holds its history; statistics are a destination of their own', () => {
    expect(hubGroupSegments('shop', LEAGUE).map(segment => segment.id)).toEqual(['shop', 'market']);
    // The second screen says what it holds: only selling alone, selling and swapping in a room.
    expect(hubGroupSegments('shop', LEAGUE)[1].label).toBe('Vender jogadores');
    expect(hubGroupSegments('shop', { ...LEAGUE, online: true })[1].label).toBe('Vender e trocar');
    expect(hubGroupSegments('round', LEAGUE).map(segment => segment.id)).toEqual(['fixtures', 'results']);
    expect(hubGroupSegments('round', KNOCKOUT_ONLY).map(segment => segment.label)).toEqual(['Confrontos', 'Histórico']);
    expect(hubGroupSegments('stats', LEAGUE).map(segment => segment.id)).toEqual(['scorers']);
    expect(hubNavItems(LEAGUE)[4].label).toBe('Estatísticas');
  });

  it('sem loja e sem venda o destino Mercado some, e com um só dos dois sobra uma tela sem segmentos', () => {
    const none = { ...LEAGUE, areas: { shop: false, sell: false, market: false } };
    expect(hubNavItems(none).map(item => item.id)).toEqual(['round', 'table', 'club', 'stats']);
    expect(hubNavItems({ ...LEAGUE, areas: { shop: true, sell: false, market: false } }).map(item => item.id)).toContain('shop');
    expect(hubGroupSegments('shop', { ...LEAGUE, areas: { shop: false, sell: true, market: true } }).map(segment => segment.id)).toEqual(['market']);
    expect(hubGroupSegments('shop', { ...LEAGUE, areas: { shop: true, sell: false, market: false } }).map(segment => segment.id)).toEqual(['shop']);
    expect(hubGroupSegments('shop', { ...LEAGUE, online: true, areas: { shop: false, sell: false, market: true } })[0].label).toBe('Trocar');
  });

  it('missions belong to the round and are reached from its strip, not from a segment', () => {
    expect(hubGroupOf('missions')).toBe('round');
    for (const format of [LEAGUE, KNOCKOUT_AFTER_LEAGUE, KNOCKOUT_ONLY]) {
      expect(hubGroupSegments('round', format).map(segment => segment.id)).not.toContain('missions');
    }
  });

  it('the history opens from the round, one tap from the bar', () => {
    expect(hubGroupOf('results')).toBe('round');
  });

  it('a knockout with no table shows the bracket instead of the standings', () => {
    expect(hubGroupSegments('table', KNOCKOUT_ONLY).map(segment => segment.id)).toEqual(['bracket']);
    expect(hubNavItems(KNOCKOUT_ONLY)[1].label).toBe('Chave');
    expect(hubGroupSegments('table', KNOCKOUT_AFTER_LEAGUE).map(segment => segment.id)).toEqual(['standings']);
    // In the knockout the destination is the bracket even when the league table still exists (it opens on the bracket).
    expect(hubNavItems(KNOCKOUT_AFTER_LEAGUE)[1].label).toBe('Chave');
    expect(hubNavItems(LEAGUE)[1].label).toBe('Tabela');
  });

  it('the round destination is called Confrontos in the knockout', () => {
    expect(hubNavItems(LEAGUE)[0].label).toBe('Rodada');
    expect(hubNavItems(KNOCKOUT_AFTER_LEAGUE)[0].label).toBe('Confrontos');
  });
});
