import { describe, expect, it } from 'vitest';
import type { CareerCompetition } from './achievements';
import { AVATAR_FRAME_BY_KEY, evaluateGameEvent, GAME_EVENT_BY_ID, GAME_EVENTS, gameEventStatus, NEYMAR_CARD_IDS } from './events';
import { ALL_UNIQUE_CARDS, PLAYERS } from './gameData';
import { NAME_STYLE_BY_KEY } from './nameStyles';
import { PITCH_SKIN_BY_KEY } from './pitchSkins';
import { PROFILE_COVER_BY_KEY } from '../profileCovers';
import { CLASH_SKIN_BY_KEY, isClashSkinKey } from './clashSkins';

// Meia-noite de Brasília (UTC-3), como em events.ts.
const brasiliaMidnight = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day, 3);

const event = GAME_EVENT_BY_ID.get('neymar-2026')!;

function competition(patch: Partial<CareerCompetition> = {}): CareerCompetition {
  return {
    difficultyId: 'gold', mode: 'solo', finishStage: 'champion', champion: true,
    wins: 7, draws: 1, losses: 0, games: 8, goals: 20, goalsAgainst: 5, humanPlayers: null,
    coachId: null, crestId: null, completedAt: event.startsAt + 1000, rankingPoints: 0,
    topPlayerGoals: 0, topPlayerAssists: 0, topKeeperSaves: 0, topPlayerOverall: 0,
    finalStarterIds: ['neymar_psg', 'messi'],
    ...patch,
  };
}

describe('evento O Príncipe (Neymar)', () => {
  it('dá a Única do Neymar no Barcelona, que existe entre as Únicas de evento', () => {
    expect(event.rewardCardId).toBe('neymar_barca_unico');
    expect(ALL_UNIQUE_CARDS.some(card => card.id === 'neymar_barca_unico' && card.club === 'Barcelona')).toBe(true);
  });

  it('conta só títulos no Ouro ou acima com um Neymar entre os titulares da final', () => {
    const counted = evaluateGameEvent(event, [
      competition(),
      competition({ difficultyId: 'immortal', finalStarterIds: ['neymar_unico'] }),
      competition({ difficultyId: 'silver' }),                              // abaixo do Ouro
      competition({ champion: false, finishStage: 'runnerUp' }),            // perdeu a final
      competition({ finalStarterIds: ['messi', 'suarez'] }),                // sem Neymar na final
      competition({ finalStarterIds: [] }),                                 // sem final registrada
      competition({ completedAt: event.startsAt - 1 }),                     // antes do evento
    ]);
    expect(counted.objectives[0].progress).toBe(2);
    expect(counted.completed).toBe(false);
  });

  it('completa com 4 títulos válidos', () => {
    const career = ['neymar', 'neymar_santos', 'neymar_al_hilal_2023_24', 'neymar_barca_unico']
      .map(id => competition({ finalStarterIds: [id] }));
    expect(evaluateGameEvent(event, career).completed).toBe(true);
  });

  it('para de contar na meta depois de concluído', () => {
    const career = Array.from({ length: 9 }, () => competition({ finalStarterIds: ['neymar'] }));
    const result = evaluateGameEvent(event, career);
    expect(result.objectives[0]).toMatchObject({ progress: event.objectives[0].target, target: event.objectives[0].target, done: true });
    expect(result.completed).toBe(true);
  });

  it('reconhece todas as versões do Neymar do catálogo', () => {
    const neymars = [...PLAYERS, ...ALL_UNIQUE_CARDS]
      .filter(card => card.fullName === 'Neymar da Silva Santos Júnior' || card.basePlayerId === 'neymar')
      .map(card => card.id);
    expect(neymars.length).toBeGreaterThanOrEqual(5);
    for (const id of neymars) expect(NEYMAR_CARD_IDS.has(id)).toBe(true);
  });
});

