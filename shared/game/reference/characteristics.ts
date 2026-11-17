import { COACHES } from '../gameData';
import { CHARACTERISTIC_LABELS, PRINCIPLES, SCHOOLS, type CharacteristicKey } from '../coachMastery';
import { DRAFT_VARIANT_POOL } from '../engine/draft';
import { VARIANT_CATALOG, variantDescription, type ShopVariant } from '../shop';
import type { ReferenceBlock, ReferenceEntry, ReferenceSection } from './types';

const isTaught = (key: string): key is CharacteristicKey => key in CHARACTERISTIC_LABELS;

function characteristicEntry(key: ShopVariant): ReferenceEntry {
  const info = VARIANT_CATALOG.find(item => item.key === key);
  const taughtBy = isTaught(key) ? Object.values(SCHOOLS).filter(school => school.pillars.some(pillar => (pillar.principles as readonly string[]).includes(key))) : [];
  const principle = isTaught(key) ? PRINCIPLES[key] : undefined;
  const blocks: ReferenceBlock[] = [
    ...(principle ? [{
      heading: `Nó da filosofia: ${principle.name}`,
      lines: principle.effects.map(line => line.replace(/^[^:]{1,30}: /, '').replace(/^./, letter => letter.toUpperCase())),
    }, {
      heading: 'Filosofias que têm ela',
      lines: [],
      links: taughtBy.map(school => ({ section: 'filosofia' as const, id: school.id })),
    }, {
      heading: 'Técnicos com ela na filosofia',
      lines: [],
      links: taughtBy.flatMap(school => COACHES.filter(coach => coach.school === school.id).map(coach => ({ section: 'tecnicos' as const, id: coach.id, note: `Filosofia ${school.name}` }))),
    }] : []),
  ];
  return {
    id: key,
    title: info?.label ?? key,
    icon: `trait:${key}`,
    summary: variantDescription(key),
    accent: info?.color,
    facts: [],
    blocks,
    links: [],
    keywords: [],
  };
}

export const characteristicsSection = (): ReferenceSection => ({
  id: 'caracteristicas',
  title: 'Características especiais',
  icon: 'concept:caracteristica',
  fontes: ['shared/game/shop.ts', 'shared/game/engine/draft.ts', 'shared/game/traitBalance.ts', 'shared/game/coachMastery.ts'],
  entries: DRAFT_VARIANT_POOL.map(key => characteristicEntry(key as ShopVariant)).sort((a, b) => a.title.localeCompare(b.title, 'pt')),
});
