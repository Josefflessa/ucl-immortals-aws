import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COACHES } from '../gameData';
import { SCHOOLS } from '../coachMastery';
import { DRAFT_VARIANT_POOL } from '../engine/draft';
import { RETIRED_VARIANTS } from '../shop';
import { buildReference, findReferenceEntry, searchReference } from './index';

const root = resolve(__dirname, '../../..');
const sections = buildReference();
const entriesOf = (id: string) => sections.find(section => section.id === id)?.entries ?? [];

// Cobertura: item novo no catálogo sem entrada derruba estes testes. É isso que mantém a consulta atualizada.
describe('consulta do jogo', () => {
  it('tem uma entrada para cada técnico, filosofia e característica ativa', () => {
    expect(entriesOf('tecnicos').map(entry => entry.id)).toEqual(COACHES.map(coach => coach.id));
    expect(entriesOf('filosofia').map(entry => entry.id)).toEqual(Object.keys(SCHOOLS));
    expect(entriesOf('caracteristicas').map(entry => entry.id).sort()).toEqual([...DRAFT_VARIANT_POOL].sort());
  });

  it('não lista característica aposentada', () => {
    const ids = entriesOf('caracteristicas').map(entry => entry.id);
    for (const retired of RETIRED_VARIANTS) expect(ids).not.toContain(retired);
  });

  it('toda entrada tem título e resumo, e os ids são únicos por seção', () => {
    for (const section of sections) {
      expect(section.entries.length).toBeGreaterThan(0);
      expect(new Set(section.entries.map(entry => entry.id)).size).toBe(section.entries.length);
      for (const entry of section.entries) {
        expect(entry.title.trim(), `${section.id}/${entry.id}`).not.toBe('');
        expect(entry.summary.trim(), `${section.id}/${entry.id}`).not.toBe('');
        for (const fact of entry.facts) expect(`${fact.label}${fact.value}`, `${section.id}/${entry.id}`).not.toMatch(/undefined|NaN/);
        for (const block of entry.blocks) for (const line of block.lines) expect(line, `${section.id}/${entry.id}`).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it('todo link aponta para uma entrada que existe', () => {
    for (const section of sections) for (const entry of section.entries) for (const link of entry.links) {
      expect(findReferenceEntry(sections, link), `${section.id}/${entry.id} → ${link.section}/${link.id}`).toBeDefined();
    }
  });

  it('as fontes declaradas existem', () => {
    for (const section of sections) for (const file of section.fontes) expect(existsSync(resolve(root, file)), file).toBe(true);
  });

  it('a busca ignora acento e caixa', () => {
    expect(searchReference(sections, 'GARCOM').some(hit => hit.section === 'caracteristicas' && hit.entry.id === 'garcom')).toBe(true);
    expect(searchReference(sections, 'jurgen klopp').map(hit => hit.entry.id)).toContain('klopp');
    expect(searchReference(sections, '   ')).toEqual([]);
  });
});
