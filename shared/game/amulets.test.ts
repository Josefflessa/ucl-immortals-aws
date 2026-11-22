import { describe, expect, it } from 'vitest';
import {
  AMULETS, AMULET_SLOTS, amuletById, amuletByKey, amuletMultiplier, amuletMultiplierFromReport, amuletNote, amuletPays, amuletValidUntil,
  buildAmuletReport, isAmuletUsable, normalizeAmulets,
} from './amulets';
import { eventCardStarts } from './album';
import { evaluateGameEvent, GAME_EVENTS } from './events';
import { inventoryItem } from './inventory';
import { evaluateSeasonMission, DAILY_SEASON_MISSIONS, WEEKLY_SEASON_MISSIONS, type SeasonMissionRow } from './seasonMissions';
import { GALA_MAIN_EVENT } from './mainEvents';
import { EVENT_UNIQUE_CARDS } from './gameData';
import type { CareerCompetition } from './achievements';

const inEvent = GALA_MAIN_EVENT.startsAt + 1000;
const ctx = (extra = {}) => ({ difficultyId: 'gold', goals: 5, wins: 3, eventStarts: true, now: inEvent, ...extra });

describe('catálogo de amuletos', () => {
  it('todo amuleto está no inventário como consumível, com arte e chave própria', () => {
    for (const amulet of AMULETS) {
      expect(amuletByKey(amulet.key)).toBe(amulet);
      expect(amuletById(amulet.id)).toBe(amulet);
      expect(inventoryItem(amulet.key)).toMatchObject({ kind: 'consumable', name: amulet.name, icon: amulet.icon });
      expect(amulet.icon).toMatch(/^\/amuletos\/[a-z-]+\.webp$/);
      expect(`${amulet.name}${amulet.effectText}${amulet.detail}`).not.toContain(';');
    }
    expect(amuletById('nada')).toBeNull();
    expect(amuletById('gols')).toBeNull();
    expect(amuletByKey('consumable:competicao')).toBeNull();
  });

  it('só o amuleto do evento vence junto com o evento', () => {
    const faro = amuletById('faro')!;
    expect(amuletValidUntil(faro)).toBe(GALA_MAIN_EVENT.endsAt);
    expect(isAmuletUsable(faro, inEvent)).toBe(true);
    expect(isAmuletUsable(faro, GALA_MAIN_EVENT.endsAt)).toBe(false);
    expect(isAmuletUsable(faro, GALA_MAIN_EVENT.startsAt - 1)).toBe(false);
    expect(amuletValidUntil(amuletById('cofre')!)).toBeUndefined();
    expect(isAmuletUsable(amuletById('cofre')!, 0)).toBe(true);
  });

  it('mantém os preços aprovados no catálogo', () => {
    expect(Object.fromEntries(AMULETS.map(amulet => [amulet.id, amulet.shop]))).toEqual({
      cofre: { currency: 'prestige', price: 50, eventId: GALA_MAIN_EVENT.id },
      recompensa: { currency: 'coins', price: 400 },
      progresso: { currency: 'coins', price: 800 },
      titularidade: { currency: 'prestige', price: 100, eventId: GALA_MAIN_EVENT.id },
      faro: { currency: 'coins', price: 300 },
    });
  });
});

