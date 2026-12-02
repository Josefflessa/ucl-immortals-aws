import { describe, expect, it } from 'vitest';
import { canonicalClubName } from '@shared/game/crests';
import { PLAYER_CATALOG } from '../../lib/playerCatalog';
import { getCatalogIndex, getCatalogIndexByName, normalizeCatalogText } from './catalogIndex';

describe('índice do catálogo', () => {
  it('reaproveita os dados e preserva a busca e a ordem original', () => {
    const index = getCatalogIndex();
    expect(getCatalogIndex()).toBe(index);
    expect(index).toHaveLength(PLAYER_CATALOG.players.length);
    expect(normalizeCatalogText('  João  ')).toBe('joao');
    const collator = new Intl.Collator('pt-BR');
    const expected = [...PLAYER_CATALOG.players].sort((a, b) =>
      collator.compare(a.shortName, b.shortName)
      || collator.compare(canonicalClubName(a.club), canonicalClubName(b.club))
      || b.overall - a.overall,
    );
    expect(getCatalogIndexByName().map(entry => entry.player)).toEqual(expected);
    expect(getCatalogIndexByName()).toBe(getCatalogIndexByName());
  });
});
