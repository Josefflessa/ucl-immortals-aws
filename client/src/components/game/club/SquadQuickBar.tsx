// Formation, tactic and coach as one row of three buttons (phone and PC). Each opens the same panel the desktop cards open.
import { GraduationCap } from 'lucide-react';
import TacticIcon from '../TacticIcon';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' };
const BUTTON = 'flex min-h-[60px] xl:min-h-[76px] min-w-0 flex-col justify-center gap-0.5 rounded-lg border bg-[#080F0AEE] px-2.5 py-1.5 text-left transition-colors active:bg-[#1A2A1A] xl:hover:bg-[#1A2A1A] focus-visible:outline-none focus-visible:ring-2';

export default function SquadQuickBar({ formationName, tactic, coach, coachPhoto, coachPrime, onOpen }: {
  formationName: string;
  tactic: { id: string; icon: string; name: string };
  coach?: { name: string };
  coachPhoto?: string;
  coachPrime: boolean;
  onOpen: (panel: 'formation' | 'tactic' | 'coach') => void;
}) {
  return (
    <div className={`grid gap-2 ${coach ? 'grid-cols-[0.8fr_1.1fr_1.1fr]' : 'grid-cols-2'}`}>
      <button type="button" onClick={() => onOpen('formation')} className={`${BUTTON} border-primary/60 focus-visible:ring-primary`} title="Abrir configurações da formação">
        <span className="block text-[11px] xl:text-sm font-bold uppercase tracking-[0.12em] text-[#B4B4C4]" style={GAME}>Formação</span>
        <span className="block text-base xl:text-xl font-black leading-tight text-[#F0D77A]" style={DISPLAY}>{formationName}</span>
      </button>
      <button type="button" onClick={() => onOpen('tactic')} className={`${BUTTON} border-[#818CF899] focus-visible:ring-[#818CF8]`} title="Abrir configurações da tática">
        <span className="flex items-center justify-between gap-1 text-[11px] xl:text-sm font-bold uppercase tracking-[0.12em] text-[#B4B4C4]" style={GAME}>Tática<TacticIcon tactic={tactic.id} fallback={tactic.icon} size={28} /></span>
        {/* The name may take two lines: a cut name ("Equilibr...") is worse than a taller button. */}
        <span className="block text-[15px] xl:text-lg font-black leading-tight text-[#C7D2FE] [overflow-wrap:anywhere]" style={DISPLAY}>{tactic.name}</span>
      </button>
      {coach ? (
        <button type="button" onClick={() => onOpen('coach')} className={`${BUTTON} border-primary/60 focus-visible:ring-primary`} title="Abrir informações do treinador e do estádio">
          <span className="block text-[11px] xl:text-sm font-bold uppercase tracking-[0.12em] text-[#B4B4C4]" style={GAME}>Treinador{coachPrime ? ' · Prime' : ''}</span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="h-6 w-6 xl:size-8 shrink-0 overflow-hidden rounded bg-[#15151F]">
              {coachPhoto
                ? <img src={coachPhoto} alt="" aria-hidden="true" className="h-full w-full object-cover object-top" referrerPolicy="no-referrer" />
                : <GraduationCap size={14} aria-hidden="true" className="m-1 text-brand-strong" />}
            </span>
            <span className="min-w-0 text-[13px] xl:text-base font-black leading-tight text-[#F0D77A] [overflow-wrap:anywhere]" style={DISPLAY}>{coach.name}</span>
          </span>
        </button>
      ) : null}
    </div>
  );
}
