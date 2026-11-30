import { describe, expect, it } from 'vitest';
import { PLAYERS } from './gameData';
import {
  GALA_MAIN_EVENT,
  MAIN_EVENT_DAILY_CARDS,
  MAIN_EVENT_ROTATING_RARITIES,
  PANTEAO_MAIN_EVENT,
  mainEventDailyCards,
  mainEventRotationDay,
  mainEventRotations,
  nextSaoPauloMidnight,
} from './mainEvents';

const DAY = 86_400_000;
// 12:00 in Brasília (UTC-3) on the first day of the event, and on the next ones.
const noon = (days: number) => Date.parse('2026-11-04T15:00:00.000Z') + days * DAY;

describe('rotação diária do banner do evento principal', () => {
  it('mostra quatro cartas por raridade, todas da raridade certa e sem repetir no mesmo dia', () => {
    for (const rarity of MAIN_EVENT_ROTATING_RARITIES) {
      for (const day of [0, 1, 7, 20]) {
        const cards = mainEventDailyCards(rarity, day);
        expect(cards).toHaveLength(MAIN_EVENT_DAILY_CARDS);
        expect(new Set(cards.map(card => card.id)).size).toBe(MAIN_EVENT_DAILY_CARDS);
        expect(cards.every(card => card.rarity === rarity)).toBe(true);
      }
    }
  });

  it('começa pelas melhores cartas, troca de grupo a cada dia e dá a volta no fim da lista', () => {
    const all = PLAYERS.filter(card => card.rarity === 'legendary').sort((a, b) => b.overall - a.overall || a.shortName.localeCompare(b.shortName, 'pt-BR'));
    expect(mainEventDailyCards('legendary', 0).map(card => card.id)).toEqual(all.slice(0, 4).map(card => card.id));
    expect(mainEventDailyCards('legendary', 1).map(card => card.id)).toEqual(all.slice(4, 8).map(card => card.id));
    // Depois de passar pela lista toda, volta ao começo.
    const cycle = Math.ceil(all.length / MAIN_EVENT_DAILY_CARDS);
    const seen = new Set<string>();
    for (let day = 0; day < cycle; day += 1) mainEventDailyCards('legendary', day).forEach(card => seen.add(card.id));
    expect(seen.size).toBe(all.length);
  });

  it('conta o dia do evento pelo calendário de Brasília, não por 24 horas corridas', () => {
    const justBeforeMidnight = Date.parse('2026-11-05T02:59:00.000Z'); // 23:59 de 4/11 em Brasília
    const justAfterMidnight = Date.parse('2026-11-05T03:01:00.000Z'); // 00:01 de 5/11
    expect(mainEventRotationDay(GALA_MAIN_EVENT, justBeforeMidnight)).toBe(0);
    expect(mainEventRotationDay(GALA_MAIN_EVENT, justAfterMidnight)).toBe(1);
    // Antes de abrir, vale o primeiro dia.
    expect(mainEventRotationDay(GALA_MAIN_EVENT, GALA_MAIN_EVENT.startsAt - 5 * DAY)).toBe(0);
  });

  it('a próxima meia-noite de Brasília cai às 03:00 UTC', () => {
    expect(nextSaoPauloMidnight(Date.parse('2026-11-04T15:00:00.000Z'))).toBe(Date.parse('2026-11-05T03:00:00.000Z'));
  });

  it('entrega o dia de hoje e o de amanhã, com amanhã começando quando hoje termina', () => {
    const { current, next } = mainEventRotations(GALA_MAIN_EVENT, noon(1));
    expect(current.rotationDay).toBe(1);
    expect(next).not.toBeNull();
    expect(next!.rotationDay).toBe(2);
    expect(next!.startsAt).toBe(current.endsAt);
    expect(current.cards.legendary).not.toEqual(next!.cards.legendary);
    expect(current.cards.immortal).not.toEqual(next!.cards.immortal);
    expect(current.cards.legendary).toEqual(mainEventDailyCards('legendary', 1).map(card => card.id));
  });

  it('antes de abrir mostra o primeiro dia como hoje, e no último dia não há amanhã', () => {
    const before = mainEventRotations(GALA_MAIN_EVENT, GALA_MAIN_EVENT.startsAt - 3 * DAY);
    expect(before.current.rotationDay).toBe(0);
    expect(before.current.startsAt).toBe(GALA_MAIN_EVENT.startsAt);

    const last = mainEventRotations(GALA_MAIN_EVENT, GALA_MAIN_EVENT.endsAt - 60_000);
    expect(last.next).toBeNull();
    expect(last.current.endsAt).toBe(GALA_MAIN_EVENT.endsAt);
  });
});

describe('preços do Panteão do Olimpo', () => {
  it('cobra 50 Ambrosias pelo banner de Mbappé e cinco vezes o preço comum pelos amuletos', () => {
    expect(PANTEAO_MAIN_EVENT.banner.price).toBe(50);
    expect(PANTEAO_MAIN_EVENT.storeItems['cofre-em-dobro'].price).toBe(250);
    expect(PANTEAO_MAIN_EVENT.storeItems['titularidade-em-dobro'].price).toBe(500);
    expect(PANTEAO_MAIN_EVENT.storeItems['recompensa-em-dobro'].price).toBe(500);
  });
});
