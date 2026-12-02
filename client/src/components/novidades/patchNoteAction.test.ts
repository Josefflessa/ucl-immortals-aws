import { describe, expect, it } from 'vitest';
import { PATCH_NOTES } from '@shared/patchNotes';
import { gameReducer } from '../../contexts/game/reducer';
import { initialState } from '../../contexts/game/state';
import { patchNoteAction } from './patchNoteAction';

const note = (text: string) => PATCH_NOTES.flatMap(version => version.itens).find(item => item.texto.startsWith(text))!;

describe('destinos das Novidades', () => {
  it.each([
    ['O Progresso em Dobro reúne', 'store', 'loja-amuletos'],
    ['Mais de 80 cartas novas', 'album', 'album-catalogo'],
    ['Mais de mil cartas novas', 'album', 'album-catalogo'],
    ['Os pacotes das conquistas agora', 'achievements', 'conquistas-premios'],
    ['Missões diárias e semanais', 'season', 'temporada-missoes'],
    ['A trilha Premium do passe', 'season', 'temporada-missoes'],
    ['Três características especiais novas', 'como_jogar', 'guia-caracteristicas'],
  ] as const)('abre %s na seção correspondente', (text, phase, target) => {
    expect(note(text).abrir).toBe(target);
    expect(gameReducer(initialState, patchNoteAction(target))).toMatchObject({ phase, patchNoteTarget: target });
  });

  it.each([
    ['Nova aba Cosméticos', undefined],
    ['Reações na partida online', 'reactions'],
    ['Telas de gol novas', 'goalSkin'],
    ['Seis skins novas para a abertura', 'clashSkin'],
  ] as const)('abre %s nos cosméticos corretos', (text, cosmetic) => {
    const target = note(text).abrir!;
    expect(gameReducer(initialState, patchNoteAction(target))).toMatchObject({ phase: 'inventory', inventorySection: 'cosmetics', inventoryCosmetic: cosmetic });
  });

  it('não oferece a loja da conta para uma compra da competição', () => {
    expect(note('O Pacote Único virou').abrir).toBeUndefined();
  });

  it('abre o atalho direto para Noites de Neon', () => {
    expect(gameReducer(initialState, patchNoteAction('mini-evento-neon'))).toMatchObject({ phase: 'mini_events', patchNoteTarget: 'mini-evento-neon' });
  });

  it('abre a lista dos dois mini-eventos', () => {
    expect(note('Dois mini-eventos de uma semana').abrir).toBe('mini-eventos');
    expect(gameReducer(initialState, patchNoteAction('mini-eventos'))).toMatchObject({ phase: 'mini_events', patchNoteTarget: undefined });
  });

  it('limpa a aba específica quando o jogador volta à navegação comum', () => {
    const withTarget = gameReducer(initialState, patchNoteAction('loja-amuletos'));
    expect(gameReducer(withTarget, { type: 'SET_PHASE', phase: 'store' }).patchNoteTarget).toBeUndefined();
  });
});
