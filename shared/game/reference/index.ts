// Índice da Consulta do jogo. Seção nova = uma função que lê o catálogo + uma linha aqui + o teste de cobertura.
import { amuletsSection } from './amulets';
import { characteristicsSection } from './characteristics';
import { coachesSection } from './coaches';
import { philosophySection } from './philosophy';
import type { ReferenceEntry, ReferenceLink, ReferenceSection, ReferenceSectionId } from './types';

export type * from './types';

export function buildReference(): ReferenceSection[] {
  return [coachesSection(), philosophySection(), characteristicsSection(), amuletsSection()];
}

export function findReferenceEntry(sections: readonly ReferenceSection[], link: ReferenceLink): ReferenceEntry | undefined {
  return sections.find(section => section.id === link.section)?.entries.find(entry => entry.id === link.id);
}

/** Texto minúsculo e sem acento, para a busca. */
export function normalizeReferenceSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function searchReference(sections: readonly ReferenceSection[], query: string): Array<{ section: ReferenceSectionId; entry: ReferenceEntry }> {
  const words = normalizeReferenceSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // Quem tem o termo no título vem antes (igual ao termo, depois começando com ele, depois contendo), o resto segue a ordem das seções.
  const rank = (entry: ReferenceEntry) => {
    const title = normalizeReferenceSearch(entry.title);
    const text = words.join(' ');
    return title === text ? 0 : title.startsWith(text) ? 1 : words.every(word => title.includes(word)) ? 2 : 3;
  };
  return sections.flatMap(section => section.entries
    .filter(entry => {
      const haystack = normalizeReferenceSearch([entry.title, entry.summary, ...entry.keywords, ...entry.facts.map(fact => `${fact.label} ${fact.value}`), ...entry.blocks.flatMap(block => block.lines)].join(' '));
      return words.every(word => haystack.includes(word));
    })
    .map(entry => ({ section: section.id, entry })))
    .map((hit, index) => ({ hit, index, rank: rank(hit.entry) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(item => item.hit);
}
