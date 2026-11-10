import { useMemo } from 'react';
import { POS_PT, type Player } from '@shared/game/gameData';
import type { Team } from '@shared/game/gameEngine';
import { projectLevel } from '@shared/game/clubProjects';
import PlayerCard from './PlayerCard';
import { AlbumFrameSpace, type AlbumLevel } from './AlbumLevelFrame';
import PlayerSheet from './player-sheet/PlayerSheet';
import { buildPlayerSheet } from './player-sheet/playerSheetModel';
import PlayerSheetModal from './PlayerSheetModal';

interface Props {
  player: Player;
  team: Team;
  positionIndex: number;
  activePlayStyle?: string;
  isKnockout?: boolean;
  isFinal?: boolean;
  isLosing?: boolean;
  isLeading?: boolean;
  isDrawing?: boolean;
  teamHasScored?: boolean;
  coachPrime?: boolean;
  analysisLevel?: number;
  onClose: () => void;
}

/** Read-only player sheet used by post-match results. It intentionally has no swap,
 * evolution, specialization, physiotherapy or other mutating controls. */
export default function PlayerDetailsModal({
  player,
  team,
  positionIndex,
  activePlayStyle,
  isKnockout = false,
  isFinal = false,
  isLosing = false,
  isLeading = false,
  isDrawing = false,
  teamHasScored = false,
  coachPrime = false,
  analysisLevel = 1,
  onClose,
}: Props) {
  const model = useMemo(() => buildPlayerSheet({
    player,
    players: team.players,
    index: positionIndex,
    coachId: team.coachId,
    formationId: team.formationId,
    playStyle: activePlayStyle ?? team.playStyle,
    captainId: team.captain,
    isKnockout,
    isFinal,
    isLosing,
    isLeading,
    isDrawing,
    teamHasScored,
    coachPrime,
    analysisLevel,
    stadiumProjectLevel: projectLevel(team.clubProjects, 'stadium'),
    credits: team.credits,
    coachMastery: team.coachMastery,
    competitionMissions: team.competitionMissions,
    competitionBetsWon: team.competitionBetsWon,
    penaltyTaker: team.penaltyTaker,
    freeKickTaker: team.freeKickTaker,
  }), [player, team, positionIndex, activePlayStyle, isKnockout, isFinal, isLosing, isLeading, isDrawing, teamHasScored, coachPrime, analysisLevel]);
  const where = model.isStarter ? `titular · ${POS_PT[model.formationRole] ?? model.formationRole}` : 'reserva';

  return (
    <PlayerSheetModal
      player={player}
      where={where}
      stacked
      onClose={onClose}
      zoom={(
        <AlbumFrameSpace mode="room" level={team.albumLevels?.[player.id] as AlbumLevel | undefined} cardId={player.id} width={200 * 1.5} height={324 * 1.5}>
          <PlayerCard player={player} effectiveStats={model.eff} scale={1.5} albumLevel={team.albumLevels?.[player.id]} showAlbumLevel />
        </AlbumFrameSpace>
      )}
    >
      <PlayerSheet model={model} />
    </PlayerSheetModal>
  );
}