describe('escolha e multiplicadores', () => {
  it('aceita só ids válidos e no máximo dois slots, repetidos incluídos', () => {
    expect(normalizeAmulets(['cofre', 'nada', 'cofre', 'progresso'])).toEqual(['cofre', 'cofre']);
    expect(normalizeAmulets('cofre')).toEqual([]);
    expect(normalizeAmulets(undefined)).toEqual([]);
    expect(normalizeAmulets(['progresso', 'progresso', 'faro']).length).toBe(AMULET_SLOTS);
  });

  it('cada amuleto igual soma +100%: um dá x2 e dois dão x3', () => {
    expect(amuletMultiplier([], 'coins')).toBe(1);
    expect(amuletMultiplier(['cofre'], 'coins')).toBe(2);
    expect(amuletMultiplier(['cofre', 'cofre'], 'coins')).toBe(3);
    expect(amuletMultiplier(['cofre', 'progresso'], 'coins')).toBe(2);
    expect(buildAmuletReport(['cofre', 'progresso'])).toMatchObject({ used: ['cofre', 'progresso'], coins: 2, goals: 2, wins: 2, reward: 1, starts: 1, prestige: 1, competitions: 2 });
    expect(buildAmuletReport(['progresso', 'progresso'])).toMatchObject({ goals: 3, wins: 3, competitions: 3 });
  });

  it('lê o multiplicador do relatório com segurança', () => {
    expect(amuletMultiplierFromReport(2)).toBe(2);
    expect(amuletMultiplierFromReport(3)).toBe(3);
    for (const bad of [null, undefined, 0, -1, 1.5, 4, 'x', 99]) expect(amuletMultiplierFromReport(bad)).toBe(1);
  });
});

describe('quando o amuleto rende', () => {
  const pays = (id: string, extra = {}) => amuletPays(amuletById(id)!, ctx(extra));

  it('só vale de Bronze a Imortal', () => {
    for (const id of AMULETS.map(amulet => amulet.id)) expect(pays(id, { difficultyId: 'custom' }), id).toBe(false);
  });

  it('Progresso rende ao concluir a competição, e Titularidade só com Única de evento', () => {
    expect(pays('progresso')).toBe(true);
    expect(pays('progresso', { goals: 0, wins: 0 })).toBe(true);
    expect(pays('titularidade', { eventStarts: false })).toBe(false);
    expect(pays('cofre')).toBe(true);
    expect(pays('recompensa')).toBe(true);
  });

  it('o Faro só rende no Lendário e no Imortal, com gols, e com o evento ativo', () => {
    expect(pays('faro')).toBe(false);
    expect(pays('faro', { difficultyId: 'legendary' })).toBe(true);
    expect(pays('faro', { difficultyId: 'immortal', goals: 0 })).toBe(false);
    expect(pays('faro', { difficultyId: 'immortal', now: GALA_MAIN_EVENT.endsAt + 1 })).toBe(false);
  });

  it('avisa por que o amuleto não renderia na escolha', () => {
    const faro = amuletById('faro')!;
    expect(amuletNote(faro, 'gold', inEvent)).toBe('Só rende no Lendário e no Imortal.');
    expect(amuletNote(faro, 'immortal', inEvent)).toBeNull();
    expect(amuletNote(faro, 'immortal', GALA_MAIN_EVENT.endsAt)).toBe('Evento encerrado.');
    expect(amuletNote(amuletById('cofre')!, 'custom')).toBe('Só vale de Bronze a Imortal.');
    expect(amuletNote(amuletById('cofre')!, 'bronze')).toBeNull();
  });
});

describe('titularidade em dobro', () => {
  const cardId = EVENT_UNIQUE_CARDS[0].id;
  const match = (home: string) => ({ homeTeamId: home, awayTeamId: 'x', startingLineups: { home: [cardId], away: [] as string[] } });
  const results = [match('me'), match('me'), match('me'), match('me'), match('me')];

  it('conta em dobro todas as titularidades da competição e nunca mexe sem o amuleto', () => {
    expect(eventCardStarts(results, 'me').get(cardId)).toBe(5);
    expect(eventCardStarts(results, 'me', 2).get(cardId)).toBe(10);
    expect(eventCardStarts(results, 'me', 3).get(cardId)).toBe(15);
    expect(eventCardStarts(results.slice(0, 2), 'me', 2).get(cardId)).toBe(4);
    expect(eventCardStarts(results, 'me', 0).get(cardId)).toBe(5);
  });
});

