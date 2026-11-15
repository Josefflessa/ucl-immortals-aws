// Starting the draft from the last setup step (formation):
// solo freezes the album snapshot and starts locally; online sends the setup to the room.
import { useCallback } from 'react';
import { useAlbum } from '../AlbumContext';
import { useGame } from '../GameContext';
import { isTutorial } from './tutorialGuard';

export function useStartDraft() {
  const { state, dispatch, submitSetupOnline } = useGame();
  const { album, captureCompetitionSnapshot, loading: albumLoading, error: albumError } = useAlbum();
  // O gramado da competição é o que a conta tem equipado (aba Cosméticos do Inventário). O treino usa o padrão.
  const equippedPitchKey = isTutorial(state) ? null : album?.pitchKey ?? null;

  const start = useCallback(async () => {
    if (state.mode === 'online') {
      // O servidor confere a posse; sem gramado equipado vale o que a sala leu do perfil.
      submitSetupOnline(state.selectedCoachId, state.selectedFormationId, state.selectedCrestId, state.teamName, equippedPitchKey);
      return;
    }
    dispatch({ type: 'SET_PITCH', pitchKey: equippedPitchKey });
    if (isTutorial(state)) {
      // Cartas do treino não têm nível de Álbum, então não há o que capturar da conta.
      dispatch({ type: 'START_DRAFT', albumLevelSnapshot: {}, albumPageBonusSnapshot: {} });
      return;
    }
    if (albumLoading) return;
    try {
      const snapshot = await captureCompetitionSnapshot();
      dispatch({
        type: 'START_DRAFT',
        albumLevelSnapshot: Object.fromEntries(snapshot.levels),
        albumPageBonusSnapshot: Object.fromEntries(snapshot.pageBonuses),
      });
    } catch {
      // The Album provider keeps the error visible; do not start a competition
      // with an incomplete snapshot. The button can retry the load.
    }
  }, [state, state.mode, state.selectedCoachId, state.selectedFormationId, state.selectedCrestId, state.teamName, equippedPitchKey, submitSetupOnline, albumLoading, captureCompetitionSnapshot, dispatch]);

  return { start, albumLoading, albumError };
}
