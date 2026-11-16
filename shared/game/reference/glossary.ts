import { CONNECTION_COST, DOCTRINE_COST, DOCTRINE_CONNECTIONS_REQUIRED, MASTERY_RESET_COST, PHILOSOPHY_POINTS, PRINCIPLE_COSTS } from '../coachMastery';
import { PREFERRED_FORMATION_CHEM_BONUS } from '../engine/chemistry';
import { PRIME_COST, PRIME_WINS_REQUIRED, SHOP_COSTS } from '../shop';
import type { ReferenceEntry, ReferenceSection } from './types';

const term = (id: string, title: string, summary: string, links: ReferenceEntry['links'] = []): ReferenceEntry => ({ id, title, summary, facts: [], blocks: [], links, keywords: [] });

export const glossarySection = (): ReferenceSection => ({
  id: 'glossario',
  title: 'Glossário',
  lead: 'Os termos que mais aparecem, em uma frase.',
  fontes: ['shared/game/coachMastery.ts', 'shared/game/shop.ts', 'shared/game/engine/chemistry.ts'],
  entries: [
    term('caracteristica', 'Característica especial', 'Um poder que a carta traz, como Goleador ou Mártir. Vem no sorteio do draft, ou se compra no Turbinar.'),
    term('turbinar', 'Turbinar', `Pagar ${SHOP_COSTS.turbinar} créditos para dar uma característica especial a uma carta. Remover a que ela já tem custa ${SHOP_COSTS.removeVariant}.`),
    term('filosofia', 'Filosofia de jogo', `A árvore de melhorias de cada técnico. Os pontos vêm de jogar: ${PHILOSOPHY_POINTS.match} por partida e ${PHILOSOPHY_POINTS.win} por vitória.`, [{ section: 'filosofia', id: 'posse' }]),
    term('principio', 'Princípio', `Melhora o número de uma característica. Custa ${PRINCIPLE_COSTS.join(', ')} pontos, do primeiro ao terceiro de cada pilar.`),
    term('conexao', 'Conexão', `Liga dois pilares da filosofia e dá bônus ao time. Custa ${CONNECTION_COST} pontos.`),
    term('doutrina', 'Doutrina', `O topo da árvore. Custa ${DOCTRINE_COST} pontos e pede ${DOCTRINE_CONNECTIONS_REQUIRED} Conexões. Resetar a árvore custa ${MASTERY_RESET_COST} créditos.`),
    term('prime', 'Técnico Prime', `A evolução do técnico: valores maiores e a Assinatura dele ligada. Pede ${PRIME_WINS_REQUIRED} vitórias e ${PRIME_COST} pontos.`),
    term('assinatura', 'Assinatura', 'O efeito próprio de cada técnico, que só liga com o Prime e conta com algumas características.'),
    term('formacao-preferida', 'Formação preferida', `Jogar na formação preferida do técnico dá +${PREFERRED_FORMATION_CHEM_BONUS} de química.`),
  ],
});
