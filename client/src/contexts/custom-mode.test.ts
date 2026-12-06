// Modo Personalizado no solo: as regras chegam ao draft, aos bots e ao recrutamento, e nada da competição vai para a conta.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { draftSlotIndex, generatePlayerPackOptions, getNeededPositions } from '@shared/game/gameEngine';
import { FORMATIONS, PLAYERS } from '@shared/game/gameData';
import { createCompetitionFormat } from '@shared/game/competition';
import type { RuleSet } from '@shared/game/ruleset';
import { disciplineResultsFor, botTeamFor, RULE_PRESETS, cloneRuleSet, presetRules, STANDARD_RULES, poolFor, validateRuleSet, reserveLimitFor, createStandardRules } from '@shared/game/ruleset';
import { MAX_RESERVE_PLAYERS, VARIANT_FLAGS, hasVariant, simulateMatch } from '@shared/game/gameEngine';
import { gameReducer } from './GameContext';
import { initialState } from './game/state';
import type { GameState } from './game/state';
import { canDiscardCampaign, canPersistCampaign, canRecordCustomHistory, canRecordHistory, canWriteAccount, countsPlaytime, isCustomCompetition } from './game/tutorialGuard';

const here = resolve(__dirname, '..');
const source = (path: string) => readFileSync(resolve(here, path), 'utf8');

const classic = (patch: (rules: RuleSet) => void): RuleSet => { const rules = presetRules('classico'); patch(rules); return rules; };
const rich = () => classic(r => { r.economy.startingPoints = 1000; });
const drawn = () => classic(r => { r.build.method = 'random'; });
const hybrid = () => classic(r => { r.build.method = 'hybrid'; r.build.autoPicks = 6; });

function start(source: string | RuleSet): GameState {
  let state = gameReducer({ ...initialState, mode: 'solo', playerName: 'Teste' }, { type: 'SET_RULESET', rules: typeof source === 'string' ? presetRules(source) : source });
  state = gameReducer(state, { type: 'SET_COACH', coachId: 'guardiola' });
  state = gameReducer(state, { type: 'SET_FORMATION', formationId: '4-3-3' });
  return gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
}

function draftAll(initial: GameState): GameState {
  let state = initial;
  for (let pick = 0; pick < 13; pick += 1) {
    expect(state.draftState).not.toBeNull();
    expect(state.draftState!.currentOptions.length).toBeGreaterThan(0);
    state = gameReducer(state, { type: 'DRAFT_PLAYER', player: state.draftState!.currentOptions[0] });
  }
  return state;
}