describe('eventos de gramado (Noite de Champions, Imortal, Carnaval)', () => {
  const ids = ['gramado-noite-de-champions-2026', 'gramado-imortal-2026', 'gramado-carnaval-2026'];
  const pitchEvents = ids.map(id => GAME_EVENT_BY_ID.get(id)!);

  it('dão os gramados de evento', () => {
    expect(pitchEvents.map(e => e.rewardPitchKey)).toEqual(['champions-night', 'immortal', 'carnival']);
  });

  it('somam as vitórias por 5+ gols de cada competição no Lendário ou acima', () => {
    const pitchEvent = pitchEvents[0];
    const at = pitchEvent.startsAt + 1000;
    const facts = (winsBy5: number) => ({ winsBy5 }) as unknown as CareerCompetition['career'];
    const result = evaluateGameEvent(pitchEvent, [
      competition({ difficultyId: 'legendary', completedAt: at, career: facts(8) }),
      competition({ difficultyId: 'immortal', completedAt: at, career: facts(7) }),
      competition({ difficultyId: 'gold', completedAt: at, career: facts(9) }),                      // abaixo do Lendário
      competition({ difficultyId: 'legendary', completedAt: pitchEvent.startsAt - 1, career: facts(9) }), // antes do evento
      competition({ difficultyId: 'legendary', completedAt: at, career: null }),                      // competição antiga, sem o dado
    ]);
    expect(result.objectives[0].progress).toBe(15);
    expect(result.completed).toBe(false);
    const done = evaluateGameEvent(pitchEvent, [competition({ difficultyId: 'legendary', completedAt: at, career: facts(20) })]);
    expect(done.completed).toBe(true);
  });
});

describe('evento relâmpago Halloween', () => {
  const halloween = GAME_EVENT_BY_ID.get('gramado-halloween-2026')!;
  const facts = (winsBy5: number) => ({ winsBy5 }) as unknown as CareerCompetition['career'];

  it('dá o gramado Halloween, que só sai no evento', () => {
    expect(halloween.rewardPitchKey).toBe('halloween');
    expect(PITCH_SKIN_BY_KEY.get('halloween')).toMatchObject({ eventOnly: expect.any(String) });
    expect(PITCH_SKIN_BY_KEY.get('halloween')?.shopPrice).toBeUndefined();
  });

  it('vale de 31/10 até 5/11/2026 inclusive (horário de Brasília) e some depois', () => {
    expect(gameEventStatus(halloween, Date.UTC(2026, 9, 31, 2, 59, 59))).toBe('upcoming');
    expect(gameEventStatus(halloween, Date.UTC(2026, 9, 31, 3))).toBe('active');
    expect(gameEventStatus(halloween, Date.UTC(2026, 10, 6, 2, 59, 59))).toBe('active'); // 5/11, 23:59:59 em Brasília
    expect(gameEventStatus(halloween, Date.UTC(2026, 10, 6, 3))).toBe('ended');
  });

  it('completa com 20 goleadas no Lendário ou acima dentro da janela', () => {
    const at = halloween.startsAt + 1000;
    const partial = evaluateGameEvent(halloween, [
      competition({ difficultyId: 'legendary', completedAt: at, career: facts(6) }),
      competition({ difficultyId: 'gold', completedAt: at, career: facts(9) }),                         // abaixo do Lendário
      competition({ difficultyId: 'immortal', completedAt: halloween.startsAt - 1, career: facts(9) }), // antes do evento
      competition({ difficultyId: 'immortal', completedAt: halloween.endsAt, career: facts(9) }),       // já encerrado
    ]);
    expect(partial.objectives[0]).toMatchObject({ progress: 6, target: 20, done: false });
    expect(partial.completed).toBe(false);
    const done = evaluateGameEvent(halloween, [
      competition({ difficultyId: 'legendary', completedAt: at, career: facts(6) }),
      competition({ difficultyId: 'immortal', completedAt: halloween.endsAt - 1, career: facts(14) }),
    ]);
    expect(done.completed).toBe(true);
  });
});

describe('eventos Ídolos do Brasileirão', () => {
  const ids = ['idolo-rai-2026', 'idolo-romario-2026', 'idolo-cassio-2026', 'idolo-djalminha-2026', 'idolo-dinamite-2026'];
  const idols = ids.map(id => GAME_EVENT_BY_ID.get(id)!);

  it('cada um dá uma Única brasileira do clube do ídolo', () => {
    const clubs = ['São Paulo', 'Flamengo', 'Corinthians', 'Palmeiras', 'Vasco'];
    idols.forEach((idol, index) => {
      const card = ALL_UNIQUE_CARDS.find(c => c.id === idol.rewardCardId);
      expect(card?.nation).toBe('Brasil');
      expect(card?.club).toBe(clubs[index]);
    });
  });

  it('só contam competições no Imortal com o escudo do clube', () => {
    const dinamite = idols[4];
    const at = dinamite.startsAt + 1000;
    const result = evaluateGameEvent(dinamite, [
      competition({ difficultyId: 'immortal', crestId: 'vasco', goals: 40, completedAt: at }),
      competition({ difficultyId: 'legendary', crestId: 'vasco', goals: 40, completedAt: at }),   // abaixo do Imortal
      competition({ difficultyId: 'immortal', crestId: 'flamengo', goals: 40, completedAt: at }), // outro escudo
    ]);
    expect(result.objectives[0].progress).toBe(40);
    expect(result.objectives[1].progress).toBe(1);
  });
});

