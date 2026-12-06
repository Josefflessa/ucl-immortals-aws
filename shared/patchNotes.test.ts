import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { inventoryItem } from './game/inventory';
import { PATCH_NOTES, PATCH_NOTE_MAX_DETAIL_LINES, PATCH_NOTE_MAX_ITEMS, patchNotePublishedAt } from './patchNotes';

const publicDir = path.resolve(import.meta.dirname, '..', 'client', 'public');
const images = PATCH_NOTES.flatMap(version => [version.imagem, ...version.itens.map(item => item.imagem)]).filter((src): src is string => Boolean(src));
const texts = PATCH_NOTES.flatMap(version => [version.titulo, ...version.itens.flatMap(item => [item.texto, ...(item.detalhe ?? [])])]);

describe('PATCH_NOTES', () => {
  it('tem ids únicos e datas da mais nova para a mais antiga', () => {
    expect(new Set(PATCH_NOTES.map(version => version.id)).size).toBe(PATCH_NOTES.length);
    for (let i = 1; i < PATCH_NOTES.length; i += 1) expect(PATCH_NOTES[i - 1].data >= PATCH_NOTES[i].data).toBe(true);
    for (const version of PATCH_NOTES) expect(version.id.startsWith(version.data)).toBe(true);
  });

  it('rascunhos são consecutivos e versões publicadas guardam o hash', () => {
    let foundPublished = false;
    for (const version of PATCH_NOTES) {
      if (version.commit === 'a definir') {
        expect(foundPublished, `${version.id}: rascunho após versão publicada`).toBe(false);
        expect(version.publicadaEm).toBeUndefined();
      } else {
        foundPublished = true;
        expect(version.commit, version.id).toMatch(/^[0-9a-f]{7,40}$/);
      }
    }
  });

  it('todo item tem imagem (pedido do usuário)', () => {
    for (const version of PATCH_NOTES) {
      for (const item of version.itens) expect(item.imagem, item.texto).toBeTruthy();
    }
  });

  it('só cria versão com item perceptível e respeita o limite de itens', () => {
    for (const version of PATCH_NOTES) {
      expect(version.itens.length).toBeGreaterThan(0);
      expect(version.itens.length).toBeLessThanOrEqual(PATCH_NOTE_MAX_ITEMS);
    }
  });

  it('aponta só para imagens webp que existem', () => {
    expect(images.length).toBeGreaterThan(0);
    for (const src of images) {
      expect(src.endsWith('.webp')).toBe(true);
      expect(existsSync(path.join(publicDir, src)), src).toBe(true);
    }
  });

  it('escreve sem ponto e vírgula', () => {
    for (const text of texts) expect(text.includes(';'), text).toBe(false);
  });

  it('tem detalhe curto e sem linha vazia', () => {
    for (const item of PATCH_NOTES.flatMap(version => version.itens)) {
      expect((item.detalhe ?? []).length, item.texto).toBeLessThanOrEqual(PATCH_NOTE_MAX_DETAIL_LINES);
      for (const line of item.detalhe ?? []) expect(line.trim().length, item.texto).toBeGreaterThan(0);
    }
  });

  it('resgate só entrega itens do inventário, com quantidade inteira positiva, e exige id único na versão', () => {
    for (const version of PATCH_NOTES) {
      const ids = version.itens.map(item => item.id).filter(Boolean);
      expect(new Set(ids).size, version.id).toBe(ids.length);
      for (const item of version.itens) {
        if (!item.resgate) continue;
        expect(item.id, item.texto).toBeTruthy();
        expect(item.resgate.length, item.texto).toBeGreaterThan(0);
        for (const grant of item.resgate) {
          expect(inventoryItem(grant.key), grant.key).not.toBeNull();
          expect(Number.isInteger(grant.quantity) && grant.quantity > 0, grant.key).toBe(true);
        }
      }
    }
  });

  it('a data de publicação (que dispara o push) é válida, vem com fuso, não é anterior à semana e só existe em versão com destaque', () => {
    for (const version of PATCH_NOTES) {
      if (version.publicadaEm === undefined) continue;
      expect(version.destaque, `${version.id}: só versão com destaque manda push`).toBe(true);
      expect(version.publicadaEm, version.id).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}([+-]\d{2}:\d{2}|Z)$/);
      const at = patchNotePublishedAt(version);
      expect(at, version.id).not.toBeNull();
      expect(at!, version.id).toBeGreaterThanOrEqual(Date.parse(`${version.data}T00:00:00-03:00`));
    }
  });

  it('patchNotePublishedAt lê a data com fuso e devolve null sem data ou com texto inválido', () => {
    expect(patchNotePublishedAt({ publicadaEm: '2026-11-21T22:00:00-03:00' })).toBe(Date.UTC(2026, 10, 22, 1, 0));
    expect(patchNotePublishedAt({})).toBeNull();
    expect(patchNotePublishedAt({ publicadaEm: 'amanhã' })).toBeNull();
  });
});
