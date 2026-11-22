import { describe, expect, it } from 'vitest';
import {
  AMULETS, AMULET_SLOTS, amuletById, amuletByKey, amuletMultiplier, amuletMultiplierFromReport, amuletNote, amuletPays, amuletValidUntil,
  buildAmuletReport, isAmuletUsable, normalizeAmulets,
} from './amulets';
import { eventCardStarts } from './album';
import { evaluateGameEvent, GAME_EVENTS } from './events';
import { inventoryItem } from './inventory';
import { evaluateSeasonMission, DAILY_SEASON_MISSIONS, type SeasonMissionRow } from './seasonMissions';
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
      faro: { currency: 'coins', price: 200 },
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
  const goalsEvent = GAME_EVENTS.find(event => [...event.objectives, ...(event.choices?.flatMap(choice => choice.objectives) ?? [])].some(objective => objective.unit === 'goals'))!;
  const objectivesOf = (event: typeof goalsEvent) => [...event.objectives, ...(event.choices?.flatMap(choice => choice.objectives) ?? [])];

  it('os objetivos de gols, vitórias e competições carregam a unidade, e os de título e goleada não', () => {
    const all = GAME_EVENTS.flatMap(objectivesOf);
    expect(all.filter(objective => objective.unit === 'goals').length).toBeGreaterThan(0);
    expect(all.filter(objective => objective.unit === 'wins').length).toBeGreaterThan(0);
    expect(all.filter(objective => objective.unit === 'competitions').length).toBeGreaterThan(0);
    for (const objective of all) {
      if (/campe|título|titulo|5 gols de diferença|sem sofrer gol/i.test(objective.label)) expect(objective.unit, objective.label).toBeUndefined();
    }
  });

  it('todo objetivo que conta gols, vitórias ou competições concluídas leva a unidade do amuleto', () => {
    // Guarda para objetivos futuros: pelo texto do rótulo, quem conta isso precisa de `unit`.
    const all = GAME_EVENTS.flatMap(objectivesOf);
    for (const objective of all) {
      if (/^Marque \d+ gols/.test(objective.label) && !/numa competição/.test(objective.label)) expect(objective.unit, objective.label).toBe('goals');
      if (/^Vença \d+ partidas( no| em)/.test(objective.label) && !/por 5 gols/.test(objective.label)) expect(objective.unit, objective.label).toBe('wins');
      if (/^Conclua \d+ competições/.test(objective.label)) expect(objective.unit, objective.label).toBe('competitions');
    }
  });

  it('o peso dobra só o objetivo da unidade certa, dentro da janela do evento', () => {
    const goalObjective = objectivesOf(goalsEvent).find(objective => objective.unit === 'goals')!;
    const choice = goalsEvent.choices?.find(candidate => candidate.objectives.includes(goalObjective))?.key;
    const at = goalsEvent.startsAt + 1000;
    // A competition that the objective counts (some need a club crest).
    const counted = [competition(), competition({ crestId: 'vasco' })].find(candidate => goalObjective.counts(candidate))!;
    const plain = evaluateGameEvent(goalsEvent, [{ ...counted, completedAt: at }], choice).objectives.find(objective => objective.id === goalObjective.id)!;
    const weights = buildAmuletReport(['progresso']);
    const doubled = evaluateGameEvent(goalsEvent, [{ ...counted, completedAt: at, amuletWeights: weights }], choice).objectives.find(objective => objective.id === goalObjective.id)!;
    expect(plain.progress).toBeGreaterThan(0);
    expect(doubled.progress).toBe(Math.min(plain.progress * 2, goalObjective.target));
    // O mesmo amuleto também multiplica as competições concluídas.
    const competitionsObjective = objectivesOf(goalsEvent).find(objective => objective.unit === 'competitions');
    if (competitionsObjective) {
      const a = evaluateGameEvent(goalsEvent, [competition({ completedAt: at })], choice).objectives.find(objective => objective.id === competitionsObjective.id)!;
      const b = evaluateGameEvent(goalsEvent, [competition({ completedAt: at, amuletWeights: weights })], choice).objectives.find(objective => objective.id === competitionsObjective.id)!;
      expect(b.progress).toBe(Math.min(a.progress * 2, competitionsObjective.target));
    }
  });

  it('Progresso em Dobro também duplica objetivos de vitórias', () => {
    const sourceEvent = GAME_EVENTS.find(event => objectivesOf(event).some(objective => objective.unit === 'wins'))!;
    const winObjective = objectivesOf(sourceEvent).find(objective => objective.unit === 'wins')!;
    const counted = [competition(), competition({ crestId: 'vasco' })].find(candidate => winObjective.counts(candidate))!;
    const choice = sourceEvent.choices?.find(candidate => candidate.objectives.includes(winObjective))?.key;
    const at = sourceEvent.startsAt + 1000;
    const event = { ...sourceEvent, startsAt: at, endsAt: at + 1, objectives: [winObjective], choices: undefined };
    const plain = evaluateGameEvent(event, [{ ...counted, completedAt: at }], choice).objectives[0]!;
    const doubled = evaluateGameEvent(event, [{ ...counted, completedAt: at, amuletWeights: buildAmuletReport(['progresso']) }], choice).objectives[0]!;
    expect(plain.progress).toBeGreaterThan(0);
    expect(doubled.progress).toBe(Math.min(plain.progress * 2, winObjective.target));
  });

  it('Progresso em Dobro conta competições em dobro nas missões de concluir, mas não nas de pontos', () => {
    const mission = DAILY_SEASON_MISSIONS.find(definition => definition.rule.kind === 'competitions' && !definition.rule.mode && !definition.rule.minDifficulty)!;
    const period = { start: 0, end: 10_000 };
    const row = (weight?: number): SeasonMissionRow => ({ mode: 'solo', difficultyId: 'gold', finishStage: 'champion', champion: true, points: 50, completedAt: 5, ...(weight ? { weight } : {}) });
    expect(evaluateSeasonMission(mission, [row()], period).progress).toBe(1);
    expect(evaluateSeasonMission(mission, [row(2)], period).progress).toBe(2);
    const points = DAILY_SEASON_MISSIONS.find(definition => definition.rule.kind === 'points');
    if (points) expect(evaluateSeasonMission(points, [row(2)], period).progress).toBe(evaluateSeasonMission(points, [row()], period).progress);
  });
});
