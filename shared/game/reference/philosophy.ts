import { COACHES } from '../gameData';
import {
  CHARACTERISTIC_LABELS, CONNECTION_COST, CONNECTIONS, DOCTRINE_CONNECTIONS_REQUIRED, DOCTRINE_COST, DOCTRINES,
  MASTERY_RESET_COST, PHILOSOPHY_POINTS, PRINCIPLE_COSTS, PRINCIPLES, SCHOOLS, type CharacteristicKey, type School,
} from '../coachMastery';
import type { ReferenceEntry, ReferenceSection } from './types';

const label = (key: CharacteristicKey) => CHARACTERISTIC_LABELS[key];

function schoolEntry(school: School): ReferenceEntry {
  const coaches = COACHES.filter(coach => coach.school === school.id);
  const doctrine = DOCTRINES[school.doctrine];
  const tags = school.pillars.flatMap(pillar => pillar.principles).filter((key, index, all) => all.indexOf(key) === index);
  return {
    id: school.id,
    title: school.name,
    summary: school.motto,
    tags: school.pillars.map(pillar => pillar.name),
    facts: [
      { label: 'Ensinada por', value: coaches.map(coach => coach.name).join(', ') || 'Nenhum técnico' },
      { label: 'Doutrina', value: doctrine.name },
      { label: 'Pontos para gastar', value: `${PRINCIPLE_COSTS.join(', ')} por Princípio, ${CONNECTION_COST} por Conexão e ${DOCTRINE_COST} pela Doutrina (pede ${DOCTRINE_CONNECTIONS_REQUIRED} Conexões)` },
    ],
    blocks: [
      ...school.pillars.map((pillar, index) => ({
        heading: `Pilar ${index + 1}: ${pillar.name}`,
        lines: pillar.principles.map((key, tier) => `${PRINCIPLE_COSTS[tier]} ponto${PRINCIPLE_COSTS[tier] > 1 ? 's' : ''} · ${PRINCIPLES[key].name}, para ${label(key)}. ${PRINCIPLES[key].effects.join(' ')}`),
      })),
      { heading: 'Conexões', lines: school.connections.map(id => `${CONNECTIONS[id].name}. ${CONNECTIONS[id].effects.join(' ')}`) },
      { heading: `Doutrina: ${doctrine.name}`, lines: [...doctrine.effects] },
    ],
    links: [
      ...coaches.map(coach => ({ section: 'tecnicos' as const, id: coach.id })),
      ...tags.map(tag => ({ section: 'caracteristicas' as const, id: tag })),
    ],
    keywords: [...school.pillars.map(pillar => pillar.name), ...school.pillars.flatMap(pillar => pillar.principles.map(key => PRINCIPLES[key].name))],
  };
}

export const philosophySection = (): ReferenceSection => ({
  id: 'filosofia',
  title: 'Filosofia de jogo',
  lead: `Cada técnico abre uma árvore de melhorias. Os pontos vêm de jogar: ${PHILOSOPHY_POINTS.match} por partida e ${PHILOSOPHY_POINTS.win} por vitória, ajustados ao tamanho da competição. Resetar a árvore custa ${MASTERY_RESET_COST} créditos.`,
  fontes: ['shared/game/coachMastery.ts', 'shared/game/gameData.ts'],
  entries: Object.values(SCHOOLS).map(schoolEntry),
});
