// A partida de treino é descartável: nada dela pode chegar à conta, ao salvamento nem aos contadores.
// Este teste prova os dois lados da regra (apêndice A de docs/design/features/tutorial.md):
// 1) o estado de treino fecha todas as portas e o fluxo normal as mantém abertas
// 2) cada porta realmente pergunta ao guarda antes de gravar (se alguém removê-la, o teste quebra)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateCompetitionFormat } from '@shared/game/competition';
import { TUTORIAL_MISSION_ID, TUTORIAL_TEAM_COUNT } from '@shared/game/tutorial';
import { gameReducer } from './GameContext';
import { initialState } from './game/state';
import type { GameState } from './game/state';
import { canDiscardCampaign, canPersistCampaign, canRecordHistory, canWriteAccount, countsPlaytime } from './game/tutorialGuard';

const here = resolve(__dirname, '..');
const source = (path: string) => readFileSync(resolve(here, path), 'utf8');
const gates = [canPersistCampaign, canRecordHistory, canWriteAccount, countsPlaytime, canDiscardCampaign];

/** Percorre o roteiro de montagem do treino: treinador, formação, draft de 13 cartas (sempre a primeira opção). */
function buildTutorialTeam(): GameState {
  let state = gameReducer({ ...initialState, playerName: 'Teste' }, { type: 'START_TUTORIAL' });
  state = gameReducer(state, { type: 'SET_COACH', coachId: 'guardiola' });
  state = gameReducer(state, { type: 'SET_FORMATION', formationId: '4-3-3' });
  state = gameReducer(state, { type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
  for (let pick = 0; pick < 13; pick += 1) {
    expect(state.draftState).not.toBeNull();
    state = gameReducer(state, { type: 'DRAFT_PLAYER', player: state.draftState!.currentOptions[0] });
  }
  return state;
}

describe('partida de treino: isolamento', () => {
  it('START_TUTORIAL marca o estado, joga solo em Bronze, com 4 times e a primeira etapa de montagem', () => {
    const state = gameReducer({ ...initialState, playerName: 'Ana' }, { type: 'START_TUTORIAL' });
    expect(state.tutorial).toBe(true);
    expect(state.mode).toBe('solo');
    expect(state.phase).toBe('crest');
    expect(state.difficulty).toBe('bronze');
    expect(state.playerName).toBe('Ana');
    expect(state.competitionFormat.teamCount).toBe(TUTORIAL_TEAM_COUNT);
    expect(validateCompetitionFormat(state.competitionFormat)).toBeNull();
  });

  it('o treino não começa dentro de uma sala online', () => {
    const room = { ...initialState, mode: 'online' as const, roomCode: 'ABCD' };
    const next = gameReducer(room, { type: 'START_TUTORIAL' });
    expect(next.tutorial).toBeFalsy();
    expect(next.roomCode).toBe('ABCD');
  });

  it('com o treino ligado, todas as portas de gravação ficam fechadas', () => {
    const state = gameReducer(initialState, { type: 'START_TUTORIAL' });
    gates.forEach(gate => expect(gate(state)).toBe(false));
  });

  it('no fluxo normal, as portas continuam abertas', () => {
    gates.forEach(gate => expect(gate(initialState)).toBe(true));
    gates.forEach(gate => expect(gate({ tutorial: false })).toBe(true));
  });

  it('sair do treino ou restaurar uma campanha devolve um estado normal', () => {
    const inTutorial = gameReducer(initialState, { type: 'START_TUTORIAL' });
    const reset = gameReducer(inTutorial, { type: 'RESET_GAME' });
    expect(reset.tutorial).toBeFalsy();
    gates.forEach(gate => expect(gate(reset)).toBe(true));
    const restored = gameReducer(inTutorial, { type: 'RESTORE_SOLO_CAMPAIGN', state: { ...initialState, phase: 'league' } });
    expect(restored.tutorial).toBeFalsy();
  });

  it('o estado de treino segue marcado depois de cada ação, até sair', () => {
    let state = gameReducer(initialState, { type: 'START_TUTORIAL' });
    state = gameReducer(state, { type: 'SET_COACH', coachId: 'klopp' });
    state = gameReducer(state, { type: 'SET_PHASE', phase: 'formation' });
    expect(state.tutorial).toBe(true);
    expect(state.tutorialTick).toBe(2);
  });

  it('cada porta de gravação pergunta ao guarda antes de gravar', () => {
    expect(source('contexts/game/provider.tsx')).toContain('!canPersistCampaign(state)');
    expect(source('App.tsx')).toContain('countsPlaytime(state)');
    const report = source('pages/ReportPage.tsx');
    expect(report.split('!canRecordHistory(state)').length - 1).toBeGreaterThanOrEqual(2);
    // Sair do relatório apaga o salvamento solo: no treino isso apagaria a campanha verdadeira da conta.
    expect(report).toContain("state.mode === 'solo' && canDiscardCampaign(state)");
    const start = source('contexts/game/useStartDraft.ts');
    expect(start).toContain('isTutorial(state)');
    // O treino não captura o Álbum da conta: o ramo dele sai antes da chamada.
    expect(start.indexOf('isTutorial(state)', start.indexOf('const start'))).toBeLessThan(start.indexOf('captureCompetitionSnapshot()'));
  });
});

describe('partida de treino: roteiro determinístico', () => {
  it('o draft e a montagem saem iguais em duas execuções', () => {
    const a = buildTutorialTeam();
    const b = buildTutorialTeam();
    expect(a.draftedPlayers.map(player => player?.id)).toEqual(b.draftedPlayers.map(player => player?.id));
    expect(a.draftedPlayers.filter(Boolean)).toHaveLength(13);
    expect(a.phase).toBe('squad_review');
  });

  it('as cartas do treino não trazem característica especial', () => {
    const team = buildTutorialTeam();
    const flagged = team.draftedPlayers.filter(player => player && (player.lobo || player.idolo || player.coringa || player.magnata || player.noe || player.decimoHomem));
    expect(flagged).toEqual([]);
  });

  it('a liga do treino tem 4 times e 3 rodadas, e os adversários saem iguais', () => {
    const run = () => gameReducer(buildTutorialTeam(), { type: 'START_LEAGUE' });
    const a = run();
    const b = run();
    expect(a.botTeams).toHaveLength(TUTORIAL_TEAM_COUNT - 1);
    expect(a.botTeams.map(team => team.name)).toEqual(b.botTeams.map(team => team.name));
    expect(a.leagueFixtures.map(fixture => fixture.round)).toEqual(b.leagueFixtures.map(fixture => fixture.round));
    expect(Math.max(...a.leagueFixtures.map(fixture => fixture.round))).toBe(3);
    expect(a.tutorial).toBe(true);
  });

  it('o mural de missões do treino é fixo, com a Primeira Vitória no topo, e não depende do que se fez antes', () => {
    const plain = gameReducer(buildTutorialTeam(), { type: 'START_LEAGUE' });
    // Ações sem relação com o sorteio (abrir uma tela, trocar o capitão) não mudam o que sai depois.
    let detour = buildTutorialTeam();
    detour = gameReducer(detour, { type: 'SET_PHASE', phase: 'squad_review' });
    detour = gameReducer(detour, { type: 'SET_PLAY_STYLE', style: 'possession' } as never);
    detour = gameReducer(detour, { type: 'SET_PLAY_STYLE', style: 'balanced' } as never);
    const other = gameReducer(detour, { type: 'START_LEAGUE' });
    expect(plain.missions.boardIds[0]).toBe(TUTORIAL_MISSION_ID);
    expect(plain.missions.boardIds).toHaveLength(5);
    expect(other.missions.boardIds).toEqual(plain.missions.boardIds);
    expect(other.botTeams.map(team => team.name)).toEqual(plain.botTeams.map(team => team.name));
  });
});

describe('partida de treino: interface', () => {
  it('o relógio do draft fica parado no treino (nunca escolhe a carta sozinho)', () => {
    const page = source('pages/DraftPage.tsx');
    const timers = page.match(/<DraftTimer /g) ?? [];
    expect(timers.length).toBeGreaterThan(0);
    // Todo relógio do draft (celular e PC) para no treino, qualquer que seja a quantidade deles.
    // (e também enquanto toca o sorteio do país do Modo Personalizado, que nunca existe no treino).
    expect(page.match(/frozen=\{state\.tutorial === true( \|\| !!draw)?\}/g)).toHaveLength(timers.length);
    const timer = source('components/game/draft/DraftTimer.tsx');
    expect(timer).toContain('if (frozen) return;');
  });

  it('a trava de rolagem do destaque usa uma classe, não o style.overflow que o ModalScrollLock também usa', () => {
    const tour = source('design-system/tour.tsx');
    expect(tour).toContain("classList.add('ui-tour-locked')");
    expect(tour).not.toContain('root.style.overflow');
  });
});
