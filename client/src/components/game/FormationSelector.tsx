// UCL Immortals — Formation selector (the "Formação" window of the squad screen)
// Lets the manager pick the team's formation and adjust it on the Prancheta (post-draft and between matches in
// MEU TIME). Short on purpose: one compact row of formations, the Prancheta as the main piece, and one block with
// the impact and the matchups. On a phone it is one column (formations, pitch, impact); on a wide screen the pitch
// is on the left and the choices and numbers on the right, all visible without scrolling. The impact comes from
// formationProfile so the UI matches the actual engine behaviour.

import { FORMATIONS, type Player } from '@shared/game/gameData';
import { formationAllowed } from '@shared/game/ruleset';
import { useGame } from '../../contexts/GameContext';
import { formationAdvantageColorForAnalysisLevel, formationAdvantageLabelForAnalysisLevel, formationProfile } from '@shared/game/gameEngine';
import ImpactMeter from './ImpactMeter';
import { Chip } from '../../design-system';
import { baseFormationId, getFormation } from '@shared/game/formationVariants';
import FormationTuner from './formation/FormationTuner';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const LABEL = 'text-[12px] font-black uppercase tracking-[0.12em] text-[var(--ui-text-soft)]';

function MatchupRow({ tone, ids }: { tone: 'positive' | 'negative'; ids: string[] }) {
  const positive = tone === 'positive';
  const color = positive ? '#5EDB82' : '#FB9A62';
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="shrink-0 text-[12px] font-black leading-tight" style={{ color }}>{positive ? '↑ Vantagem contra' : '↓ Desvantagem contra'}</span>
      <div className="flex min-w-0 flex-wrap gap-1.5" aria-label={positive ? 'Formações contra as quais esta tem vantagem' : 'Formações contra as quais esta tem desvantagem'}>
        {ids.length === 0 ? <span className="text-xs font-bold text-[var(--ui-text-faint)]">nenhuma</span> : ids.map(id => (
          <span key={id} className="rounded-md px-2 py-0.5 text-xs font-black tracking-wide" style={{ color, background: `${color}18`, border: `1px solid ${color}55` }}>{id}</span>
        ))}
      </div>
    </div>
  );
}

interface Props {
  value: string | undefined;
  onChange: (id: string) => void;
  analysisLevel?: number;
  /** The starters by slot, so the Prancheta can show who ends up out of position. */
  lineup?: ReadonlyArray<Player | null | undefined>;
}

export default function FormationSelector({ value, onChange, analysisLevel = 1, lineup }: Props) {
  const { state } = useGame();
  const active = getFormation(value) ?? FORMATIONS[0];
  const activeBase = baseFormationId(active.id);
  const base = FORMATIONS.find(f => f.id === activeBase) ?? FORMATIONS[0];
  const matchupLabel = formationAdvantageLabelForAnalysisLevel(analysisLevel);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start" style={GAME}>
      {/* 1. The formations: one compact row (two lines on a phone). */}
      <section aria-label="Escolha a formação" className="lg:col-start-2 lg:row-start-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <h3 className={LABEL}>Formação</h3>
          <span className="text-[12px] text-[var(--ui-text-faint)]">Trocar reposiciona os jogadores</span>
        </div>
        <div role="group" aria-label="Formações" className="grid grid-cols-3 gap-2">
          {FORMATIONS.filter(item => formationAllowed(state.ruleSet, item.id) || item.id === value).map(f => (
            <Chip key={f.id} selected={f.id === activeBase} onClick={() => { if (f.id !== activeBase) onChange(f.id); }} className="min-h-11 w-full justify-center font-display text-base tracking-wide">
              {f.name}
            </Chip>
          ))}
        </div>
      </section>

      {/* 2. The impact of what is on the pitch: above the pitch on a phone, so it stays in view while you drag. */}
      <section aria-label={`Impacto da ${active.name}`} className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 lg:col-start-2 lg:row-start-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className={LABEL}>Impacto no jogo</h3>
          <span className="font-display text-base tracking-wide text-[var(--ui-brand-strong)]">{active.name}</span>
        </div>
        <ImpactMeter profile={formationProfile(active.id)} minHeight={96} />
      </section>

      {/* 3. The Prancheta, the main piece. */}
      <div className="lg:col-start-1 lg:row-span-3 lg:row-start-1">
        <FormationTuner value={active.id} onChange={onChange} lineup={lineup} />
      </div>

      {/* 4. Matchups. */}
      <section aria-label="Confrontos" className="space-y-1.5 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 lg:col-start-2 lg:row-start-3">
        <h3 className={LABEL}>Confrontos</h3>
        <MatchupRow tone="positive" ids={base.counters} />
        <MatchupRow tone="negative" ids={base.counteredBy} />
        <p className="pt-1 text-[12px] leading-snug text-[var(--ui-text-faint)]">
          A vantagem dá um bônus à partida, não garante o resultado: ela vale <b style={{ color: formationAdvantageColorForAnalysisLevel(analysisLevel) }}>{matchupLabel}</b>. Contra as outras formações o confronto é equilibrado.
        </p>
      </section>
    </div>
  );
}