describe('Modo Personalizado no solo', () => {
  it('retira o país do sorteio ao adicionar a carta ao elenco', () => {
    const state = start('classico');
    const option = state.draftState!.currentOptions[0];
    const next = gameReducer(state, { type: 'DRAFT_PLAYER', player: { ...option, draftDrawNation: option.nation } });
    expect(next.draftedPlayers.find(card => card?.id === option.id)?.draftDrawNation).toBeUndefined();
  });
  it('atualiza as vagas e substitui apenas opções inválidas ao mover uma carta para uma vaga vazia', () => {
    const state = start('classico');
    const formation = FORMATIONS.find(item => item.id === '4-3-3')!;
    const strikerSlot = formation.positions.findIndex(position => position.role === 'ST');
    const players: (typeof PLAYERS[number] | undefined)[] = [...PLAYERS.slice(0, 11), undefined, undefined];
    players[strikerSlot] = undefined;
    const striker = PLAYERS.find(player => player.position === 'ST')!;
    const before = { ...state, draftedPlayers: players, draftState: { ...state.draftState!, currentOptions: [striker] } };
    const after = gameReducer(before, { type: 'SWAP_PLAYERS', indexA: 0, indexB: strikerSlot });
    expect(after.draftState!.neededPositions).toEqual(getNeededPositions('4-3-3', after.draftedPlayers));
    expect(after.draftState!.neededPositions).toEqual(['GK']);
    expect(after.draftState!.currentOptions.length).toBeGreaterThan(0);
    expect(after.draftState!.currentOptions.every(player => draftSlotIndex('4-3-3', after.draftedPlayers, player) >= 0)).toBe(true);
    expect(after.draftState!.vetoesLeft).toBe(before.draftState.vetoesLeft);
    expect(after.draftState!.timerKey).toBe(before.draftState.timerKey);
    const online = gameReducer({ ...before, mode: 'online' }, { type: 'SWAP_PLAYERS', indexA: 0, indexB: strikerSlot });
    expect(online.draftState!.neededPositions).toEqual(['GK']);
    expect(online.draftState!.currentOptions).toBe(before.draftState.currentOptions);
    const exchanged = gameReducer(before, { type: 'SWAP_PLAYERS', indexA: 0, indexB: 1 });
    expect(exchanged.draftState!.currentOptions).toBe(before.draftState.currentOptions);
  });

  it('SET_RULESET congela as regras, o formato, a dificuldade e os créditos iniciais', () => {
    const rules = rich();
    const state = gameReducer(initialState, { type: 'SET_RULESET', rules });
    expect(state.ruleSet).toEqual(rules);
    expect(state.points).toBe(1000);
    expect(state.competitionFormat).toEqual(rules.format);
    const hard = gameReducer(initialState, { type: 'SET_RULESET', rules: presetRules('hardcore') });
    expect(hard.difficulty).toBe('immortal');
  });

  it('mantém os créditos personalizados ao iniciar a campanha solo', () => {
    const rules = createStandardRules();
    rules.format.rewards.points = { ...rules.format.rewards.points, goal: 40, goalDifference: 25, cleanSheet: 70 };
    rules.format.rewards.knockoutPointsEnabled = false;
    const state = gameReducer({ ...initialState, mode: 'solo' }, { type: 'SET_RULESET', rules });
    expect(state.ruleSet?.format.rewards).toEqual(rules.format.rewards);
    expect(state.competitionFormat.rewards).toEqual(rules.format.rewards);
  });

  it('regras inválidas nunca entram no estado', () => {
    const bad = cloneRuleSet(STANDARD_RULES);
    bad.build.vetoes = 101;
    expect(validateRuleSet(bad).errors.length).toBeGreaterThan(0);
    const state = gameReducer(initialState, { type: 'SET_RULESET', rules: bad });
    expect(state.ruleSet).toBeNull();
    expect(state).toBe(initialState);
  });

  it('o draft usa a quantidade de opções, os vetos e o pool das regras', () => {
    const state = start('hardcore');
    expect(state.draftState!.currentOptions).toHaveLength(3);
    expect(state.draftState!.vetoesLeft).toBe(0);
    const vetoed = gameReducer(state, { type: 'VETO_DRAFT' });
    expect(vetoed.draftState!.vetoesLeft).toBe(0);
    expect(vetoed.draftState!.currentOptions).toBe(state.draftState!.currentOptions);

    const legends = start('so-lendas');
    expect(legends.draftState!.currentOptions.every(card => card.rarity === 'legendary' || card.rarity === 'immortal')).toBe(true);
  });

  it('o oficial segue igual: 6 opções, 4 vetos e catálogo inteiro', () => {
    let state = gameReducer({ ...initialState, mode: 'solo' }, { type: 'SET_FORMATION', formationId: '4-3-3' });
    state = gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
    expect(state.ruleSet).toBeNull();
    expect(state.draftState!.currentOptions).toHaveLength(6);
    expect(state.draftState!.vetoesLeft).toBe(4);
  });

  it('um modelo só de lendas monta o elenco, os bots e a campanha do começo ao fim com cartas do pool', () => {
    const rules = presetRules('so-lendas');
    const drafted = draftAll(start('so-lendas'));
    expect(drafted.phase).toBe('squad_review');
    expect(drafted.draftedPlayers.filter(Boolean)).toHaveLength(13);
    expect(drafted.draftedPlayers.every(card => card && (card.rarity === 'legendary' || card.rarity === 'immortal'))).toBe(true);
    const league = gameReducer({ ...drafted, teamName: 'Testes FC' }, { type: 'START_LEAGUE', missionSeed: 'seed' });
    expect(league.ruleSet).toEqual(rules);
    expect(league.botTeams.length).toBe(rules.format.teamCount - 1);
    const pool = new Set(poolFor(rules).map(card => card.id));
    for (const bot of league.botTeams) {
      expect(bot.players.length).toBeGreaterThanOrEqual(11);
      expect(bot.players.every(card => pool.has(card.id))).toBe(true);
    }
  });

  it('todo modelo pronto joga do draft ao início da liga sem erro', () => {
    for (const preset of RULE_PRESETS.filter(p => ['copa', 'relampago', 'azarao', 'pais-sorteado'].includes(p.id))) {
      const drafted = draftAll(start(preset.id));
      const league = gameReducer({ ...drafted, teamName: 'Testes FC' }, { type: 'START_LEAGUE', missionSeed: 'seed' });
      expect(league.playerTeam, preset.id).not.toBeNull();
      expect(league.botTeams.length, preset.id).toBe(preset.rules.format.teamCount - 1);
    }
  });
});

