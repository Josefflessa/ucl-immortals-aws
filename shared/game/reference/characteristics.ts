import { COACHES } from '../gameData';
import { CHARACTERISTIC_LABELS, COACH_SIGNATURES, PRINCIPLES, SCHOOLS, type CharacteristicKey } from '../coachMastery';
import { DRAFT_VARIANT_CHANCE, DRAFT_VARIANT_POOL } from '../engine/draft';
import { PECHINCHEIRO_DISCOUNT, SHOP_COSTS, VARIANT_CATALOG, variantDescription, type ShopVariant } from '../shop';
import type { ReferenceEntry, ReferenceSection } from './types';

const isTaught = (key: string): key is CharacteristicKey => key in CHARACTERISTIC_LABELS;

function characteristicEntry(key: ShopVariant): ReferenceEntry {
  const info = VARIANT_CATALOG.find(item => item.key === key);
  const taughtBy = isTaught(key) ? Object.values(SCHOOLS).filter(school => school.pillars.some(pillar => (pillar.principles as readonly string[]).includes(key))) : [];
  const signatures = COACH_SIGNATURES.filter(signature => (signature.tags as readonly string[]).includes(key));
  const principle = isTaught(key) ? PRINCIPLES[key] : undefined;
  return {
    id: key,
    title: info?.label ?? key,
    icon: `trait:${key}`,
    summary: variantDescription(key),
    accent: info?.color,
    tags: principle ? [`Princípio: ${principle.name}`] : [],
    facts: [
      { label: 'No draft', value: `${Math.round(DRAFT_VARIANT_CHANCE * 100)}% das cartas vêm com uma característica, sorteada entre ${DRAFT_VARIANT_POOL.length}` },
      { label: 'Turbinar', value: `${SHOP_COSTS.turbinar} créditos (${Math.round(PECHINCHEIRO_DISCOUNT * 100)}% menos com Pechincheiro)` },
      { label: 'Remover', value: `${SHOP_COSTS.removeVariant} créditos` },
      ...(taughtBy.length ? [{ label: 'Princípio nas filosofias', value: taughtBy.map(school => school.name).join(', ') }] : []),
    ],
    blocks: [
      ...(principle ? [{ heading: `Princípio: ${principle.name}`, lines: [...principle.effects] }] : []),
      ...(signatures.length ? [{ heading: 'Assinaturas de técnico que contam com ela', lines: signatures.map(signature => `${COACHES.find(coach => coach.id === signature.coachId)?.name}: ${signature.name}`) }] : []),
    ],
    links: [
      ...taughtBy.map(school => ({ section: 'filosofia' as const, id: school.id })),
      ...signatures.map(signature => ({ section: 'tecnicos' as const, id: signature.coachId })),
    ],
    keywords: [],
  };
}

export const characteristicsSection = (): ReferenceSection => ({
  id: 'caracteristicas',
  title: 'Características especiais',
  lead: 'Poderes que algumas cartas trazem. Valem para as cartas que as têm e podem ser melhorados pelos Princípios da filosofia.',
  fontes: ['shared/game/shop.ts', 'shared/game/engine/draft.ts', 'shared/game/traitBalance.ts', 'shared/game/coachMastery.ts'],
  entries: DRAFT_VARIANT_POOL.map(key => characteristicEntry(key as ShopVariant)).sort((a, b) => a.title.localeCompare(b.title, 'pt')),
});
