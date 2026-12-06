// The stage of the phone formation screen: the chosen shape drawn big (every slot with its role), what it does
// (control, attack, defence), who it beats and who beats it. It answers "what am I picking?" in one look,
// so the choice never means reading a column of text cards.
import { Star } from 'lucide-react';
import { type Formation } from '@shared/game/gameData';
import { formationAdvantageLabelForAnalysisLevel, formationProfile } from '@shared/game/gameEngine';
import MiniPitch from '../draft/MiniPitch';
import { ImpactRows } from '../ImpactMeter';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

function MatchupLine({ tone, label, ids }: { tone: 'good' | 'bad'; label: string; ids: readonly string[] }) {
  const color = tone === 'good' ? 'var(--ui-success)' : 'var(--ui-caution)';
  return (
    <div className="flex items-center gap-2" style={GAME}>
      <span className="w-[92px] shrink-0 text-[11px] xl:w-[132px] xl:text-sm font-black leading-tight" style={{ color }}>{label}</span>
      <div className="flex min-w-0 flex-wrap gap-1">
        {ids.length === 0 ? <span className="text-xs text-[var(--ui-text-muted)]">nenhuma</span> : ids.map(id => (
          <span key={id} className="rounded-md px-1.5 py-0.5 font-display text-xs leading-none tracking-caps xl:text-sm" style={{ color, border: `1px solid ${color}`, background: 'rgba(255,255,255,.03)' }}>{id}</span>
        ))}
      </div>
    </div>
  );
}

/** `flat` is the desktop side panel: no phone margin, same card as the phone, without the phone margin. */
export default function FormationStage({ formation, preferred, pitchWidth = 148, flat = false }: { formation: Formation; preferred: boolean; pitchWidth?: number; flat?: boolean }) {
  return (
    <section aria-label={`Formação ${formation.name}`} className={flat ? 'rounded-2xl border border-[var(--ui-line-subtle)] p-4' : 'mx-4 rounded-2xl border border-[var(--ui-line-subtle)] p-3'} style={{ background: 'radial-gradient(120% 80% at 0% 0%, rgba(201,168,76,.10) 0%, transparent 60%), var(--ui-surface-1)' }}>
      <div className="flex gap-3">
        <MiniPitch formation={formation} players={[]} width={pitchWidth} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-col items-start gap-1">
            <h2 className="whitespace-nowrap font-display text-[34px] leading-none tracking-caps text-[var(--ui-brand-strong)]">{formation.name}</h2>
            {preferred ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-1.5 py-0.5 text-[10px] font-black text-[var(--ui-brand-strong)] xl:px-2 xl:text-xs" style={GAME}>
                <Star size={10} fill="currentColor" aria-hidden="true" />Preferida
              </span>
            ) : null}
          </div>
          <ImpactRows profile={formationProfile(formation.id)} />
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1.5 border-t border-[var(--ui-line-subtle)] pt-3">
        <MatchupLine tone="good" label="Vantagem contra" ids={formation.counters} />
        <MatchupLine tone="bad" label="Desvantagem contra" ids={formation.counteredBy} />
        <p className="text-[11px] leading-snug text-[var(--ui-text-muted)] xl:text-sm" style={GAME}>Um confronto favorável dá <b className="text-[var(--ui-success)]">{formationAdvantageLabelForAnalysisLevel(1).toLowerCase()}</b> ao time durante a partida.</p>
      </div>
    </section>
  );
}
