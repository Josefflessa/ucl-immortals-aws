// Dev-only preview of the Prancheta (#prancheta): the formation adjuster on its own, with starters and their photos,
// outside any campaign. Pick a base formation, drag the players, and read the id and the impact profile below.
import { useState } from 'react';
import { FORMATIONS, PLAYERS } from '@shared/game/gameData';
import { formationProfile } from '@shared/game/gameEngine';
import { baseFormationId, formationMoves } from '@shared/game/formationVariants';
import { Button } from '../../design-system';
import FormationTuner from '../../components/game/formation/FormationTuner';

export default function PranchetaPreviewPage() {
  const [id, setId] = useState('4-3-3');
  const base = FORMATIONS.find(f => f.id === baseFormationId(id)) ?? FORMATIONS[0];
  const lineup = base.positions.map(position => PLAYERS.find(player => player.position === position.role));
  const profile = formationProfile(id);
  return (
    <main className="mx-auto max-w-[28rem] space-y-3 p-4" style={{ background: 'var(--ui-bg, #0b0b14)', color: 'var(--ui-text, #fff)', minHeight: '100vh' }}>
      <h1 className="font-display text-xl uppercase tracking-caps">Prancheta (prévia)</h1>
      <div className="flex flex-wrap gap-1.5">
        {FORMATIONS.map(f => <Button key={f.id} size="small" intent={f.id === base.id ? 'primary' : 'secondary'} onClick={() => setId(f.id)}>{f.id}</Button>)}
      </div>
      <FormationTuner value={id} onChange={setId} lineup={lineup} />
      <section className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3 text-xs text-[var(--ui-text-muted)]">
        <div>id: <b className="text-[var(--ui-text)]">{id}</b></div>
        <div>movimentos: {JSON.stringify(formationMoves(id))}</div>
        <div>perfil: ataque {profile.attack}, defesa {profile.defense}, controle {profile.control}, lados {profile.cross}</div>
      </section>
    </main>
  );
}
