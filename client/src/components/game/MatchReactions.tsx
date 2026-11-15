import { useEffect, useRef, useState } from 'react';
import { MessageCircleMore, VolumeX } from 'lucide-react';
import { Button } from '../../design-system';
import { REACTION_REFILL_MS, REACTION_SHOW_MS, reactionLabel, type ReactionId } from '../../../../shared/reactions';
import { readReactionsMuted, subscribeMatchReactions, writeReactionsMuted } from '../../lib/matchReactions';

export const reactionUrl = (id: ReactionId) => `/reactions/${id}.webp`;

/** Botão da barra da partida e bandeja com as 8 reações que a conta escolheu no perfil. Só existe contra outro humano. */
export function ReactionsTray({ slots, onSend, disabled }: { slots: readonly ReactionId[]; onSend: (id: ReactionId) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [cooling, setCooling] = useState(false);
  const [muted, setMuted] = useState(readReactionsMuted);
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const send = (id: ReactionId) => {
    if (cooling) return;
    onSend(id);
    setOpen(false);
    setCooling(true);
    timerRef.current = setTimeout(() => setCooling(false), REACTION_REFILL_MS);
  };
  const toggleMute = () => { const next = !muted; setMuted(next); writeReactionsMuted(next); };

  return (
    <div ref={rootRef} className="relative">
      <Button intent="ghost" onClick={() => setOpen(value => !value)} disabled={disabled} aria-expanded={open} aria-haspopup="true" className="relative overflow-hidden border border-[var(--ui-line-subtle)] px-3 sm:px-4">
        <span className="inline-flex items-center gap-1.5"><MessageCircleMore size={16} /> REAÇÕES</span>
        {cooling && <CooldownBar className="absolute inset-x-0 bottom-0 h-[3px]" />}
      </Button>
      {open && (
        <div role="group" aria-label="Reações" className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-sm rounded-2xl border p-2" style={{ background: 'var(--ui-surface-2)', borderColor: 'var(--ui-line-subtle)' }}>
          {cooling && (
            <div className="mb-1 flex items-center gap-2 px-1" role="status">
              <span className="text-[11px] font-bold" style={{ color: 'var(--ui-text-muted)' }}>Aguarde para mandar outra</span>
              <CooldownBar className="h-1 flex-1 rounded-full" />
            </div>
          )}
          <div className="grid grid-cols-4 gap-1">
            {slots.map(id => ({ id, label: reactionLabel(id) })).map(reaction => (
              <button key={reaction.id} type="button" onClick={() => send(reaction.id)} disabled={cooling} aria-label={reaction.label} title={reaction.label}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 min-h-[80px] disabled:opacity-40 hover:bg-[var(--ui-surface-3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ui-brand)]">
                <img src={reactionUrl(reaction.id)} alt="" draggable={false} className="h-14 w-auto max-w-full" />
                <span className="text-[11px] font-bold leading-none" style={{ color: 'var(--ui-text-muted)' }}>{reaction.label}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={toggleMute} aria-pressed={muted} className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 min-h-[44px] text-xs font-bold hover:bg-[var(--ui-surface-3)]" style={{ color: 'var(--ui-text-muted)' }}>
            <VolumeX size={14} /> {muted ? 'Reações silenciadas. Tocar para ouvir' : 'Silenciar reações do adversário'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Barra que enche em REACTION_REFILL_MS, a mesma espera do servidor. Sem movimento com `prefers-reduced-motion`. */
function CooldownBar({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`${className} block overflow-hidden`} style={{ background: 'var(--ui-surface-3)' }}>
      <span className="reaction-cooldown block h-full w-full" style={{ background: 'var(--ui-brand)', animationDuration: `${REACTION_REFILL_MS}ms` }} />
    </span>
  );
}

type Slot = { id: ReactionId; seq: number } | null;

/**
 * Balão de fala só com o personagem, saindo do lado do time no placar (ponta para cima, na direção do escudo).
 * A reação que você manda sai do seu lado, a do adversário do lado dele. Uma nova substitui a anterior.
 * Fica dentro do cabeçalho do placar, que precisa ser `relative`.
 */
export function ReactionBubbles({ mineOnLeft, rivalId, rivalName }: { mineOnLeft: boolean; rivalId: string; rivalName: string }) {
  const [mine, setMine] = useState<Slot>(null);
  const [rival, setRival] = useState<Slot>(null);
  const timers = useRef<{ mine?: ReturnType<typeof setTimeout>; rival?: ReturnType<typeof setTimeout> }>({});
  useEffect(() => {
    const t = timers.current;
    const off = subscribeMatchReactions(reaction => {
      const side = reaction.fromPlayerId === ME ? 'mine' : reaction.fromPlayerId === rivalId ? 'rival' : null;
      if (!side || (side === 'rival' && readReactionsMuted())) return;
      clearTimeout(t[side]);
      (side === 'mine' ? setMine : setRival)({ id: reaction.reactionId, seq: reaction.seq });
      t[side] = setTimeout(() => (side === 'mine' ? setMine : setRival)(null), REACTION_SHOW_MS);
    });
    return () => { off(); clearTimeout(t.mine); clearTimeout(t.rival); };
  }, [rivalId]);

  const bubble = (slot: Slot, left: boolean) => slot && (
    <div key={slot.seq} className={`reaction-in pointer-events-none absolute top-full z-20 mt-2 ${left ? 'left-3 sm:left-6' : 'right-3 sm:right-6'}`}>
      <div className="relative rounded-2xl border p-1.5" style={{ background: 'var(--ui-surface-2)', borderColor: 'var(--ui-line-subtle)' }}>
        <span aria-hidden="true" className={`absolute -top-1.5 h-3 w-3 rotate-45 border-l border-t ${left ? 'left-6' : 'right-6'}`} style={{ background: 'var(--ui-surface-2)', borderColor: 'var(--ui-line-subtle)' }} />
        <img src={reactionUrl(slot.id)} alt="" className="relative h-16 w-auto sm:h-20" />
      </div>
    </div>
  );
  return (
    <>
      {bubble(mine, mineOnLeft)}
      {bubble(rival, !mineOnLeft)}
      <span role="status" aria-live="polite" className="sr-only">{rival ? `${rivalName}: ${reactionLabel(rival.id)}` : ''}</span>
    </>
  );
}

/** Id usado no canal local para a reação que você mesmo enviou. */
export const ME = 'me';
