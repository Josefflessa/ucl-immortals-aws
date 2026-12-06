import { describe, expect, it } from 'vitest';
import { labelDuplicateVersions } from './versionNames';

const card = (id: string, rarity: 'unique' | 'legendary' | 'gold', shortName = 'Mbappé', basePlayerId?: string) => ({ id, rarity, shortName, basePlayerId });

describe('labelDuplicateVersions', () => {
  it('põe a versão no nome só quando a mesma pessoa aparece em versões diferentes', () => {
    const squad = [card('mbappe-unique', 'unique', 'Mbappé', 'mbappe'), card('mbappe', 'legendary'), card('vini', 'gold', 'Vini Jr.')];
    expect(labelDuplicateVersions(squad).map(p => p.shortName)).toEqual(['Mbappé (Única)', 'Mbappé (Lendário)', 'Vini Jr.']);
  });

  it('não muda nada sem repetido e devolve a mesma lista', () => {
    const squad = [card('mbappe', 'legendary'), card('vini', 'gold', 'Vini Jr.')];
    expect(labelDuplicateVersions(squad)).toBe(squad);
  });

  it('é idempotente e desfaz o rótulo quando o repetido sai do time', () => {
    const labeled = labelDuplicateVersions([card('mbappe-unique', 'unique', 'Mbappé', 'mbappe'), card('mbappe', 'legendary')]);
    expect(labelDuplicateVersions(labeled)).toBe(labeled);
    expect(labelDuplicateVersions([labeled[1]])[0].shortName).toBe('Mbappé');
  });
});
