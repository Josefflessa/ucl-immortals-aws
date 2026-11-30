import { useMemo } from 'react';
import { generateBotTeam } from '@shared/game/gameEngine';
import PlayerSheet from '../../components/game/player-sheet/PlayerSheet';
import { buildPlayerSheet } from '../../components/game/player-sheet/playerSheetModel';

export default function PlayerSheetPreviewPage() {
  const model = useMemo(() => {
    const team = generateBotTeam('Prévia', 0.9);
    const index = 1;
    const players = [...team.players];
    [players[index], players[9]] = [players[9], players[index]];
    return buildPlayerSheet({ player: players[index], players, index, coachId: team.coachId, formationId: team.formationId });
  }, []);
  return <main className="min-h-screen bg-[var(--ui-bg)] p-4 text-[var(--ui-text)]"><div className="mx-auto max-w-lg"><h1 className="mb-4 font-display text-2xl">Ficha do jogador · prévia</h1><PlayerSheet model={model} /></div></main>;
}