describe('mini-evento Noites de Neon', () => {
  const vice = GAME_EVENT_BY_ID.get('noites-de-neon-2026')!;

  it('entrega moldura, capa, estilo de nome e Única, todos só do evento', () => {
    expect(vice.frameKey).toBe('noites-de-neon');
    expect(AVATAR_FRAME_BY_KEY.get('noites-de-neon')).toMatchObject({ rewardOnly: expect.any(String) });
    expect(PROFILE_COVER_BY_KEY.get(vice.rewardProfileCoverKey!)).toMatchObject({ rewardOnly: expect.any(String) });
    expect(vice.rewardNameStyles).toBeUndefined(); // entregue sozinho, sem escolha
    expect(vice.rewardNameStyleKey).toBe('noites-de-neon');
    expect(NAME_STYLE_BY_KEY.get(vice.rewardNameStyleKey!)?.shopPrice).toBeUndefined();
    expect(ALL_UNIQUE_CARDS.some(card => card.id === vice.rewardCardId)).toBe(true);
  });

  it('dura uma semana, de 18/11 a 24/11 inclusive (horário de Brasília)', () => {
    expect(vice.endsAt - vice.startsAt).toBe(7 * 24 * 60 * 60 * 1000);
    expect(gameEventStatus(vice, Date.UTC(2026, 10, 18, 2, 59, 59))).toBe('upcoming');
    expect(gameEventStatus(vice, Date.UTC(2026, 10, 18, 3))).toBe('active');
    expect(gameEventStatus(vice, Date.UTC(2026, 10, 25, 2, 59, 59))).toBe('active');
    expect(gameEventStatus(vice, Date.UTC(2026, 10, 25, 3))).toBe('ended');
  });

  it('exige 20 competições vencidas no Imortal dentro da janela', () => {
    const at = vice.startsAt + 1000;
    const partial = evaluateGameEvent(vice, [
      competition({ difficultyId: 'immortal', completedAt: at, wins: 30 }),
      competition({ difficultyId: 'immortal', completedAt: at, wins: 30, champion: false, finishStage: 'runnerUp' }),
      competition({ difficultyId: 'immortal', completedAt: at, wins: 30, partial: true }),
      competition({ difficultyId: 'legendary', completedAt: at, wins: 30 }),
      competition({ difficultyId: 'immortal', completedAt: vice.endsAt, wins: 30 }),
    ]);
    expect(partial.objectives[0]).toMatchObject({ progress: 1, target: 20, done: false });
    expect(partial.completed).toBe(false);
    const done = evaluateGameEvent(vice, Array.from({ length: 20 }, () => competition({ difficultyId: 'immortal', completedAt: vice.endsAt - 1 })));
    expect(done.completed).toBe(true);
  });
});

describe('mini-evento O Grande Dinamarquês (Schmeichel Valhalla)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const event = GAME_EVENT_BY_ID.get('schmeichel-valhalla-2026')!;

  it('dá só a Única do Schmeichel Valhalla, que existe no catálogo de Únicas de evento', () => {
    expect(event.rewardCardId).toBe('schmeichel_valhalla_unico');
    expect(ALL_UNIQUE_CARDS.find(card => card.id === event.rewardCardId)).toMatchObject({ position: 'GK', club: 'Manchester United' });
    expect(event.frameKey ?? event.rewardProfileCoverKey ?? event.rewardNameStyleKey).toBeUndefined();
  });

  it('dura uma semana, de 23/11 a 29/11 inclusive (horário de Brasília)', () => {
    expect(event.endsAt - event.startsAt).toBe(7 * DAY);
    expect(gameEventStatus(event, Date.UTC(2026, 10, 23, 2, 59, 59))).toBe('upcoming');
    expect(gameEventStatus(event, Date.UTC(2026, 10, 23, 3))).toBe('active');
    expect(gameEventStatus(event, Date.UTC(2026, 10, 30, 2, 59, 59))).toBe('active');
    expect(gameEventStatus(event, Date.UTC(2026, 10, 30, 3))).toBe('ended');
  });

  it('só conta títulos no Imortal com o escudo do Manchester United, e a segunda meta limita os gols sofridos', () => {
    const at = event.startsAt + 1000;
    const united = (patch: Parameters<typeof competition>[0]) => competition({ difficultyId: 'immortal', crestId: 'manchester-united', completedAt: at, ...patch });
    const result = evaluateGameEvent(event, [
      united({ goalsAgainst: 5 }),
      united({ goalsAgainst: 6 }),
      united({ goalsAgainst: 7 }), // título com gols demais: só conta na primeira meta
      united({ champion: false, finishStage: 'runnerUp', goalsAgainst: 0 }), // vice não conta
      competition({ difficultyId: 'legendary', crestId: 'manchester-united', completedAt: at, goalsAgainst: 0 }), // abaixo do Imortal
      competition({ difficultyId: 'immortal', crestId: 'arsenal', completedAt: at, goalsAgainst: 0 }), // outro escudo
    ]);
    expect(result.objectives[0]).toMatchObject({ progress: 3, target: 6, done: false });
    expect(result.objectives[1]).toMatchObject({ progress: 2, target: 2, done: true });
    expect(result.completed).toBe(false);
    const all = evaluateGameEvent(event, Array.from({ length: 6 }, () => united({ goalsAgainst: 4 })));
    expect(all.completed).toBe(true);
  });

});

