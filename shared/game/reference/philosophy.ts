import { COACHES } from '../gameData';
import { CHARACTERISTIC_LABELS, CONNECTIONS, DOCTRINES, MASTERY_RESET_COST, PHILOSOPHY_POINTS, PRINCIPLES, SCHOOLS, type School } from '../coachMastery';
import type { ReferenceEntry, ReferenceSection } from './types';

// A árvore em si (pilares, Princípios, Conexões, Doutrina, custos e textos) é desenhada pela tela com o mesmo tabuleiro
// da Filosofia de jogo da competição, que lê o mesmo dado. Aqui ficam o resumo, os vínculos e os termos de busca.
function schoolEntry(school: School): ReferenceEntry {
  const coaches = COACHES.filter(coach => coach.school === school.id);
  const traits = school.pillars.flatMap(pillar => pillar.principles).filter((key, index, all) => all.indexOf(key) === index);
  return {
    id: school.id,
    title: school.name,
    icon: `school:${school.id}`,
    summary: school.motto,
    tags: school.pillars.map(pillar => ({ label: pillar.name })),
    portraits: coaches.flatMap(coach => (coach.photoUrl ? [{ name: coach.name, image: coach.photoUrl }] : [])),
    facts: [],
    blocks: [
      { heading: coaches.length > 1 ? 'Ensinada pelos técnicos' : 'Ensinada pelo técnico', lines: [], links: coaches.map(coach => ({ section: 'tecnicos' as const, id: coach.id, note: coach.specialAbilityName })) },
      { heading: 'As nove características da árvore', lines: [], chips: true, links: traits.map(trait => ({ section: 'caracteristicas' as const, id: trait })) },
    ],
    links: [],
    keywords: [
      ...school.pillars.map(pillar => pillar.name),
      ...traits.map(key => `${CHARACTERISTIC_LABELS[key]} ${PRINCIPLES[key].name}`),
      ...school.connections.map(id => CONNECTIONS[id].name),
      DOCTRINES[school.doctrine].name,
    ],
  };
}

export const philosophySection = (): ReferenceSection => ({
  id: 'filosofia',
  title: 'Filosofia de jogo',
  icon: 'concept:filosofia',
  fontes: ['shared/game/coachMastery.ts', 'shared/game/gameData.ts'],
  entries: Object.values(SCHOOLS).map(schoolEntry),
});
