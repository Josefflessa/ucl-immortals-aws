// The two marks a player puts on an album card: favorite (a shortcut to find it) and locked (its spare
// copies cannot be sold or traded). They are quick toggles on the card itself, in the card's sheet and in
// the spare list, so nobody has to dig for them.
import { useCallback, type CSSProperties, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { Lock, LockOpen, Star } from 'lucide-react';
import { useAlbum } from '../../contexts/AlbumContext';
import { cn } from '../../lib/utils';

export type CardMark = 'favorite' | 'locked';

const MARK_TEXT: Record<CardMark, { on: string; off: string; hint: string }> = {
  favorite: { on: 'Tirar dos favoritos', off: 'Favoritar', hint: 'Favoritas aparecem no filtro Marcas.' },
  locked: { on: 'Destrancar repetidas', off: 'Trancar repetidas', hint: 'Cartas trancadas não têm as repetidas vendidas nem trocadas.' },
};

const GOLD = 'border-[#E9C46A] bg-[#E9C46A] text-[#171208]';
const GREEN = 'border-[#55CBA0] bg-[#55CBA0] text-[#0B1F18]';

/** Flips a mark on a card and tells the player when the server refuses. */
export function useMarkToggle() {
  const { album, markCards } = useAlbum();
  return useCallback((cardId: string, mark: CardMark) => {
    const sticker = album?.stickers.get(cardId);
    if (!sticker) return;
    const next = mark === 'favorite' ? !sticker.favorite : !sticker.locked;
    markCards([cardId], mark === 'favorite' ? { favorite: next } : { locked: next })
      .catch(cause => toast.error(cause instanceof Error ? cause.message : 'Não foi possível salvar agora.'));
  }, [album, markCards]);
}

/**
 * One toggle (star or padlock): round in the card's sheet, bare icons in the spare list.
 * Gold is the favorite and green is "protected", the same green as a conquered card.
 */
export function MarkButton({ mark, active, onToggle, bare = false, size = 36, className }: {
  mark: CardMark;
  active: boolean;
  onToggle: () => void;
  /** Just the icon, no circle: faint when off, gold or green when on. For lists, where the marks stay quiet. The size is then only the touch area. */
  bare?: boolean;
  size?: number;
  className?: string;
}) {
  const Icon = mark === 'favorite' ? Star : active ? Lock : LockOpen;
  const text = MARK_TEXT[mark];
  const press = (event: MouseEvent) => { event.stopPropagation(); onToggle(); };
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? text.on : text.off}
      title={`${active ? text.on : text.off}. ${text.hint}`}
      onClick={press}
      style={{ width: size, height: size }}
      className={cn(
        'grid shrink-0 place-items-center rounded-full border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]',
        bare
          ? cn('border-transparent bg-transparent hover:bg-white/[.07] active:bg-white/[.12]', active ? (mark === 'favorite' ? 'text-[#E9C46A]' : 'text-[#55CBA0]') : 'text-[var(--ui-text-faint)] opacity-70 hover:text-[var(--ui-text)] hover:opacity-100')
          : active
          ? mark === 'favorite' ? GOLD : GREEN
          : 'border-[var(--ui-line)] bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] hover:border-[var(--ui-line-strong)] hover:text-[var(--ui-text)]',
        className,
      )}
    >
      <Icon size={bare ? 17 : Math.round(size * 0.46)} fill={mark === 'favorite' && active ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}

/** The labeled pair for a card's sheet: what each one does is written next to it. */
export function CardMarkBar({ cardId, showLock = true, className }: { cardId: string; showLock?: boolean; className?: string }) {
  const { album } = useAlbum();
  const toggle = useMarkToggle();
  const sticker = album?.stickers.get(cardId);
  if (!sticker) return null;
  const item = (mark: CardMark, active: boolean) => (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => toggle(cardId, mark)}
      className={cn(
        'flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border px-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]',
        active
          ? mark === 'favorite' ? 'border-[#E9C46A]/60 bg-[#E9C46A]/10' : 'border-[#55CBA0]/60 bg-[#55CBA0]/10'
          : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] hover:border-[var(--ui-line-strong)]',
      )}
    >
      <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-full', active ? (mark === 'favorite' ? 'bg-[#E9C46A] text-[#171208]' : 'bg-[#55CBA0] text-[#0B1F18]') : 'bg-[var(--ui-surface-3)] text-[var(--ui-text-muted)]')}>
        {mark === 'favorite' ? <Star size={15} fill={active ? 'currentColor' : 'none'} /> : active ? <Lock size={15} /> : <LockOpen size={15} />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold leading-tight text-[var(--ui-text)]">{mark === 'favorite' ? (active ? 'Favorita' : 'Favoritar') : (active ? 'Trancada' : 'Trancar')}</span>
        <span className="mt-0.5 block text-caption leading-tight text-[var(--ui-text-muted)]">{mark === 'favorite' ? 'Fica no filtro Marcas.' : (active ? 'Repetidas guardadas.' : 'Protege as repetidas.')}</span>
      </span>
    </button>
  );
  return (
    <div role="group" aria-label="Marcas da carta" className={cn('flex gap-2', className)}>
      {item('favorite', !!sticker.favorite)}
      {showLock ? item('locked', !!sticker.locked) : null}
    </div>
  );
}

/** Small read-only icons for a card that is a favorite and/or locked. Renders nothing for an unmarked card. */
export function CardMarkBadges({ locked, favorite, className, style }: { locked?: boolean; favorite?: boolean; className?: string; style?: CSSProperties }) {
  if (!locked && !favorite) return null;
  return (
    <span className={cn('inline-flex items-center gap-1', className)} style={style}>
      {favorite ? <Star size={13} fill="currentColor" aria-label="Favorita" className="text-[#E9C46A]" /> : null}
      {locked ? <Lock size={13} aria-label="Trancada" className="text-[#55CBA0]" /> : null}
    </span>
  );
}
