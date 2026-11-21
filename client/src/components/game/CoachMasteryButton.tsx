// 🎓 Opens the active coach's Filosofia de Jogo for the running competition (solo or online).
// It is drawn as the bottom band of the coach's own card: name, nodes owned and the button.
// Before the competition starts (Revisão do Elenco) there is no team yet: the strip opens the tree as a preview.
// At the end (CoachPhilosophyReview, final report) the same band opens the tree as it ended, read-only.
import { useState } from 'react';
import { COACHES, type Coach } from '@shared/game/gameData';
import { coachMasteryOf, philosophyPoints, schoolOf, schoolTree, type CoachMasteryBook, type MasteryNodeId } from '@shared/game/coachMastery';
import { philosophyAllowed } from '@shared/game/ruleset';
import { useGame } from '../../contexts/GameContext';
import CoachMasteryTree from './CoachMasteryTree';

interface StripProps {
  coach: Coach;
  nodes?: readonly MasteryNodeId[];
  /** Shown next to the progress (points to use, points earned…). */
  badge?: string;
  action: string;
  onClick: () => void;
}

/** The philosophy band: name, nodes owned, and the button that opens the tree. */
function PhilosophyStrip({ coach, nodes, badge, action, onClick }: StripProps) {
  const school = schoolOf(coach.id);
  const owned = nodes?.length ?? 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full min-w-0 items-center gap-3 border-t border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-3 py-2.5 text-left transition-colors hover:bg-[#1A2414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      title="Abrir a Filosofia de Jogo do treinador"
      style={{ fontFamily: 'var(--font-game), sans-serif' }}
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-body-sm font-bold text-brand-strong">Filosofia {school.name}</span>
          {nodes && <span className="shrink-0 text-label text-[var(--ui-text-muted)]">{owned}/{schoolTree(school.id).length}</span>}
          {badge && (
            <span className="shrink-0 self-center rounded-sm bg-[var(--ui-brand-strong)] px-1.5 py-px text-micro font-black text-[var(--ui-brand-ink)]">{badge}</span>
          )}
        </span>
      </span>
      <span className="shrink-0 rounded-sm border border-[var(--ui-brand-line)] px-2.5 py-1 text-label font-bold text-brand-strong transition-colors group-hover:bg-[var(--ui-surface-1)]">{action}</span>
    </button>
  );
}

export default function CoachMasteryButton() {
  const { state, dispatch, masteryUnlockOnline, masteryResetOnline } = useGame();
  const [open, setOpen] = useState(false);
  const team = state.playerTeam;
  const coachId = team?.coachId ?? state.selectedCoachId;
  const coach = coachId ? COACHES.find(c => c.id === coachId) : undefined;
  // Competição personalizada com a filosofia desligada: nem a faixa aparece.
  if (!coach || !philosophyAllowed(state.ruleSet)) return null;
  const online = state.mode === 'online';
  const progress = team ? coachMasteryOf(team) : undefined;
  const wallet = team ? philosophyPoints(team) : undefined;

  return (
    <>
      <PhilosophyStrip
        coach={coach}
        nodes={progress?.nodes}
        badge={wallet && wallet.available > 0 ? `${wallet.available} ${wallet.available === 1 ? 'ponto' : 'pontos'} para usar` : undefined}
        action={team ? 'Abrir' : 'Ver árvore'}
        onClick={() => setOpen(true)}
      />
      {open && (
        <CoachMasteryTree
          coach={coach}
          open={open}
          onOpenChange={setOpen}
          progress={progress}
          prime={!!team?.coachPrime}
          points={wallet?.available ?? 0}
          earned={wallet?.earned ?? 0}
          onUnlock={nodeId => (online ? masteryUnlockOnline(nodeId) : dispatch({ type: 'MASTERY_UNLOCK', nodeId }))}
          onReset={() => (online ? masteryResetOnline() : dispatch({ type: 'MASTERY_RESET' }))}
          credits={state.points}
        />
      )}
    </>
  );
}

/** Final report: the philosophy as it ended, opening the tree read-only. */
export function CoachPhilosophyReview({ coach, team }: {
  coach: Coach;
  team: { coachId: string; coachPrime?: boolean; coachMastery?: CoachMasteryBook; philosophyRaw?: number; philosophyScale?: number };
}) {
  const [open, setOpen] = useState(false);
  const progress = coachMasteryOf(team, coach.id);
  const earned = philosophyPoints(team).earned;
  return (
    <>
      <PhilosophyStrip
        coach={coach}
        nodes={progress.nodes}
        badge={earned > 0 ? `${earned} ${earned === 1 ? 'ponto ganho' : 'pontos ganhos'}` : undefined}
        action="Ver árvore"
        onClick={() => setOpen(true)}
      />
      {open && <CoachMasteryTree coach={coach} open={open} onOpenChange={setOpen} progress={progress} prime={!!team.coachPrime} editable={false} />}
    </>
  );
}