describe('missões desativadas no solo', () => {
  it('não aceita uma missão mesmo que a ação chegue ao reducer', () => {
    const rules = drawn();
    rules.missionsEnabled = false;
    const drafted = start(rules);
    const league = gameReducer({ ...drafted, teamName: 'Teste FC' }, { type: 'START_LEAGUE', missionSeed: 'seed' });
    const missionId = league.missions.boardIds[0];
    const after = gameReducer(league, { type: 'ACCEPT_MISSION', missionId });
    expect(after.missions.active).toEqual([]);
    expect(after.points).toBe(league.points);
  });
});

describe('Modo Personalizado: sorteio e bots especiais', () => {
  it('o elenco sorteado sai pronto, com 13 cartas do pool, direto na revisão', () => {
    const state = start(drawn());
    expect(state.phase).toBe('squad_review');
    expect(state.draftState).toBeNull();
    expect(state.draftedPlayers.filter(Boolean)).toHaveLength(13);
  });

  it('bots com característica jogam partidas sem erro e têm titulares com característica', () => {
    const rules = classic(() => undefined);
    rules.bots.traitChancePct = 50;
    const bots = Array.from({ length: 4 }, (_, i) => botTeamFor(rules, `Bot ${i}`));
    const flagged = bots.flatMap(bot => bot.players.slice(0, 11)).filter(player => (player as unknown as Record<string, unknown>).inForm || Object.keys(player).some(key => VARIANT_FLAGS.includes(key as never) && (player as unknown as Record<string, unknown>)[key]));
    expect(flagged.length).toBeGreaterThan(0);
    for (const bot of bots) {
      expect(bot.players.length).toBeGreaterThanOrEqual(11);
      expect(Number.isFinite(bot.totalChemistry)).toBe(true);
    }
    const result = simulateMatch(bots[0], bots[1]);
    expect(Number.isInteger(result.homeGoals) && Number.isInteger(result.awayGoals)).toBe(true);
  });
});

function leagueWith(patch: (rules: RuleSet) => void): GameState {
  const rules = presetRules('classico');
  rules.format = createCompetitionFormat('league');
  patch(rules);
  let state = gameReducer({ ...initialState, mode: 'solo', playerName: 'Teste' }, { type: 'SET_RULESET', rules });
  state = gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
  state = draftAll(state);
  return gameReducer({ ...state, teamName: 'Testes FC', points: 5000 }, { type: 'START_LEAGUE', missionSeed: 'seed' });
}

