import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COACHES } from '../gameData';
import { SCHOOLS } from '../coachMastery';
import { AMULETS, amuletById } from '../amulets';
import { DRAFT_VARIANT_POOL } from '../engine/draft';
import { RETIRED_VARIANTS } from '../shop';
import { buildReference, findReferenceEntry, searchReference } from './index';

const root = resolve(__dirname, '../../..');
const sections = buildReference();
const entriesOf = (id: string) => sections.find(section => section.id === id)?.entries ?? [];

// Cobertura: item novo no catálogo sem entrada derruba estes testes. É isso que mantém a consulta atualizada.
describe('consulta do jogo', () => {
  it('mostra a regra de Resiliente de forma direta', () => {
    const entry = entriesOf('caracteristicas').find(item => item.id === 'resiliente')!;
    expect(entry.summary).toBe('Ganha +8 em todos os atributos por derrota do time na competição.');
  });

  it('tem uma entrada para cada técnico, filosofia e característica ativa', () => {
    expect(entriesOf('tecnicos').map(entry => entry.id)).toEqual(COACHES.map(coach => coach.id));
    expect(entriesOf('filosofia').map(entry => entry.id)).toEqual(Object.keys(SCHOOLS));
    expect(entriesOf('caracteristicas').map(entry => entry.id).sort()).toEqual([...DRAFT_VARIANT_POOL].sort());
    expect(entriesOf('amuletos').map(entry => entry.id)).toEqual(AMULETS.map(amulet => amulet.id));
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
    for (const section of sections) for (const entry of section.entries) {
      for (const link of [...entry.links, ...entry.blocks.flatMap(block => block.links ?? [])]) {
        expect(findReferenceEntry(sections, link), `${section.id}/${entry.id} → ${link.section}/${link.id}`).toBeDefined();
      }
    }
  });

  it('as fontes declaradas existem', () => {
    for (const section of sections) for (const file of section.fontes) expect(existsSync(resolve(root, file)), file).toBe(true);
  });

  it('todo ícone usado aponta para uma arte que existe', () => {
    const folder: Record<string, string> = { trait: 'traits', shop: 'shop', object: 'objects', pack: 'packs', project: 'projects', school: 'consulta/escolas', concept: 'consulta', amulet: 'amuletos' };
    const refs = sections.flatMap(section => [section.icon, ...section.entries.flatMap(entry => [
      entry.icon,
      ...(entry.tags ?? []).map(tag => tag.icon),
      ...entry.facts.flatMap(fact => [fact.icon, ...(fact.parts ?? []).map(part => part.icon)]),
      ...entry.blocks.map(block => block.icon),
    ])]);
    for (const ref of new Set(refs.filter((item): item is string => !!item && item !== 'pitch'))) {
      const [kind, name] = ref.split(':');
      expect(folder[kind], `tipo de ícone ${ref}`).toBeDefined();
      const path = kind === 'amulet' ? amuletById(name)?.icon : `/${folder[kind]}/${name}.webp`;
      expect(path && existsSync(resolve(root, `client/public/${path.slice(1)}`)), ref).toBe(true);
    }
  });

  it('toda filosofia e todo técnico têm foto ou emblema', () => {
    for (const entry of entriesOf('filosofia')) expect(entry.icon, entry.id).toMatch(/^school:/);
    for (const entry of entriesOf('tecnicos')) expect(entry.image, entry.id).toBeTruthy();
    for (const entry of entriesOf('filosofia')) expect(entry.portraits?.length, entry.id).toBeGreaterThan(0);
  });

  it('a busca ignora acento e caixa', () => {
    expect(searchReference(sections, 'GARCOM').some(hit => hit.section === 'caracteristicas' && hit.entry.id === 'garcom')).toBe(true);
    expect(searchReference(sections, 'jurgen klopp').map(hit => hit.entry.id)).toContain('klopp');
    expect(searchReference(sections, '   ')).toEqual([]);
  });

  it('a busca põe primeiro quem tem o termo no título', () => {
    const first = searchReference(sections, 'estribado')[0];
    expect(first.section).toBe('caracteristicas');
    expect(first.entry.id).toBe('estribado');
  });
});
