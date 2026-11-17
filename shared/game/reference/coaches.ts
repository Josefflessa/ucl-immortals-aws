import { COACHES, FORMATIONS, type CoachEffectRule } from '../gameData';
import { COACH_SIGNATURE_BY_ID, schoolOf } from '../coachMastery';
import { PREFERRED_FORMATION_CHEM_BONUS } from '../engine/chemistry';
import { coachPrimePhotoUrl } from '../stadium';
import { PRIME_COST, PRIME_WINS_REQUIRED } from '../shop';
import { ATTRIBUTE_LABEL, TARGET_LABEL, conditionLabel } from './labels';
import type { ReferenceEffect, ReferenceEntry, ReferenceSection, ReferenceTag } from './types';

function effectOf(rule: CoachEffectRule, kind: ReferenceEffect['kind']): ReferenceEffect {
  const attributes = Object.keys(rule.bonuses) as Array<keyof typeof rule.bonuses & keyof typeof ATTRIBUTE_LABEL>;
  return {
    title: rule.name,
    kind,
    when: rule.conditions?.length ? rule.conditions.map(conditionLabel).join(' e ') : 'Em todas as partidas',
    who: TARGET_LABEL[rule.target],
    values: attributes.map(attribute => ({ label: ATTRIBUTE_LABEL[attribute], normal: rule.bonuses[attribute] ?? 0, prime: rule.primeBonuses?.[attribute] })),
    text: rule.description,
    primeText: rule.primeDescription,
  };
}

/** Regras iguais que só mudam em quem recebe viram um cartão só (Meias e Atacantes). */
function mergeByTarget(effects: ReferenceEffect[]): ReferenceEffect[] {
  const merged: ReferenceEffect[] = [];
  for (const effect of effects) {
    const key = (item: ReferenceEffect) => JSON.stringify([item.title, item.kind, item.when, item.values]);
    const same = merged.find(item => key(item) === key(effect));
    if (same) { same.text ||= effect.text; same.primeText ||= effect.primeText; }
    if (same) same.who = `${same.who} e ${effect.who.charAt(0).toLowerCase()}${effect.who.slice(1)}`;
    else merged.push({ ...effect });
  }
  return merged;
}

function coachEntry(coach: (typeof COACHES)[number]): ReferenceEntry {
  const school = schoolOf(coach.id);
  const signature = COACH_SIGNATURE_BY_ID.get(coach.id);
  const formation = FORMATIONS.find(item => item.id === coach.preferredFormation);
  const tags: ReferenceTag[] = [
    { label: school.name, icon: `school:${school.id}` },
    { label: formation?.name ?? coach.preferredFormation, icon: 'pitch' },
    ...(coach.eventOnly ? [{ label: 'Evento exclusivo', icon: 'object:presente' }] : []),
  ];
  return {
    id: coach.id,
    title: coach.name,
    subtitle: coach.philosophy,
    image: coach.photoUrl,
    primeImage: coachPrimePhotoUrl(coach.id),
    summary: coach.description,
    tags,
    formation: formation?.id,
    formationNote: `+${PREFERRED_FORMATION_CHEM_BONUS} de química jogando nela`,
    effects: mergeByTarget([...coach.baseEffects.map(rule => effectOf(rule, 'base')), ...coach.specialEffects.map(rule => effectOf(rule, 'special'))]),
    facts: [
      { label: 'Evoluir para Prime', value: `${PRIME_WINS_REQUIRED} vitórias e ${PRIME_COST} créditos`, parts: [{ icon: 'object:medalha', text: `${PRIME_WINS_REQUIRED} vitórias` }, { icon: 'object:credito', text: `${PRIME_COST}` }] },
    ],
    blocks: [
      { heading: 'Filosofia de jogo', lines: [], links: [{ section: 'filosofia', id: school.id, note: `A árvore de nós que ${coach.name} abre durante a competição` }] },
      ...(signature ? [{ heading: 'Com o Prime, ganha mais um efeito', tone: 'prime' as const, lines: [`${signature.name}. ${signature.effect}`], links: signature.tags.map(tag => ({ section: 'caracteristicas' as const, id: tag })), chips: true }] : []),
    ],
    links: [],
    keywords: [coach.philosophy, coach.specialAbilityName, ...(signature ? [signature.name] : [])],
  };
}

export const coachesSection = (): ReferenceSection => ({
  id: 'tecnicos',
  title: 'Técnicos',
  icon: 'shop:coach',
  fontes: ['shared/game/gameData.ts', 'shared/game/coachMastery.ts', 'shared/game/shop.ts'],
  entries: COACHES.map(coachEntry),
});
