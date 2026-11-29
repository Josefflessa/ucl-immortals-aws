// Dev-only preview of the "Formação" window of the squad screen (#prancheta): the formation picker, the Prancheta and the
// impact block with a lineup and photos, outside any campaign. Drag the players and read the formation id and the profile below.
import { useState } from 'react';
import { FORMATIONS, PLAYERS } from '@shared/game/gameData';
import { baseFormationId, formationMoves } from '@shared/game/formationVariants';
import { samePrimaryPosition } from '@shared/game/positions';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { GameProvider } from '../../contexts/GameContext';
import FormationSelector from '../../components/game/FormationSelector';
import FormationField from '../../components/game/FormationField';
import { getFormation } from '@shared/game/formationVariants';

function Preview() {
  const [id, setId] = useState('4-3-3');
  const [mount, setMount] = useState(0); // remounts the card field, like opening the screen again
  const base = FORMATIONS.find(f => f.id === baseFormationId(id)) ?? FORMATIONS[0];
  // One different player per slot; a wide midfielder is a winger on the cards, so match by the same rule the game uses.
  const used = new Set<string>();
  const lineup = base.positions.map(position => {
    const player = PLAYERS.find(candidate => !used.has(candidate.id) && samePrimaryPosition(candidate.position, position.role));
    if (player) used.add(player.id);
    return player;
  });
  return (
    <main className="mx-auto max-w-[56rem] space-y-3 p-4" style={{ background: 'var(--ui-bg, #0b0b14)', color: 'var(--ui-text, #fff)', minHeight: '100vh' }}>
      <h1 className="font-display text-xl uppercase tracking-caps">Formação (prévia)</h1>
      <div className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] p-4">
        <FormationSelector value={id} onChange={setId} analysisLevel={1} lineup={lineup} />
      </div>
      {/* The card field of "Meu time", fed with the same formation id and lineup, to check that it follows the Prancheta. */}
      <div className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] p-3">
        <button type="button" id="remount-field" className="mb-2 rounded border px-2 py-1 text-xs" onClick={() => setMount(value => value + 1)}>Remontar o campo (simula entrar na tela)</button>
        <h2 className="mb-2 font-display text-sm uppercase tracking-caps">Campo de cartas (Meu time), com moldura nível 5</h2>
        <FormationField key={mount} formation={getFormation(id) ?? base} players={lineup as never} showAlbumLevel albumLevels={Object.fromEntries(lineup.filter(Boolean).map(player => [player!.id, 5 as const]))} />
      </div>
      <p className="text-xs text-[var(--ui-text-muted)]">id: <b className="text-[var(--ui-text)]">{id}</b> · movimentos: {JSON.stringify(formationMoves(id))}</p>
    </main>
  );
}

export default function PranchetaPreviewPage() {
  return (
    <AccountProvider>
      <AlbumProvider>
        <GameProvider>
          <Preview />
        </GameProvider>
      </AlbumProvider>
    </AccountProvider>
  );
}
