import { COACHES, FORMATIONS } from '../gameData';
import { COACH_SIGNATURE_BY_ID, schoolOf } from '../coachMastery';
import { PREFERRED_FORMATION_CHEM_BONUS } from '../engine/chemistry';
import { PRIME_COST, PRIME_WINS_REQUIRED, SHOP_COSTS } from '../shop';
import type { ReferenceBlock, ReferenceEntry, ReferenceSection } from './types';

function coachEntry(coach: (typeof COACHES)[number]): ReferenceEntry {
  const school = schoolOf(coach.id);
  const signature = COACH_SIGNATURE_BY_ID.get(coach.id);
  const formation = FORMATIONS.find(item => item.id === coach.preferredFormation);
  const blocks: ReferenceBlock[] = [
    { heading: 'Em todas as partidas', lines: coach.baseEffects.map(effect => effect.description) },
    { heading: coach.specialAbilityName, lines: coach.specialEffects.map(effect => effect.description).filter(Boolean) },
    {
      heading: 'Com o Técnico Prime',
      tone: 'prime',
      lines: [
        ...coach.baseEffects.map(effect => effect.primeDescription ?? effect.description),
        ...coach.specialEffects.map(effect => effect.primeDescription ?? effect.description).filter(Boolean),
        ...(signature ? [`${signature.name}: ${signature.effect}`] : []),
      ],
    },
  ];
  return {
    id: coach.id,
    title: coach.name,
    image: coach.photoUrl,
    summary: coach.description,
    tags: [school.name, formation?.name ?? coach.preferredFormation],
    facts: [
      { label: 'Estilo', value: coach.philosophy },
      { label: 'Habilidade', value: coach.specialAbilityName },
      { label: 'Filosofia de jogo', value: school.name },
      { label: 'Formação preferida', value: `${formation?.name ?? coach.preferredFormation} (+${PREFERRED_FORMATION_CHEM_BONUS} de química)` },
      { label: 'Como obter', value: coach.eventOnly ? 'Evento exclusivo' : 'Disponível na escolha de técnico' },
      { label: 'Trocar de técnico', value: `${SHOP_COSTS.changeCoach} créditos` },
      { label: 'Prime', value: `${PRIME_WINS_REQUIRED} vitórias e ${PRIME_COST} pontos` },
    ],
    blocks,
    links: [
      { section: 'filosofia', id: school.id },
      ...(signature?.tags ?? []).map(tag => ({ section: 'caracteristicas' as const, id: tag })),
    ],
    keywords: [coach.philosophy, ...(signature ? [signature.name] : [])],
  };
}

export const coachesSection = (): ReferenceSection => ({
  id: 'tecnicos',
  title: 'Técnicos',
  lead: 'O que cada técnico dá ao time, a filosofia que ele ensina e o que muda com o Prime.',
  fontes: ['shared/game/gameData.ts', 'shared/game/coachMastery.ts', 'shared/game/shop.ts'],
  entries: COACHES.map(coachEntry),
});
