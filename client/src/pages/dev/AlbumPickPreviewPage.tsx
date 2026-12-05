// Dev-only (#escolha-album): a tela "Escolher do Álbum" do Personalizado com o reducer de verdade, sem servidor e sem conta.
// Álbum simulado com as cartas de nota 78 ou mais. Abra em 375x812 e em 1440x900.
import { useMemo, useReducer } from 'react';
import { PLAYERS } from '@shared/game/gameData';
import { createStandardRules } from '@shared/game/ruleset';
import { initialState, type GameState } from '../../contexts/game/state';
import { gameReducer } from '../../contexts/game/reducer';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import AlbumPickPage from '../AlbumPickPage';

function buildState(): GameState {
  const ruleSet = createStandardRules();
  ruleSet.build.method = 'album';
  ruleSet.pool.source = 'album';
  ruleSet.pool.albumIds = PLAYERS.filter(player => player.overall >= 78).map(player => player.id);
  return { ...initialState, mode: 'solo', phase: 'draft', playerName: 'Teste', ruleSet, selectedFormationId: '4-3-3', draftedPlayers: [] };
}

export default function AlbumPickPreviewPage() {
  const [state, dispatch] = useReducer(gameReducer, undefined, buildState);
  const value = useMemo(() => new Proxy({ state, dispatch }, {
    get: (target, key: string) => (key in target ? target[key as keyof typeof target] : (...args: unknown[]) => console.info('[escolha-album]', key, ...args)),
  }) as unknown as GameContextType, [state]);
  return <AccountProvider><AlbumProvider><GameContext.Provider value={value}><AlbumPickPage /></GameContext.Provider></AlbumProvider></AccountProvider>;
}
