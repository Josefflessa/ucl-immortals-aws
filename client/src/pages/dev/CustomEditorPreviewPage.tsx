// Dev-only (#personalizado): a tela do Modo Personalizado inteira, sem servidor e sem conta. Abra em 375x812 e em 1440x900.
import { useMemo, useReducer } from 'react';
import { initialState } from '../../contexts/game/state';
import { gameReducer } from '../../contexts/game/reducer';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { AccountGateProvider } from '../../components/account/AccountGate';
import CustomModelsPage from '../CustomModelsPage';

export default function CustomEditorPreviewPage() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => ({ ...initialState, mode: 'solo' as const, phase: 'menu' as const, playerName: 'Teste' }));
  const value = useMemo(() => new Proxy({ state, dispatch }, {
    get: (target, key: string) => (key in target ? target[key as keyof typeof target] : (...args: unknown[]) => console.info('[personalizado]', key, ...args)),
  }) as unknown as GameContextType, [state]);
  return <AccountProvider><AlbumProvider><GameContext.Provider value={value}><AccountGateProvider><CustomModelsPage /></AccountGateProvider></GameContext.Provider></AlbumProvider></AccountProvider>;
}
