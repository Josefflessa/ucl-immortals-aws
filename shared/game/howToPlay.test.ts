import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DRAFT_TURN_SECONDS } from '../const';
import { DRAFT_OPTIONS_COUNT, DRAFT_VARIANT_POOL } from './engine/draft';
import { TACTICS } from './gameData';
import { buildGuideChapters, guideRevision, updatedGuideChapterIds, type GuideChapter } from './howToPlay';

const root = resolve(__dirname, '../..');
const chapters = buildGuideChapters();
const textsOf = (chapter: GuideChapter) => [chapter.title, chapter.lead, ...chapter.blocks.flatMap(block => {
  if (block.kind === 'list') return block.items;
  if (block.kind === 'items') return [block.heading ?? '', ...block.items.flatMap(item => [item.title, item.text])];
  if (block.kind === 'figure' || block.kind === 'traits') return [];
  return [block.text];
})];
const allText = (chapter: GuideChapter) => textsOf(chapter).join('\n');
const iconRefs = chapters.flatMap(chapter => chapter.blocks.flatMap(block => (block.kind === 'items' ? block.items.map(item => item.icon) : [])));

/** Arquivo de arte que o cliente abre para cada tipo de ícone (os componentes de tática e característica têm o seu). */
function iconFile(ref: string): string | null {
  const [kind, name] = ref.split(':');
  if (kind === 'tactic') return `client/public/tactics/${name}.webp`;
  if (kind === 'trait') return `client/public/traits/${name}.webp`;
  if (kind === 'object') return `client/public/objects/${name}.webp`;
  if (kind === 'pack') return `client/public/packs/${name}.webp`;
  if (kind === 'project') return `client/public/projects/${name}.webp`;
  if (kind === 'shop') return `client/public/shop/${name}.webp`;
  if (kind === 'role') return `client/public/roles/${name}.webp`;
  if (kind === 'guide') return `client/public/guide/${name}.webp`;
  return null;
}

describe('guia Como jogar', () => {
  it('tem os dezessete capítulos em ordem, com ids únicos', () => {
    expect(chapters.map(c => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(new Set(chapters.map(c => c.id)).size).toBe(chapters.length);
  });

  it.each(chapters.map(c => [c.id, c] as const))('%s: todas as fontes declaradas existem', (_id, chapter) => {
    expect(chapter.fontes.length).toBeGreaterThan(0);
    const missing = chapter.fontes.filter(path => !existsSync(resolve(root, path)));
    expect(missing, `fontes que sumiram em "${chapter.title}", revise o capítulo`).toEqual([]);
  });

  it('todo ícone de item aponta para uma arte que existe', () => {
    expect(iconRefs.length).toBeGreaterThan(30);
    const missing = iconRefs.filter(ref => { const file = iconFile(ref); return !file || !existsSync(resolve(root, file)); });
    expect(missing).toEqual([]);
  });

  it('lê os números das constantes, não de texto fixo', () => {
    const draft = allText(chapters.find(c => c.id === 'draft')!);
    expect(draft).toContain(`${DRAFT_OPTIONS_COUNT} cartas`);
    expect(draft).toContain(`${DRAFT_TURN_SECONDS} segundos`);
  });

  it('as características de exemplo existem e não estão aposentadas', () => {
    const keys = chapters.flatMap(c => c.blocks.flatMap(block => (block.kind === 'traits' ? block.keys : [])));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter(key => !(DRAFT_VARIANT_POOL as readonly string[]).includes(key))).toEqual([]);
  });

  it('não cita característica aposentada (Em Alta, Lobo Solitário, Nômade, Pilar)', () => {
    chapters.forEach(c => expect(allText(c), `capítulo "${c.title}"`).not.toMatch(/Em Alta|Lobo Solit|Nômade|Pilar/));
  });

  it('lista todas as táticas do jogo no capítulo da partida', () => {
    const match = chapters.find(c => c.id === 'a-partida')!;
    const tactics = match.blocks.flatMap(block => (block.kind === 'items' ? block.items.filter(item => item.icon.startsWith('tactic:')) : []));
    expect(tactics.map(item => item.title)).toEqual(TACTICS.map(tactic => tactic.name));
  });

  it('segue o estilo de texto do jogo: sem ponto e vírgula e sem "Técnico"', () => {
    chapters.forEach(c => {
      expect(allText(c)).not.toContain(';');
      expect(allText(c)).not.toMatch(/Técnico/);
    });
  });

  it('marca como atualizado só o que subiu de revisão depois do que a pessoa viu', () => {
    expect(updatedGuideChapterIds({})).toEqual([]);
    const seenAll = Object.fromEntries(chapters.map(c => [c.id, c.revision]));
    expect(updatedGuideChapterIds(seenAll)).toEqual([]);
    expect(updatedGuideChapterIds({ ...seenAll, draft: 0 })).toEqual(['draft']);
    expect(guideRevision()).toBeGreaterThanOrEqual(1);
  });
});
