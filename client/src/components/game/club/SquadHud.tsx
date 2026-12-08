// The squad screen's top readout on a phone: team overall and chemistry in one slim card, so the field
// (what you actually move) starts on the first screen. On a PC (xl) the same card heads the right column beside the field.
import { Info } from 'lucide-react';
import { getChemistryBonus } from '@shared/game/gameEngine';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const DISPLAY = { fontFamily: 'var(--font-display), sans-serif' };

export default function SquadHud({ overall, chemistry, chemColor, onOpenChemistry }: {
  overall: number | null;
  /** Null com a química desligada nas regras: o bloco some. */
  chemistry: number | null;
  chemColor: string;
  onOpenChemistry: () => void;
}) {
  const bonus = getChemistryBonus(chemistry ?? 0);
  return (
    <div className="rounded-xl border px-3 py-2.5 xl:px-4 xl:py-3.5" style={{ background: '#0F0F1A', borderColor: `${chemColor}44` }}>
      <div className="flex items-stretch gap-3">
        {overall !== null && (
          <div className={chemistry !== null ? 'flex shrink-0 flex-col justify-center border-r pr-3' : 'flex flex-1 items-center justify-between'} style={{ borderColor: 'var(--ui-surface-3)' }}>
            <span className="text-[11px] xl:text-sm font-bold uppercase tracking-[0.14em] text-[var(--ui-text-muted)]" style={GAME}>{chemistry !== null ? 'Geral' : 'Geral do time'}</span>
            <span className="text-[30px] xl:text-[42px] font-black leading-none" style={{ ...DISPLAY, color: 'var(--ui-brand-strong)' }}>{overall}</span>
          </div>
        )}
        {chemistry !== null ? <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] xl:text-sm font-bold uppercase tracking-[0.14em] text-[var(--ui-text-muted)]" style={GAME}>Química</span>
            <span className="text-[22px] xl:text-[30px] font-black leading-none tabular-nums" style={{ ...DISPLAY, color: chemColor }}>{chemistry}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full" style={{ background: 'var(--ui-surface-3)' }}>
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, chemistry)}%`, background: chemColor }} />
          </div>
          <div className="mt-1.5 text-[12px] xl:text-base font-bold leading-tight [overflow-wrap:anywhere]" style={{ ...GAME, color: bonus.special === 0 ? 'var(--ui-text-muted)' : 'var(--ui-brand-strong)' }} aria-label="Bônus global do time">
            {bonus.special === 0 ? 'Chegue a 50 para liberar o bônus global' : `+${bonus.passing} passe · +${bonus.pace} ritmo · +${bonus.special} em todos`}
          </div>
        </div> : null}
        {chemistry !== null ? <button
          type="button"
          onClick={onOpenChemistry}
          aria-haspopup="dialog"
          aria-label="Ver a química do time em detalhes"
          className="flex min-h-11 w-11 xl:size-12 shrink-0 items-center justify-center self-center rounded-lg border text-[var(--ui-brand-strong)] transition-colors active:bg-[var(--ui-brand-soft)] xl:hover:bg-[var(--ui-brand-soft)]"
          style={{ borderColor: '#C9A84A66', background: '#C9A40A0D' }}
        >
          <Info className="xl:size-5" size={18} aria-hidden="true" />
        </button> : null}
      </div>
    </div>
  );
}
