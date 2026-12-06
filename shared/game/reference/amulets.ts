import { AMULETS, AMULET_SLOTS, type AmuletDef } from '../amulets';
import { MAIN_EVENT_BY_ID } from '../mainEvents';
import type { ReferenceEntry, ReferenceFact, ReferenceSection } from './types';

const WHERE_IT_WORKS: Record<AmuletDef['effect'], string> = {
  coins: 'Modo Clássico, de Bronze a Imortal, solo e online',
  rewards: 'Modo Clássico, de Bronze a Imortal, solo e online',
  progress: 'Modo Clássico, de Bronze a Imortal, nos objetivos de eventos e mini-eventos e nas missões do passe',
  goals: 'Modo Clássico, de Bronze a Imortal, nos objetivos de eventos e mini eventos',
  wins: 'Modo Clássico, de Bronze a Imortal, nos objetivos de eventos e mini eventos',
  competitions: 'Modo Clássico, de Bronze a Imortal, nas missões do passe e nos eventos',
  starts: 'Modo Clássico, de Bronze a Imortal, nas Únicas de evento do Álbum',
  prestige: 'Modo Clássico, só no Lendário e no Imortal',
};

function whereToGet(amulet: AmuletDef): string {
  const { shop } = amulet;
  if (shop.currency === 'coins') {
    const price = `${shop.price.toLocaleString('pt-BR')} moedas da conta`;
    return amulet.eventId ? `Loja da conta, por ${price}, só enquanto o evento estiver ativo` : `Loja da conta, por ${price}`;
  }
  // Os amuletos de evento são vendidos na loja do evento principal em curso (Bola de Ouro, Panteão do Olimpo), pela moeda do evento.
  return `Loja do evento principal, por ${shop.price} da moeda do evento`;
}

function amuletEntry(amulet: AmuletDef): ReferenceEntry {
  const facts: ReferenceFact[] = [
    { label: 'O que dobra', value: amulet.effectText },
    { label: 'Duração', value: 'A próxima competição que você terminar' },
    { label: 'Onde vale', value: WHERE_IT_WORKS[amulet.effect] },
    { label: 'Onde obter', value: whereToGet(amulet) },
  ];
  return {
    id: amulet.id,
    title: amulet.name,
    icon: `amulet:${amulet.id}`,
    summary: amulet.effectText,
    accent: amulet.color,
    facts,
    blocks: [
      { heading: 'Como funciona', lines: [amulet.detail, `Há ${AMULET_SLOTS} espaços iguais e dois amuletos iguais somam, então dois dão x3.`] },
    ],
    links: [],
    keywords: ['amuleto', 'consumível', 'dobro'],
  };
}

export const amuletsSection = (): ReferenceSection => ({
  id: 'amuletos',
  title: 'Amuletos',
  icon: 'amulet:cofre',
  fontes: ['shared/game/amulets.ts', 'shared/game/mainEvents.ts'],
  entries: AMULETS.map(amuletEntry),
});