describe('contadores de eventos e missões', () => {
  const competition = (extra: Partial<CareerCompetition> = {}): CareerCompetition => ({
    difficultyId: 'immortal', mode: 'solo', finishStage: 'semifinalist', champion: false, wins: 6, draws: 1, losses: 3, games: 10,
    goals: 20, goalsAgainst: 8, humanPlayers: null, coachId: null, crestId: null, completedAt: 0, rankingPoints: 10,
    topPlayerGoals: 5, topPlayerAssists: 3, topKeeperSaves: 0, topPlayerOverall: 90, finalStarterIds: [], ...extra,
  });
  const objectivesOf = (event: (typeof GAME_EVENTS)[number]) => [...event.objectives, ...(event.choices?.flatMap(choice => choice.objectives) ?? [])];
  const crests = ['corinthians', 'palmeiras', 'vasco', 'manchester-united', null];
  const career = { version: 1, winsBy5: 3, cleanSheets: 3 } as unknown as CareerCompetition['career'];

  it('a competição que entra no objetivo conta em dobro, seja qual for o objetivo (gols, vitórias, goleadas, títulos, fases, limites)', () => {
    let checked = 0;
    for (const event of GAME_EVENTS) {
      for (const objective of objectivesOf(event)) {
        const choice = event.choices?.find(candidate => candidate.objectives.includes(objective))?.key;
        const at = event.startsAt + 1000;
        const solo = { ...event, startsAt: at, endsAt: at + 1, objectives: [objective], choices: undefined };
        // Uma competição campeã e sem gols sofridos entra em quase todo objetivo; testamos com a primeira que entrar.
        const base = [true, false].flatMap(champion => crests.map(crestId => competition({ champion, finishStage: champion ? 'champion' : 'semifinalist', goalsAgainst: 2, crestId, career, completedAt: at })))
          .find(candidate => objective.counts(candidate));
        if (!base) continue;
        const plain = evaluateGameEvent(solo, [base], choice).objectives[0]!;
        const doubled = evaluateGameEvent(solo, [{ ...base, amuletWeight: buildAmuletReport(['progresso']).competitions }], choice).objectives[0]!;
        expect(doubled.progress, objective.label).toBe(Math.min(plain.progress * 2, objective.target));
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('dois Progressos em Dobro dão x3 e a competição que não entra no objetivo não ganha nada', () => {
    const event = GAME_EVENTS.find(candidate => objectivesOf(candidate).some(objective => /^Conclua \d+ competições no Imortal/.test(objective.label)))!;
    const objective = objectivesOf(event).find(candidate => /^Conclua \d+ competições no Imortal/.test(candidate.label))!;
    const choice = event.choices?.find(candidate => candidate.objectives.includes(objective))?.key;
    const at = event.startsAt + 1000;
    const solo = { ...event, startsAt: at, endsAt: at + 1, objectives: [{ ...objective, target: 99 }], choices: undefined };
    const triple = buildAmuletReport(['progresso', 'progresso']).competitions;
    expect(evaluateGameEvent(solo, [competition({ completedAt: at, amuletWeight: triple })], choice).objectives[0]!.progress).toBe(3);
    expect(evaluateGameEvent(solo, [competition({ difficultyId: 'gold', completedAt: at, amuletWeight: triple })], choice).objectives[0]!.progress).toBe(0);
  });

  it('o passe dobra as missões que contam, menos as de variedade', () => {
    const period = { start: 0, end: 10_000 };
    const row = (weight?: number): SeasonMissionRow => ({ mode: 'solo', difficultyId: 'gold', finishStage: 'champion', champion: true, points: 50, completedAt: 5, ...(weight ? { weight } : {}) });
    for (const kind of ['competitions', 'champion', 'reach', 'points'] as const) {
      const mission = [...DAILY_SEASON_MISSIONS, ...WEEKLY_SEASON_MISSIONS].find(definition => definition.rule.kind === kind && !definition.rule.mode && !definition.rule.minDifficulty)!;
      const plain = evaluateSeasonMission(mission, [row()], period);
      const doubled = evaluateSeasonMission(mission, [row(2)], period);
      expect(doubled.progress, kind).toBe(Math.min(plain.progress * 2, plain.target));
    }
    const variety = [...DAILY_SEASON_MISSIONS, ...WEEKLY_SEASON_MISSIONS].find(definition => definition.rule.kind === 'distinct_days')!;
    expect(evaluateSeasonMission(variety, [row(2)], period).progress).toBe(evaluateSeasonMission(variety, [row()], period).progress);
  });
});
