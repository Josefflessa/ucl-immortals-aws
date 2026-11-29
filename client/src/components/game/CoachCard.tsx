import { baseFormationId } from '@shared/game/formationVariants';
import type { ReactNode } from 'react';
import { Coach, Formation } from '@shared/game/gameData';
import { PREFERRED_FORMATION_CHEM_BONUS } from '@shared/game/gameEngine';
import { coachBaseDescription, coachPrimeDefinition } from '../../lib/coachPrime';

interface CoachCardProps {
  coach: Coach;
  formation?: Formation;
  isPrime?: boolean;       // Técnico Prime: selo PRIME + foto/moldura quando evoluído
  primePhotoUrl?: string;  // foto Prime do técnico
  bare?: boolean;          // sem container externo — pra compor no painel único
  showHeader?: boolean;    // mantido por compatibilidade; o título fica com o modal pai
}

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

/** One line of the coach's effects: a small label over its text, separated by a hairline. */
function Effect({ label, accent, children }: { label: ReactNode; accent?: string; children: ReactNode }) {
  return (
    <section className="border-t border-[var(--ui-line-subtle)] py-3 first:border-t-0 first:pt-0">
      <h3 className="mb-1 text-caption font-bold tracking-wide-caps" style={{ ...GAME, color: accent ?? 'var(--ui-text-muted)' }}>{label}</h3>
      <div className="text-body leading-snug text-[var(--ui-text)]" style={GAME}>{children}</div>
    </section>
  );
}

// Card do técnico (Meu Time): quem é, o que dá ao time e a formação preferida.
export default function CoachCard({ coach, formation, isPrime = false, primePhotoUrl, bare = false }: CoachCardProps) {
  const photo = isPrime && primePhotoUrl ? primePhotoUrl : coach.photoUrl;
  const primeDefinition = coachPrimeDefinition(coach);
  const baseDescription = coachBaseDescription(coach, isPrime);
  const abilityDescription = isPrime ? primeDefinition.prime : primeDefinition.normal;
  const preferredInUse = formation !== undefined && baseFormationId(formation.id) === coach.preferredFormation;
  return (
    <div className={bare ? 'p-4' : 'rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4'}>
      <div className="flex items-center gap-4">
        {photo && (
          <div className="relative size-[88px] shrink-0">
            <img src={photo} alt={coach.name} referrerPolicy="no-referrer" className="size-full rounded-lg object-cover"
              style={{ objectPosition: 'center top', border: `2px solid ${isPrime ? 'var(--ui-brand-strong)' : 'var(--ui-line)'}` }} />
            {isPrime && <img src="/coaches/prime/moldura.webp" alt="" aria-hidden className="pointer-events-none absolute inset-0 size-full" />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title-sm leading-none text-[var(--ui-text)]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{coach.name}</h2>
            {isPrime && <span className="rounded-sm bg-[var(--ui-brand-strong)] px-1.5 py-px text-micro font-black text-[var(--ui-brand-ink)]" style={GAME}>PRIME</span>}
          </div>
          <p className="mt-1 text-body-sm font-bold text-brand-strong" style={GAME}>{coach.philosophy}</p>
          <p className="mt-1 text-body-sm leading-snug text-[var(--ui-text-muted)]" style={GAME}>{coach.description}</p>
        </div>
      </div>

      <div className="mt-4">
        <Effect label="Bônus base">
          <div className="space-y-1">{baseDescription.map((line, index) => <p key={index}>{line}</p>)}</div>
        </Effect>
        <Effect label={`Habilidade · ${primeDefinition.name}`} accent={isPrime ? 'var(--ui-brand-strong)' : '#A78BFA'}>
          {abilityDescription}
        </Effect>
        {isPrime && primeDefinition.signature && (
          <Effect label={`Assinatura · ${primeDefinition.signatureName}`} accent="var(--ui-brand-strong)">
            {primeDefinition.signature}
          </Effect>
        )}
        {coach.preferredFormation && (
          <Effect label="Formação preferida">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="rounded-sm border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-2 py-0.5 text-body-sm font-black text-brand-strong">{coach.preferredFormation}</span>
              <span className="text-body-sm" style={{ color: preferredInUse ? 'var(--ui-success)' : 'var(--ui-text-muted)' }}>
                {preferredInUse
                  ? <>Em uso: <b>+{PREFERRED_FORMATION_CHEM_BONUS} de química geral</b></>
                  : <>Use para ganhar <b className="text-[var(--ui-success)]">+{PREFERRED_FORMATION_CHEM_BONUS} de química geral</b></>}
              </span>
            </div>
          </Effect>
        )}
      </div>
    </div>
  );
}
