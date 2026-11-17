// Stands where the "Estou pronto" button is for someone who has no match in the round (usually the host with a bye),
// so they follow the same count the participants see. It is a status, not a button: it cannot be pressed.
import { CircleCheck, Eye } from 'lucide-react';

const INLINE = { size: 18, className: 'mr-1.5 inline -mt-0.5', 'aria-hidden': true } as const;

export default function ObserverReadyBadge({ readyCount, total, allReady }: { readyCount: number; total: number; allReady: boolean }) {
  return (
    <div
      role="status"
      className="mb-2 flex w-full items-center justify-center rounded-xl border px-3 py-3 text-lg font-black tracking-widest max-lg:mb-0 max-lg:min-h-12 max-lg:w-auto max-lg:shrink-0 max-lg:py-0 max-lg:text-base max-lg:tracking-normal"
      style={{
        fontFamily: 'var(--font-display), sans-serif',
        background: 'var(--ui-surface-2)',
        borderColor: allReady ? 'var(--ui-success)' : 'var(--ui-line)',
        color: allReady ? 'var(--ui-success)' : 'var(--ui-text-muted)',
      }}
    >
      {allReady ? <CircleCheck {...INLINE} /> : <Eye {...INLINE} />}
      <span className="max-lg:hidden">{allReady ? 'TODOS PRONTOS' : 'VOCÊ NÃO JOGA'}</span>
      <span className="lg:hidden">{allReady ? 'Prontos' : 'Sem jogo'}</span>
      <span className="ml-1.5 rounded-full bg-black/25 px-1.5 py-0.5 font-ui text-xs tabular-nums">{readyCount}/{total}</span>
    </div>
  );
}