describe('Modo Personalizado: limites da competição', () => {
  it('com o Álbum como fonte, o draft só oferece cartas que a conta tem', () => {
    const rules = presetRules('classico');
    rules.pool.source = 'album';
    const owned = poolFor(presetRules('classico')).filter((_, index) => index % 2 === 0).map(card => card.id);
    rules.pool.albumIds = owned;
    let state = gameReducer({ ...initialState, mode: 'solo' }, { type: 'SET_RULESET', rules });
    expect(state.ruleSet?.pool.source).toBe('album');
    state = gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
    expect(state.draftState!.currentOptions.every(card => owned.includes(card.id))).toBe(true);
    const drafted = draftAll(state);
    expect(drafted.draftedPlayers.every(card => card && owned.includes(card.id))).toBe(true);
    // Sem as cartas do Álbum o jogo não começa.
    const noIds = presetRules('classico');
    noIds.pool.source = 'album';
    expect(gameReducer({ ...initialState, mode: 'solo' }, { type: 'SET_RULESET', rules: noIds }).ruleSet).toBeNull();
  });

  it('o híbrido sorteia as primeiras cartas e deixa o resto para o draft', () => {
    const state = start(hybrid());
    expect(state.phase).toBe('draft');
    expect(state.draftedPlayers.filter(Boolean)).toHaveLength(6);
    expect(state.draftState!.round).toBe(7);
    let current = state;
    for (let pick = 0; pick < 7; pick += 1) {
      expect(current.draftState).not.toBeNull();
      current = gameReducer(current, { type: 'DRAFT_PLAYER', player: current.draftState!.currentOptions[0] });
    }
    expect(current.phase).toBe('squad_review');
    expect(current.draftedPlayers.filter(Boolean)).toHaveLength(13);
  });

  it('a cena do elenco sorteado só toca quando as cartas saem sozinhas, uma vez, e não volta com um save', () => {
    const state = start(hybrid());
    expect(state.squadDraw).toBe(true);
    const seen = gameReducer(state, { type: 'SQUAD_DRAW_DONE' });
    expect(seen.squadDraw).toBe(false);
    expect(seen.draftedPlayers).toBe(state.draftedPlayers);
    const full = start(drawn());
    expect(full.phase).toBe('squad_review');
    expect(full.squadDraw).toBe(true);
    expect(start('classico').squadDraw).toBeFalsy();
    const tutorial = gameReducer({ ...initialState, mode: 'solo', tutorial: true }, { type: 'SET_RULESET', rules: drawn() });
    expect(gameReducer(tutorial, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} }).squadDraw).toBeFalsy();
  });

  it('técnico e formação fora da lista não entram, e o estado inicial já cai em um liberado', () => {
    const rules = presetRules('classico');
    rules.build.formations = ['4-4-2', '3-5-2'];
    rules.build.coaches = rules.build.coaches.slice(1, 6);
    let state = gameReducer(initialState, { type: 'SET_RULESET', rules });
    expect(rules.build.formations).toContain(state.selectedFormationId);
    expect(rules.build.coaches).toContain(state.selectedCoachId);
    const before = state.selectedFormationId;
    state = gameReducer(state, { type: 'SET_FORMATION', formationId: '4-3-3' });
    expect(state.selectedFormationId).toBe(before);
    state = gameReducer(state, { type: 'SET_COACH', coachId: rules.build.coaches.includes('guardiola') ? 'x' : 'guardiola' });
    expect(rules.build.coaches).toContain(state.selectedCoachId);
  });

  it('projetos desligados recusam a compra e ligados aceitam', () => {
    const off = leagueWith(r => { r.club.projects = false; });
    expect(gameReducer(off, { type: 'UPGRADE_CLUB_PROJECT', projectId: 'recruitment' }).points).toBe(off.points);
    const on = leagueWith(() => undefined);
    expect(gameReducer(on, { type: 'UPGRADE_CLUB_PROJECT', projectId: 'recruitment' }).points).toBeLessThan(on.points);
  });

  it('o teto de nível dos projetos e as características liberadas travam as compras', () => {
    const capped = leagueWith(r => { r.club.max.recruitment = 2; r.traits.allowed = ['coringa']; });
    const once = gameReducer(capped, { type: 'UPGRADE_CLUB_PROJECT', projectId: 'recruitment' });
    expect(once.points).toBeLessThan(capped.points);
    expect(gameReducer(once, { type: 'UPGRADE_CLUB_PROJECT', projectId: 'recruitment' }).points).toBe(once.points);
    const target = capped.playerTeam!.players.find(card => !hasVariant(card))!;
    expect(gameReducer(capped, { type: 'SHOP_TURBINAR', playerId: target.id, variant: 'idolo' }).points).toBe(capped.points);
    expect(gameReducer(capped, { type: 'SHOP_TURBINAR', playerId: target.id, variant: 'coringa' }).points).toBeLessThan(capped.points);
  });

  it('sem lesões e sem suspensões, a disciplina não vê esses eventos e a partida segue igual', () => {
    const results = [{ homeTeamId: 'a', awayTeamId: 'b', events: [{ type: 'goal' }, { type: 'injury' }, { type: 'yellow' }, { type: 'red' }] }];
    expect(disciplineResultsFor(null, results)).toBe(results);
    const rules = presetRules('classico');
    expect(disciplineResultsFor(rules, results)).toBe(results);
    rules.match.injuries = 'off';
    expect(disciplineResultsFor(rules, results)[0].events.map(e => e.type)).toEqual(['goal', 'yellow', 'red']);
    rules.match.suspensions = false;
    expect(disciplineResultsFor(rules, results)[0].events.map(e => e.type)).toEqual(['goal']);
    expect(results[0].events).toHaveLength(4);
  });

  it('os pacotes da loja respeitam o pool inclusive quando faltam cartas', () => {
    const rules = presetRules('classico');
    rules.pool.minOverall = 80;
    const options = generatePlayerPackOptions('gold', [], 3, poolFor(rules));
    expect(options).toHaveLength(3);
    expect(options.every(card => card.overall >= 80)).toBe(true);
    // Raridade fora do pool: a loja não oferece cartas do catálogo fora das regras.
    expect(generatePlayerPackOptions('bronze', [], 3, poolFor(rules))).toEqual([]);
    expect(generatePlayerPackOptions('gold', [], 3, options.slice(0, 1))).toHaveLength(1);
  });
});

