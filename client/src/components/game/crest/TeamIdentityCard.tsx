// The phone's "Nome e escudo" stage: the club's crest big (tap it to change), the name typed right under it,
// everything the step asks on one screen. The crest list lives in the CrestPicker sheet.
import { ChevronRight } from 'lucide-react';
import { getCrest } from '@shared/game/crests';
import Crest from '../Crest';
import { Field, Input } from '../../../design-system';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

interface TeamIdentityCardProps {
  crestId: string | null;
  teamName: string;
  onTeamName: (name: string) => void;
  onOpenPicker: () => void;
  onRemoveCrest: () => void;
  nameValid: boolean;
  onSubmit: () => void;
}

export default function TeamIdentityCard({ crestId, teamName, onTeamName, onOpenPicker, onRemoveCrest, nameValid, onSubmit }: TeamIdentityCardProps) {
  const crest = getCrest(crestId);
  return (
    <section aria-label="Seu time" className="mx-4 rounded-2xl border border-[var(--ui-line-subtle)] px-4 pb-4 pt-5" style={{ background: 'radial-gradient(90% 70% at 50% 0%, rgba(201,168,76,.14) 0%, transparent 70%), var(--ui-surface-1)' }}>
      <button type="button" onClick={onOpenPicker} aria-label="Escolher o escudo" className="group mx-auto flex flex-col items-center gap-3">
        <span className="grid size-[132px] place-items-center rounded-[28px] border border-[var(--ui-brand-line)] bg-[var(--ui-surface-inset)] shadow-[0_0_28px_rgba(201,168,76,.18)] transition-transform group-active:scale-95">
          <Crest crestId={crestId} name={teamName.trim() || undefined} size={92} />
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-brand-soft)] px-3 py-1.5 text-xs font-black text-[var(--ui-brand-strong)]" style={GAME}>
          {crest ? crest.name : 'Escolher escudo'}<ChevronRight size={14} aria-hidden="true" />
        </span>
      </button>
      {crest ? (
        <div className="mt-1 text-center">
          <button type="button" onClick={onRemoveCrest} className="text-xs font-semibold text-[var(--ui-text-muted)] underline-offset-2 hover:underline" style={GAME}>Remover escudo</button>
        </div>
      ) : (
        <p className="mt-1 text-center text-xs text-[var(--ui-text-muted)]" style={GAME}>Opcional. Sem escudo, o time usa as iniciais.</p>
      )}
      <Field
        label="Nome do seu time"
        htmlFor="team-name"
        hint={nameValid ? 'Aparece na competição e no histórico.' : 'Use pelo menos 2 letras para continuar.'}
        className="mt-4 border-t border-[var(--ui-line-subtle)] pt-4"
      >
        <Input
          id="team-name"
          type="text"
          value={teamName}
          onChange={event => onTeamName(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') onSubmit(); }}
          placeholder="Ex.: Real Madrid Lendário"
          maxLength={20}
          autoComplete="off"
        />
      </Field>
    </section>
  );
}