describe('mini-evento O Herói da Final (Sosa Libertadores)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const event = GAME_EVENT_BY_ID.get('sosa-libertadores-2026')!;

  it('dá só a Única do Sosa, que existe no catálogo de Únicas de evento', () => {
    expect(event.rewardCardId).toBe('sosa_libertadores_unico');
    expect(ALL_UNIQUE_CARDS.find(card => card.id === event.rewardCardId)).toMatchObject({ position: 'LW', club: 'Palmeiras' });
    expect(event.frameKey ?? event.rewardProfileCoverKey ?? event.rewardNameStyleKey).toBeUndefined();
  });

  it('dura uma semana, de 28/11 a 4/12 inclusive (horário de Brasília)', () => {
    expect(event.endsAt - event.startsAt).toBe(7 * DAY);
    expect(gameEventStatus(event, Date.UTC(2026, 10, 28, 2, 59, 59))).toBe('upcoming');
    expect(gameEventStatus(event, Date.UTC(2026, 10, 28, 3))).toBe('active');
    expect(gameEventStatus(event, Date.UTC(2026, 11, 5, 2, 59, 59))).toBe('active');
    expect(gameEventStatus(event, Date.UTC(2026, 11, 5, 3))).toBe('ended');
  });

  it('só conta títulos no Imortal com no máximo 3 gols sofridos na competição', () => {
    const at = event.startsAt + 1000;
    const title = (patch: Parameters<typeof competition>[0]) => competition({ difficultyId: 'immortal', completedAt: at, goalsAgainst: 2, ...patch });
    const result = evaluateGameEvent(event, [
      title({ goalsAgainst: 3 }),
      title({ goalsAgainst: 4 }), // gols demais
      title({ champion: false, finishStage: 'runnerUp' }), // vice não conta
      competition({ difficultyId: 'legendary', completedAt: at, goalsAgainst: 0 }), // abaixo do Imortal
    ]);
    expect(result.objectives[0]).toMatchObject({ progress: 1, target: 4, done: false });
    expect(evaluateGameEvent(event, Array.from({ length: 4 }, () => title({}))).completed).toBe(true);
  });
});

describe('calendário dos eventos', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const rewardType = (e: (typeof GAME_EVENTS)[number]) =>
    e.rewardCoachId ? 'coach' : e.rewardCardId ? 'card' : e.rewardPitchKey ? 'pitch' : e.rewardClashSkinKey ? 'clash' : e.rewardNameStyles ? 'name' : 'frame';
  const upcoming = GAME_EVENTS
    // Halloween, Noites de Neon and the Confronto series (Saturdays, 7 days) are outside the regular calendar.
    .filter(e => e.id !== 'gramado-halloween-2026' && e.id !== 'noites-de-neon-2026' && e.id !== 'schmeichel-valhalla-2026' && e.id !== 'sosa-libertadores-2026' && e.id !== 'escolha-italiana-2026' && !e.rewardClashSkinKey && e.startsAt > GAME_EVENT_BY_ID.get('gramado-noite-de-champions-2026')!.startsAt)
    .sort((a, b) => a.startsAt - b.startsAt);

  it('depois da Noite de Champions, começam quarta e domingo alternados e duram 14 dias', () => {
    expect(upcoming).toHaveLength(16);
    upcoming.forEach((e, index) => {
      // Horário de Brasília (UTC-3): meia-noite local cai às 03:00 UTC do mesmo dia.
      expect(new Date(e.startsAt).getUTCDay()).toBe(index % 2 === 0 ? 3 : 0);
      expect(e.endsAt - e.startsAt).toBe(14 * DAY);
      if (index > 0) expect(e.startsAt - upcoming[index - 1].startsAt).toBe((index % 2 === 0 ? 3 : 4) * DAY);
    });
  });

  it('não repetem o tipo de recompensa em eventos seguidos', () => {
    upcoming.slice(1).forEach((e, index) => expect(rewardType(e)).not.toBe(rewardType(upcoming[index])));
  });
});