describe('Modo Personalizado: nada vai para a conta', () => {
  it('com regras personalizadas, histórico e tempo de jogo ficam fechados, mas salvar para continuar segue aberto', () => {
    const state = gameReducer(initialState, { type: 'SET_RULESET', rules: presetRules('copa') });
    expect(isCustomCompetition(state)).toBe(true);
    expect(canRecordHistory(state)).toBe(false);
    // A aba Personalizadas do histórico é a única gravação permitida, e nunca no treino.
    expect(canRecordCustomHistory(state)).toBe(true);
    expect(canRecordCustomHistory({ ...state, tutorial: true })).toBe(false);
    expect(canRecordCustomHistory(initialState)).toBe(false);
    expect(countsPlaytime(state)).toBe(false);
    expect(canPersistCampaign(state)).toBe(true);
    expect(canDiscardCampaign(state)).toBe(true);
    expect(canWriteAccount(state)).toBe(true);
  });

  it('escudos e táticas bloqueados pelas regras não entram no estado', () => {
    const rules = presetRules('classico');
    rules.build.crestMode = 'chosen';
    rules.build.crests = ['real-madrid', 'barcelona'];
    rules.build.tactics = ['counter', 'defensive'];
    const base = gameReducer({ ...initialState, selectedCrestId: 'arsenal', selectedPlayStyle: 'balanced' }, { type: 'SET_RULESET', rules });
    expect(base.selectedCrestId).toBeNull();
    expect(base.selectedPlayStyle).toBe('counter');
    expect(gameReducer(base, { type: 'SET_CREST', crestId: 'arsenal' }).selectedCrestId).toBeNull();
    expect(gameReducer(base, { type: 'SET_CREST', crestId: 'barcelona' }).selectedCrestId).toBe('barcelona');
    expect(gameReducer(base, { type: 'SET_PLAY_STYLE', playStyle: 'possession' }).selectedPlayStyle).toBe('counter');
    expect(gameReducer(base, { type: 'SET_PLAY_STYLE', playStyle: 'defensive' }).selectedPlayStyle).toBe('defensive');
    const plan = { triggers: [{ id: 'a', condition: 'losing' as const, minute: 60, action: 'all_out_attack' as const }, { id: 'b', condition: 'draw' as const, minute: 70, action: 'counter' as const }] };
    expect(gameReducer(base, { type: 'SET_MATCH_PLAN', plan }).selectedMatchPlan.triggers.map(t => t.action)).toEqual(['counter']);
  });

  it('o jogo oficial segue com todas as portas abertas', () => {
    for (const gate of [canRecordHistory, countsPlaytime, canPersistCampaign]) expect(gate(initialState)).toBe(true);
    expect(isCustomCompetition(initialState)).toBe(false);
  });

  it('voltar ao início, reiniciar ou iniciar o Clássico limpa as regras e os créditos', () => {
    const custom = gameReducer(initialState, { type: 'SET_RULESET', rules: rich() });
    const menu = gameReducer(custom, { type: 'SET_PHASE', phase: 'menu' });
    expect(menu.ruleSet).toBeNull();
    expect(menu.points).toBe(0);
    expect(gameReducer(custom, { type: 'RESET_GAME' }).ruleSet).toBeNull();
    const classic = gameReducer(custom, { type: 'SET_RULESET', rules: null });
    expect(classic.ruleSet).toBeNull();
    expect(classic.points).toBe(0);
  });

  it('restaurar uma campanha personalizada mantém as regras, e um save antigo volta ao oficial', () => {
    const rules = presetRules('relampago');
    const saved = { ...initialState, phase: 'league' as const, ruleSet: rules, competitionFormat: rules.format };
    const restored = gameReducer(initialState, { type: 'RESTORE_SOLO_CAMPAIGN', state: saved });
    expect(restored.ruleSet).toEqual(rules);
    expect(restored.competitionFormat).toEqual(rules.format);
    const { ruleSet: _omit, ...legacy } = saved;
    const old = gameReducer(initialState, { type: 'RESTORE_SOLO_CAMPAIGN', state: legacy as unknown as GameState });
    expect(old.ruleSet).toBeNull();
    expect(canRecordHistory(old)).toBe(true);
    // Regras salvas fora da faixa são ajustadas em vez de quebrar a campanha.
    const drifted = { ...saved, ruleSet: { ...rules, build: { ...rules.build, vetoes: 500 } } };
    expect(gameReducer(initialState, { type: 'RESTORE_SOLO_CAMPAIGN', state: drifted }).ruleSet!.build.vetoes).toBe(100);
  });

  it('cada porta de gravação pergunta ao guarda e o servidor não conta partidas de carta de evento', () => {
    expect(source('pages/ReportPage.tsx')).toContain('canRecordHistory(state)');
    expect(source('App.tsx')).toContain('countsPlaytime(state)');
    expect(source('contexts/game/provider.tsx')).toContain('!canPersistCampaign(state)');
    expect(readFileSync(resolve(here, '..', '..', 'server/account-api.ts'), 'utf8')).toContain('if (!gameState.ruleSet) await recordSoloEventCardStarts');
  });
});

