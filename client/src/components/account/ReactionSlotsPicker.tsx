import { useState } from 'react';
import { Check } from 'lucide-react';
import { reactionLabel, type ReactionId } from '@shared/reactions';
import { cn } from '../../lib/utils';

const tile = (selected: boolean) => cn(
  'relative flex min-h-[84px] min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border bg-[var(--ui-surface-1)] p-2 text-center transition-colors disabled:opacity-60',
  selected ? 'border-[var(--ui-brand)] ring-2 ring-[var(--ui-brand)]/35' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-line-strong)]',
);

/** Só a página de teste usa: simula reações que ainda não existem, com a arte e o nome de outra. */
export interface ReactionLook { art: (id: ReactionId) => string; label: (id: ReactionId) => string }
const REAL_LOOK: ReactionLook = { art: id => `/reactions/${id}.webp`, label: reactionLabel };

function Face({ id, look }: { id: ReactionId; look: ReactionLook }) {
  return (
    <>
      <img src={look.art(id)} alt="" draggable={false} className="h-14 w-auto" />
      <span className="max-w-full truncate text-[11px] font-bold leading-none text-[var(--ui-text-muted)]">{look.label(id)}</span>
    </>
  );
}

/**
 * As vagas da bandeja de reações da partida, e as reações que a conta tem. Toque numa vaga e depois na reação
 * que vai nela (se já estiver em outra vaga, as duas trocam). Sem reação sobrando (hoje, só as 8 iniciais) a lista de baixo some e
 * a troca é de vaga com vaga. Usado na etapa Cosméticos (não há aba no perfil).
 */
export default function ReactionSlotsPicker({ value, owned, onChange, look = REAL_LOOK }: { value: readonly ReactionId[]; owned: readonly ReactionId[]; onChange: (next: ReactionId[]) => void; look?: ReactionLook }) {
  const [slot, setSlot] = useState<number | null>(null);
  const hasExtras = owned.length > value.length;
  const tapSlot = (index: number) => {
    if (!hasExtras && slot !== null && slot !== index) {
      const next = [...value];
      [next[slot], next[index]] = [next[index], next[slot]];
      onChange(next);
      setSlot(null);
      return;
    }
    setSlot(current => current === index ? null : index);
  };
  const place = (id: ReactionId) => {
    if (slot === null) return;
    const next = [...value];
    const from = next.indexOf(id);
    if (from >= 0) next[from] = next[slot];
    next[slot] = id;
    onChange(next);
    setSlot(null);
  };
  return (
    <div className="space-y-4">
      {/* As 8 que vão para a partida: num painel só delas, com número em cada vaga. */}
      <div className={'rounded-2xl border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] p-2'}>
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="font-display text-sm leading-none tracking-caps text-[var(--ui-brand-strong)]">Na partida</span>
          <span className="text-[11px] font-bold tabular-nums text-[var(--ui-text-muted)]">{value.length}/{value.length}</span>
        </div>
        <div role="group" aria-label="Vagas" className="grid grid-cols-4 gap-2">
          {value.map((id, index) => (
            <button key={index} type="button" aria-pressed={slot === index} aria-label={`Vaga ${index + 1}: ${look.label(id)}`} onClick={() => tapSlot(index)} className={tile(slot === index)}>
              <span aria-hidden="true" className="absolute left-1 top-0.5 text-[10px] font-black tabular-nums text-[var(--ui-text-faint)]">{index + 1}</span>
              <Face id={id} look={look} />
            </button>
          ))}
        </div>
      </div>
      {hasExtras ? (
        <div className="space-y-2">
          <span className="block px-1 font-display text-sm leading-none tracking-caps text-[var(--ui-text-soft)]">{slot === null ? 'Suas reações' : `Vaga ${slot + 1}: escolha a reação`}</span>
          <div role="group" aria-label="Suas reações" className="grid grid-cols-4 gap-2">
            {owned.map(id => {
              const equipped = value.includes(id);
              return (
                <button key={id} type="button" disabled={slot === null} aria-label={look.label(id)} onClick={() => place(id)} className={cn(tile(false), equipped && 'border-[var(--ui-brand-line)]')}>
                  <Face id={id} look={look} />
                  {equipped ? <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-[var(--ui-brand)] text-[#0B0B14]"><Check size={10} strokeWidth={3} /></span> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
