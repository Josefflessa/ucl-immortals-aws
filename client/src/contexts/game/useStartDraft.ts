// Starting the draft from the last setup step (formation):
// solo freezes the album snapshot and starts locally; online sends the setup to the room.
import { useCallback } from 'react';
import { DEFAULT_PITCH_KEY } from '@shared/game/pitchSkins';
import { useAlbum } from '../AlbumContext';
import { useGame } from '../GameContext';

/** True when the account owns a pitch besides the classic one: then the setup asks which to play on. */
export function useHasPitchChoice(): boolean {
  const { album } = useAlbum();
  return !!album?.pitches.some(key => key !== DEFAULT_PITCH_KEY);
}

export function useStartDraft() {
  const { state, dispatch, submitSetupOnline } = useGame();
  const { captureCompetitionSnapshot, loading: albumLoading, error: albumError } = useAlbum();

  const start = useCallback(async () => {
    if (state.mode === 'online') {
      // The pitch was chosen earlier in the setup (PitchPage); null keeps the account's last choice.
      submitSetupOnline(state.selectedCoachId, state.selectedFormationId, state.selectedCrestId, state.teamName, state.selectedPitchKey ?? null);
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
  }, [state.mode, state.selectedCoachId, state.selectedFormationId, state.selectedCrestId, state.teamName, state.selectedPitchKey, submitSetupOnline, albumLoading, captureCompetitionSnapshot, dispatch]);

  return { start, albumLoading, albumError };
}
