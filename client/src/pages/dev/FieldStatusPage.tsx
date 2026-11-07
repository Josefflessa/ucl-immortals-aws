// Dev-only (#campo-status): the match field of a team in every formation, with a yellow card, two yellows,
// a red card or an injury on the starters (and the rating, goal and assist marks, in every mix), to check that those marks read
// clearly and that no neighbouring card covers them. Pick a formation with the buttons.
import { useMemo, useState } from 'react';
import { FORMATIONS } from '@shared/game/gameData';
import { generateBotTeam } from '@shared/game/gameEngine';
import { seededRandom, withRandomSource } from '@shared/game/random';
import MatchFieldView from '../../components/game/MatchFieldView';
import { cn } from '../../lib/utils';

export default function FieldStatusPage() {
  const [formationId, setFormationId] = useState(FORMATIONS[0].id);
  const base = useMemo(() => withRandomSource(seededRandom(7), () => generateBotTeam('Meu Time', 0.9)), []);
  const team = useMemo(() => ({ ...base, formationId }), [base, formationId]);
  const starters = team.players.slice(0, 11);

  // A spread of marks: one yellow, two yellows, an injury, a red, a yellow plus an injury.
  const disciplineByPlayer = Object.fromEntries(starters.map((player, index) => {
    const kind = index % 5;
    return [player.id, { yellow: kind === 0 || kind === 4 ? 1 : kind === 1 ? 2 : 0, red: kind === 3, injury: kind === 2 || kind === 4 }];
  }));
  const ratings = Object.fromEntries(starters.map((player, index) => [player.id, 5.4 + (index % 7) * 0.7]));
  // Goals and assists in every mix: only a goal, only an assist, both, and more than one of each.
  const MIXES = [[1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 2], [3, 0], [3, 1], [0, 0], [1, 2], [0, 0]];
  const goalsByPlayer = Object.fromEntries(starters.map((player, index) => [player.id, MIXES[index][0]]));
  const assistsByPlayer = Object.fromEntries(starters.map((player, index) => [player.id, MIXES[index][1]]));

  return (
    <div className="mx-auto max-w-md p-3">
      <div role="group" aria-label="Formação" className="mb-3 flex flex-wrap gap-1.5">
        {FORMATIONS.map(formation => (
          <button
            key={formation.id}
            type="button"
            aria-pressed={formation.id === formationId}
            onClick={() => setFormationId(formation.id)}
            className={cn('rounded-full border px-3 py-1.5 text-xs font-bold', formation.id === formationId ? 'border-[var(--ui-brand-strong)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line)] text-[var(--ui-text-muted)]')}
          >
            {formation.name}
          </button>
        ))}
      </div>
      <MatchFieldView
        team={team}
        ratings={ratings}
        goalsByPlayer={goalsByPlayer}
        assistsByPlayer={assistsByPlayer}
        disciplineByPlayer={disciplineByPlayer}
        accent="#E8C84A"
        disableEntryAnimation
      />
    </div>
  );
}
