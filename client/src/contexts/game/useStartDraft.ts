// Starting the draft from the last setup step (formation):
// solo freezes the album snapshot and starts locally; online sends the setup to the room.
import { useCallback } from 'react';
import { useAccount } from '../AccountContext';
import { useAlbum } from '../AlbumContext';
import { lastTeamSlot, sameLastTeam, type LastTeam } from '@shared/game/lastTeam';
import { useGame } from '../GameContext';
import { isTutorial } from './tutorialGuard';

export function useStartDraft() {
  const { state, dispatch, submitSetupOnline } = useGame();
  const { account, saveLastTeam } = useAccount();
  const { album, captureCompetitionSnapshot, loading: albumLoading, error: albumError } = useAlbum();
  // O gramado da competição é o que a conta tem equipado (aba Cosméticos do Inventário). O treino usa o padrão.
  const equippedPitchKey = isTutorial(state) ? null : album?.pitchKey ?? null;

  /**
   * `picked` é o time escolhido pelo atalho "Jogar com o último time": o estado do jogo ainda não refletiu essas escolhas
   * quando a sala é avisada, então o online usa os valores dele. O solo lê o reducer, que já recebeu os SET_*.
   */
  const start = useCallback(async (picked?: LastTeam) => {
    const team: LastTeam = picked ?? { teamName: (state.teamName ?? '').trim(), crestId: state.selectedCrestId, coachId: state.selectedCoachId, formationId: state.selectedFormationId };
    // O time de cada competição vira o atalho da próxima. O treino não conta, e só grava quando algo mudou.
    const slot = lastTeamSlot(state.ruleSet);
    if (account && !isTutorial(state) && !sameLastTeam(account.lastTeams?.[slot], team)) void saveLastTeam(slot, team);
    if (state.mode === 'online') {
      // O servidor confere a posse; sem gramado equipado vale o que a sala leu do perfil.
      submitSetupOnline(team.coachId, team.formationId, team.crestId, picked ? team.teamName : state.teamName, equippedPitchKey);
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
      // O START_DRAFT sorteia o elenco de uma vez (o sorteio leva uma fração de segundo e segura a tela): deixa o
      // "INICIANDO…" do botão pintar antes, senão a tela parece travada sem aviso.
      await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
      dispatch({
        type: 'START_DRAFT',
        albumLevelSnapshot: Object.fromEntries(snapshot.levels),
        albumPageBonusSnapshot: Object.fromEntries(snapshot.pageBonuses),
      });
    } catch {
      // The Album provider keeps the error visible; do not start a competition
      // with an incomplete snapshot. The button can retry the load.
    }
  }, [state, state.mode, state.selectedCoachId, state.selectedFormationId, state.selectedCrestId, state.teamName, state.ruleSet, account, saveLastTeam, equippedPitchKey, submitSetupOnline, albumLoading, captureCompetitionSnapshot, dispatch]);

  return { start, albumLoading, albumError };
}
