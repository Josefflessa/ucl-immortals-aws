// Rótulos em português dos tipos que os técnicos usam. Os mapas são exaustivos de propósito: um atributo, alvo ou
// condição novo no jogo quebra o `tsc` aqui até alguém dar o nome, e a consulta nunca mostra um código cru.
import type { CoachAttribute, CoachCondition, CoachPositionTarget } from '../gameData';
import { PLAYER_PACK_META } from '../shop';

export const ATTRIBUTE_LABEL: Record<CoachAttribute, string> = {
  pace: 'Ritmo', shooting: 'Finalização', passing: 'Passe', dribbling: 'Drible',
  defending: 'Defesa', physical: 'Físico', composure: 'Compostura', vision: 'Visão', all: 'Tudo',
};

export const TARGET_LABEL: Record<CoachPositionTarget, string> = {
  ALL: 'Todo o elenco', GK: 'Goleiro', DEF: 'Defensores', MID: 'Meias', ATT: 'Atacantes', BACKLINE: 'Goleiro e defensores',
};

export function conditionLabel(condition: CoachCondition): string {
  switch (condition.type) {
    case 'formationIs': return `Na formação ${condition.value}`;
    case 'losing': return 'Perdendo';
    case 'leading': return 'Vencendo';
    case 'drawing': return 'Empatando';
    case 'knockout': return 'No mata-mata';
    case 'final': return 'Na final';
    case 'scored': return 'Depois de marcar';
    case 'assisted': return 'Depois de assistir';
    case 'rarityIn': return `Cartas ${condition.rarities.map(rarity => PLAYER_PACK_META[rarity]?.label ?? rarity).join(', ')}`;
  }
}
