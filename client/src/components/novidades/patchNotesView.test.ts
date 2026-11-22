import { describe, expect, it } from 'vitest';
import { AMULETS } from '@shared/game/amulets';
import type { PatchNoteVersion } from '@shared/patchNotes';
import { weekLabel, countByKind, filterVersions, groupByMonth, headlineItems, unseenVersions, unseenItems, patchNoteItemKey, allPatchNoteKeys, rewardInventorySection } from './patchNotesView';

const v = (id: string, itens: PatchNoteVersion['itens']): PatchNoteVersion => ({ id, data: id.slice(0, 10), titulo: id, commit: 'x', destaque: false, itens });
const A = v('2026-11-11-a', [{ tipo: 'equilibrio', texto: 'a' }, { tipo: 'equilibrio', texto: 'b' }, { tipo: 'novo', texto: 'c' }, { tipo: 'correcao', texto: 'd' }]);
const B = v('2026-11-02-b', [{ tipo: 'novo', texto: 'e' }]);
const C = v('2026-10-30-c', [{ tipo: 'correcao', texto: 'f' }]);

describe('patchNotesView', () => {
  it('abre a seção do primeiro item resgatado no Inventário', () => {
    expect(rewardInventorySection([{ key: AMULETS[0].key, quantity: 1 }])).toBe('amulets');
    expect(rewardInventorySection([{ key: 'pack:gold', quantity: 1 }])).toBe('packs');
    expect(rewardInventorySection([{ key: 'currency:event', quantity: 1 }])).toBe('items');
    expect(rewardInventorySection([])).toBe('packs');
  });

  it('agrupa por mês e filtra por tipo sem manter versão vazia', () => {
    expect(groupByMonth([A, B, C]).map(g => [g.month, g.versions.length])).toEqual([['2026-11', 2], ['2026-10', 1]]);
    expect(filterVersions([A, B, C], 'novo').map(x => x.id)).toEqual([A.id, B.id]);
    expect(filterVersions([A, B, C], 'novo')[0].itens).toHaveLength(1);
    expect(countByKind(A.itens)).toEqual({ novo: 1, equilibrio: 2, correcao: 1 });
  });

  it('usa as primeiras linhas como principais', () => {
    expect(headlineItems(A).map(i => i.texto)).toEqual(['a', 'b', 'c']);
  });

  it('lista o que ainda não foi visto, por item', () => {
    const seenUntilB = new Set(allPatchNoteKeys([B, C]));
    expect(unseenVersions([A, B, C], seenUntilB).map(x => x.id)).toEqual([A.id]);
    expect(unseenVersions([A, B, C], null)).toHaveLength(3);
    expect(unseenVersions([A, B, C], new Set(allPatchNoteKeys([A, B, C])))).toHaveLength(0);
    expect(unseenVersions([A, B, C], new Set(['chave-que-sumiu']))).toHaveLength(3);
  });

  it('um item somado a uma versão já vista volta a contar como novo, e só ele', () => {
    const seen = new Set(allPatchNoteKeys([A, B, C]));
    const grown = { ...A, itens: [{ tipo: 'novo' as const, texto: 'novidade de hoje' }, ...A.itens] };
    expect(unseenVersions([grown, B, C], seen).map(x => x.id)).toEqual([A.id]);
    expect(unseenItems(grown, seen).map(item => item.texto)).toEqual(['novidade de hoje']);
    expect(unseenItems(grown, null)).toHaveLength(5);
  });

  it('a chave de um item usa o id quando existe, é estável e separa versões diferentes', () => {
    const withId = { tipo: 'novo' as const, texto: 'um texto', id: 'kit' };
    expect(patchNoteItemKey(A, withId)).toBe(`${A.id}:kit`);
    expect(patchNoteItemKey(A, { tipo: 'novo', texto: 'mesmo texto' })).toBe(patchNoteItemKey(A, { tipo: 'correcao', texto: 'mesmo texto' }));
    expect(patchNoteItemKey(A, { tipo: 'novo', texto: 'x' })).not.toBe(patchNoteItemKey(B, { tipo: 'novo', texto: 'x' }));
    expect(patchNoteItemKey(A, { tipo: 'novo', texto: 'x' })).not.toBe(patchNoteItemKey(A, { tipo: 'novo', texto: 'y' }));
  });

  it('mostra o intervalo da semana, inclusive na virada de mês', () => {
    expect(weekLabel('2026-11-09')).toBe('9 a 15 de novembro');
    expect(weekLabel('2026-11-30')).toBe('30 de novembro a 6 de dezembro');
  });
});
