// UCL Immortals — botão "Assistir" de quem não joga a partida (liga e mata-mata, online). Um só visual nas duas fases.
import { Eye } from 'lucide-react';
import { INLINE_ICON } from './inlineIcon';

export default function SpectateButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={event => { event.stopPropagation(); onClick(); }}
      onKeyDown={event => event.stopPropagation()}
      disabled={disabled}
      className="px-3 sm:px-4 py-2 max-lg:min-h-11 rounded-lg text-xs font-black tracking-wider transition-all hover:scale-[1.03] disabled:cursor-wait disabled:opacity-60 disabled:hover:scale-100"
      style={{ background: 'linear-gradient(135deg, #4338CA, #6366F1)', color: '#fff', fontFamily: 'var(--font-game), sans-serif', boxShadow: '0 0 14px rgba(99,102,241,0.25)' }}
    >
      <Eye {...INLINE_ICON} />{label}
    </button>
  );
}
