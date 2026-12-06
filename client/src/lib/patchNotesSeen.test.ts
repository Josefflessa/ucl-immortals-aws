import { beforeEach, describe, expect, it, vi } from 'vitest';

// O localStorage e a lista de versões são simulados: a lista é um array vivo que o teste pode aumentar, como o arquivo de notas.
const mocks = vi.hoisted(() => ({ store: new Map<string, string>(), notes: [] as unknown[] }));
vi.mock('./storage', () => ({
  getStorageItem: (key: string) => mocks.store.get(key) ?? null,
  setStorageItem: (key: string, value: string) => { mocks.store.set(key, value); },
}));
vi.mock('@shared/patchNotes', async importOriginal => ({ ...(await importOriginal<typeof import('@shared/patchNotes')>()), PATCH_NOTES: mocks.notes }));

import type { PatchNoteVersion } from '@shared/patchNotes';
import { markPatchNotesSeen, pendingHighlight, seenPatchNoteKeys } from './patchNotesSeen';
import { unseenItems, unseenVersions } from '../components/novidades/patchNotesView';

const version = (id: string, destaque: boolean, textos: string[]): PatchNoteVersion => ({
  id, data: id.slice(0, 10), titulo: id, commit: 'x', destaque, itens: textos.map(texto => ({ tipo: 'novo' as const, texto, imagem: '/x.webp' })),
});
const notes = mocks.notes as PatchNoteVersion[];
const unseen = (scope: string, createdAt?: number) => unseenVersions(notes, seenPatchNoteKeys(scope, createdAt));

beforeEach(() => {
  mocks.store.clear();
  notes.length = 0;
  notes.push(version('2026-11-16-b', true, ['novo 1', 'novo 2']), version('2026-11-09-a', false, ['velho']));
});

describe('o que a conta já viu', () => {
  it('sem nada guardado, tudo é novidade, e marcar como visto zera', () => {
    expect(unseen('conta').map(v => v.id)).toEqual(['2026-11-16-b', '2026-11-09-a']);
    markPatchNotesSeen('conta');
    expect(unseen('conta')).toEqual([]);
  });

  it('um item somado à versão já vista aparece de novo, só ele, e depois de visto não volta', () => {
    markPatchNotesSeen('conta');
    notes[0] = { ...notes[0], itens: [{ tipo: 'novo', texto: 'novidade de hoje', imagem: '/x.webp' }, ...notes[0].itens] };
    expect(unseen('conta').map(v => v.id)).toEqual(['2026-11-16-b']);
    expect(unseenItems(notes[0], seenPatchNoteKeys('conta')).map(item => item.texto)).toEqual(['novidade de hoje']);
    markPatchNotesSeen('conta');
    expect(unseen('conta')).toEqual([]);
  });

  it('cada conta e o visitante têm o seu próprio controle', () => {
    markPatchNotesSeen('conta-a');
    expect(unseen('conta-a')).toEqual([]);
    expect(unseen('conta-b')).toHaveLength(2);
    expect(unseen('visitante')).toHaveLength(2);
  });

  it('o formato antigo (só o id da versão) é ignorado, então todos veem a versão atual uma vez', () => {
    mocks.store.set('ucl_immortals_novidades_conta', '2026-11-16-b');
    expect(unseen('conta')).toHaveLength(2);
  });

  it('um valor guardado corrompido vale como nada visto, sem quebrar', () => {
    mocks.store.set('ucl_immortals_novidades_v2_conta', '{não é json');
    expect(unseen('conta')).toHaveLength(2);
    mocks.store.set('ucl_immortals_novidades_v2_conta', '"texto"');
    expect(unseen('conta')).toHaveLength(2);
  });

  it('conta criada há pouco não recebe o que já existia, e depois de um dia continua assim', () => {
    const now = Date.now();
    expect(unseen('nova', now - 60_000)).toEqual([]);
    notes.unshift(version('2026-11-23-c', true, ['depois do cadastro']));
    expect(unseen('nova', now - 60_000).map(v => v.id)).toEqual(['2026-11-23-c']);
    expect(unseen('nova', now - 3 * 24 * 3600_000).map(v => v.id)).toEqual(['2026-11-23-c']);
    // Uma conta antiga, sem nada guardado, vê tudo.
    expect(unseen('antiga', now - 30 * 24 * 3600_000)).toHaveLength(3);
  });

  it('o aviso ao entrar abre só para a versão mais nova com destaque e item por ver', () => {
    expect(pendingHighlight(unseen('conta'))?.id).toBe('2026-11-16-b');
    markPatchNotesSeen('conta');
    expect(pendingHighlight(unseen('conta'))).toBeNull();
    notes[1] = version('2026-11-09-a', false, ['velho', 'velho 2']);
    expect(unseen('conta').map(v => v.id)).toEqual(['2026-11-09-a']);
    expect(pendingHighlight(unseen('conta'))).toBeNull();
  });
});
