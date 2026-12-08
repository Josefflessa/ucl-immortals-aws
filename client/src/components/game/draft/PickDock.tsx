// Pieces of the draft's pick UI on a phone: the chip that says where a card would play, and the slim bar with the
// card in hand and its confirm button, shown on the views that do not list the cards.
import type { ReactNode } from 'react';
import { Armchair, X } from 'lucide-react';
import { getRarityColor, type Player } from '@shared/game/gameData';
import { Button } from '../../../design-system';
import PlayerAvatar from '../PlayerAvatar';
import { getPlayerCardDisplayStats } from '../PlayerCard';
import { cn } from '../../../lib/utils';
import { useHiddenCardInfo } from '../hiddenCardInfo';

/** Where a pick would go: a slot of the starting XI (with its role) or the bench. */
export type DraftLanding = { kind: 'slot'; label: string } | { kind: 'bench' } | null;

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

/** A small round button that puts the card back without confirming it. Inside the dock's corner, so it never sits over the cards above. */
function ClearButton({ onClear, className }: { onClear: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label="Desmarcar carta"
      className={cn('grid size-11 shrink-0 place-items-center rounded-full bg-[var(--ui-surface-3)] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]', className)}
    >
      <X size={20} strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
}

export function LandingChip({ landing, className }: { landing: DraftLanding; className?: string }) {
  if (!landing) return null;
  return landing.kind === 'bench' ? (
    <span className={cn('inline-flex items-center gap-1 rounded-md bg-cyan-400/12 px-1.5 py-0.5 text-[11px] font-black leading-none text-cyan-300', className)} style={GAME}>
      <Armchair size={11} aria-hidden="true" />BANCO
    </span>
  ) : (
    <span className={cn('inline-flex items-center rounded-md bg-[var(--ui-brand-soft)] px-1.5 py-0.5 text-[11px] font-black leading-none text-[var(--ui-brand-strong)]', className)} style={GAME}>
      {landing.label}
    </span>
  );
}

/** The slim version of the dock, for the other tabs: the card waiting to be confirmed and a compact button. */
export function PickBar({ player, landing, onConfirm, onClear }: { player: Player; landing: DraftLanding; onConfirm: () => void; onClear?: () => void }) {
  const stats = getPlayerCardDisplayStats(player, player.competitionAlbumLevel ?? 0);
  const hidden = useHiddenCardInfo();
  return (
    <div className="flex items-center gap-3 rounded-t-3xl border border-b-0 border-[var(--ui-brand-line)] bg-[var(--ui-bg-raised)]/97 px-4 pt-2.5 shadow-[0_-18px_44px_rgba(0,0,0,.55)]" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
      <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={44} />
      <div className="min-w-0 flex-1" style={GAME}>
        <div className="truncate text-base font-black text-[var(--ui-text)]">{player.shortName}</div>
        <div className="mt-0.5 flex items-center gap-1.5"><LandingChip landing={landing} /><span className="font-display text-lg leading-none tabular-nums" style={{ color: hidden.has('rarity') ? 'var(--ui-text)' : getRarityColor(player.rarity) }}>{hidden.has('overall') ? '?' : stats.overall}</span></div>
      </div>
      {onClear ? <ClearButton onClear={onClear} /> : null}
      <Button type="button" intent="primary" onClick={onConfirm}>CONFIRMAR ✓</Button>
    </div>
  );
}