describe('Modo Personalizado: reservas e banco', () => {
  const withReserves = (reserves: number, benchLimit = 20) => classic(r => { r.build.reserves = reserves; r.build.benchLimit = benchLimit; });

  it('o draft tem uma rodada por vaga: 11 titulares mais as reservas das regras', () => {
    for (const reserves of [0, 4, 7]) {
      let state = start(withReserves(reserves));
      expect(state.draftState!.totalRounds).toBe(11 + reserves);
      expect(state.draftedPlayers).toHaveLength(11 + reserves);
      for (let pick = 0; pick < 11 + reserves; pick += 1) {
        expect(state.phase).toBe('draft');
        state = gameReducer(state, { type: 'DRAFT_PLAYER', player: state.draftState!.currentOptions[0] });
      }
      expect(state.phase).toBe('squad_review');
      expect(state.draftedPlayers.filter(Boolean)).toHaveLength(11 + reserves);
    }
  });

  it('o sorteado e o híbrido seguem a mesma conta', () => {
    const drawnSquad = start(classic(r => { r.build.method = 'random'; r.build.reserves = 5; }));
    expect(drawnSquad.phase).toBe('squad_review');
    expect(drawnSquad.draftedPlayers.filter(Boolean)).toHaveLength(16);
    const mixed = start(classic(r => { r.build.method = 'hybrid'; r.build.autoPicks = 6; r.build.reserves = 0; }));
    expect(mixed.draftState!.totalRounds).toBe(11);
    expect(mixed.draftState!.round).toBe(7);
  });

  it('o jogo oficial segue com 13 rodadas e o limite de 20 reservas', () => {
    const state = gameReducer({ ...initialState, mode: 'solo', playerName: 'Teste' }, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
    expect(state.draftState!.totalRounds).toBe(13);
    expect(reserveLimitFor(null)).toBe(MAX_RESERVE_PLAYERS);
    expect(reserveLimitFor(createStandardRules())).toBe(MAX_RESERVE_PLAYERS);
  });
});