describe('mini-evento Gigantes da Bota', () => {
  const event = GAME_EVENT_BY_ID.get('escolha-italiana-2026')!;

  it('oferece quatro clubes e uma missão de dez títulos lendários com o escudo escolhido', () => {
    expect(event.choices?.map(choice => [choice.key, choice.crestId, choice.rewardClashSkinKey])).toEqual([
      ['juventus', 'juventus', 'juventus'], ['milan', 'milan', 'milan'],
      ['inter-milan', 'inter-milan', 'inter-milan'], ['napoli', 'napoli', 'napoli'],
    ]);
    const objective = event.choices![0].objectives[0];
    expect(objective.target).toBe(10);
    expect(objective.counts(competition({ difficultyId: 'legendary', crestId: 'juventus', champion: true }))).toBe(true);
    expect(objective.counts(competition({ difficultyId: 'gold', crestId: 'juventus', champion: true }))).toBe(false);
    expect(objective.counts(competition({ difficultyId: 'immortal', crestId: 'milan', champion: true }))).toBe(false);
    expect(objective.counts(competition({ difficultyId: 'immortal', crestId: 'juventus', champion: false, finishStage: 'group' }))).toBe(false);
  });
});

describe('série Confronto (skins da abertura da partida)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const series = GAME_EVENTS.filter(e => e.rewardClashSkinKey).sort((a, b) => a.startsAt - b.startsAt);
  const regular = GAME_EVENTS.filter(e => !e.rewardClashSkinKey && !e.choices && e.endsAt - e.startsAt === 14 * DAY && e.startsAt > GAME_EVENT_BY_ID.get('gramado-noite-de-champions-2026')!.startsAt)
    .sort((a, b) => a.startsAt - b.startsAt);

  it('são cinco mini-eventos, cada um libera uma skin diferente que existe no catálogo', () => {
    expect(series).toHaveLength(5);
    const keys = series.map(e => e.rewardClashSkinKey!);
    expect(new Set(keys).size).toBe(5);
    for (const key of keys) expect(isClashSkinKey(key)).toBe(true);
    // Valhalla é do passe, nunca de um evento.
    expect(keys).not.toContain('valhalla');
  });

  it('o primeiro começa em 21/11/2026 e cada um dura 7 dias, começando num sábado e sem sobrepor o seguinte', () => {
    expect(series[0].startsAt).toBe(brasiliaMidnight(2026, 11, 21));
    series.forEach((e, index) => {
      expect(new Date(e.startsAt).getUTCDay()).toBe(6);
      expect(e.endsAt - e.startsAt).toBe(7 * DAY);
      if (index > 0) expect(e.startsAt).toBe(series[index - 1].endsAt);
    });
  });

  it('cada um cai no vão entre dois eventos regulares e nenhum vem depois do último deles', () => {
    const lastRegularStart = regular[regular.length - 1].startsAt;
    for (const e of series) {
      expect(regular.some(r => r.startsAt === e.startsAt)).toBe(false);
      const before = regular.filter(r => r.startsAt < e.startsAt).length;
      expect(before).toBeGreaterThan(0);
      expect(e.startsAt).toBeLessThan(lastRegularStart);
    }
  });

  it('a descrição da skin no catálogo cita o evento que a dá', () => {
    for (const e of series) expect(CLASH_SKIN_BY_KEY.get(e.rewardClashSkinKey!)?.earnedIn).toContain(e.name);
  });

  it('nenhuma meta se completa sozinha', () => {
    for (const e of series) {
      expect(e.objectives.length).toBeGreaterThanOrEqual(2);
      expect(evaluateGameEvent(e, []).completed).toBe(false);
    }
  });
});
