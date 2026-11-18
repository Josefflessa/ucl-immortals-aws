// Small visual pieces of the album: a pack or envelope, an album slot (the sticker
// or its numbered silhouette), the level stars and the coin amount.
import { Minus, Plus, Sparkles, Star } from 'lucide-react';
import { parseItemKey, type AlbumItemKey } from '@shared/game/album';
import type { Player } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import AlbumPackArt, { ALBUM_ENVELOPE_ASPECT, ALBUM_PACK_ASPECT } from './AlbumPackArt';
import type { AlbumLevel } from '../game/AlbumLevelFrame';
import { cn } from '../../lib/utils';
import { ObjIcon } from '../../design-system';
import { CardMarkBadges } from './CardMarks';
import { albumFrameOverflow } from '../game/AlbumLevelFrame';

/** A pack (its artwork) or an envelope (drawn: a sealed envelope in the tier's color). */
export function ItemArt({ itemKey, height = 96, className }: { itemKey: AlbumItemKey; height?: number; className?: string }) {
  const parsed = parseItemKey(itemKey);
  if (!parsed) return null;
  // An envelope is wide: its height is a bit less than a packet's, for the same visual weight.
  const pack = parsed.kind === 'pack';
  const h = pack ? height : Math.round(height * 0.62);
  return (
    <AlbumPackArt
      kind={parsed.kind}
      tier={parsed.tier}
      className={className}
      style={{ height: h, width: Math.round(h * (pack ? ALBUM_PACK_ASPECT : ALBUM_ENVELOPE_ASPECT)), filter: 'drop-shadow(0 8px 14px rgba(0,0,0,.5))' }}
    />
  );
}

export function LevelStars({ level, size = 11, className }: { level: number; size?: number; className?: string }) {
  if (level <= 0) return null;
  return (
    <span className={cn('inline-flex items-center gap-[2px]', className)} aria-label={`Nível ${level} de 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={size} strokeWidth={2} aria-hidden="true" className={i < level ? 'fill-[#E9C46A] text-[#E9C46A]' : 'text-white/25'} />
      ))}
    </span>
  );
}

export function CoinAmount({ value, className, size = 15 }: { value: number; className?: string; size?: number }) {
  return (
    <span className={cn('inline-flex items-center gap-1 font-bold tabular-nums text-[#E9C46A]', className)}>
      <ObjIcon name="moeda" size={Math.round(size * 1.45)} />
      {value.toLocaleString('pt-BR')}
    </span>
  );
}

export function QuantityStepper({ value, onChange, label, min = 1, max = 10, canIncrease = true, disabled = false }: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
  canIncrease?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex h-10 shrink-0 items-center rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]" role="group" aria-label={`Quantidade de ${label}`}>
      <button type="button" aria-label={`Diminuir ${label}`} disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - 1))} className="flex size-9 items-center justify-center rounded-l-lg text-[var(--ui-text-muted)] transition-colors hover:bg-white/[.04] disabled:cursor-not-allowed disabled:opacity-30"><Minus size={14} aria-hidden="true" /></button>
      <span aria-live="polite" aria-atomic="true" className="min-w-7 text-center text-sm font-bold tabular-nums text-[var(--ui-text)]">{value}</span>
      <button type="button" aria-label={`Aumentar ${label}`} disabled={disabled || value >= max || !canIncrease} onClick={() => onChange(Math.min(max, value + 1))} className="flex size-9 items-center justify-center rounded-r-lg text-[var(--ui-text-muted)] transition-colors hover:bg-white/[.04] disabled:cursor-not-allowed disabled:opacity-30"><Plus size={14} aria-hidden="true" /></button>
    </div>
  );
}

/** The card size used in the album pages (the full card, scaled). */
export const SLOT_SCALE = { mobile: 0.5, desktop: 0.62 };

/** A slot of an album page: the owned sticker (with its level) or the numbered silhouette. */
export function AlbumSlot({ card, number, owned, level, spare, scale, onClick, exclusive = false, stat, locked = false, favorite = false }: {
  card: Player;
  number: number;
  owned: boolean;
  level: number;
  spare: number;
  scale: number;
  onClick: () => void;
  /** An exclusive card (event, season, banner) gets a sparkle before its name. */
  exclusive?: boolean;
  /** A short number under the card while "Minhas cartas" is ordered by career ("12 gols"); "—" when it has none. */
  stat?: string;
  /** Marks the player put on the card (CardMarks.tsx): only shown here, they are changed in the card's sheet. */
  locked?: boolean;
  favorite?: boolean;
}) {
  const width = 200 * scale;
  const height = 324 * scale;
  // The album-level frame reaches past the card's box: leave room on every side so it is never clipped or touching the name.
  // The room is the one the ★5 frame needs, for every tile, so the names of a row stay on one line.
  const reach = albumFrameOverflow(5, card.id);
  const top = Math.round(Math.max(height * 0.12, reach.top * height));
  const below = Math.round(reach.bottom * height);
  // Where this card's own frame starts (none under ★2): the marks sit right above it, whatever the room reserved.
  const frameTop = top - Math.round(albumFrameOverflow(level, card.id).top * height);
  return (
    <div
      style={{ paddingTop: top, paddingInline: Math.round(Math.max(reach.left, reach.right) * width), contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.round(Math.max(width, 96))}px auto ${Math.round(top + height + below + 70 + (stat ? 24 : 0))}px` }}
      className="group relative flex min-w-0 flex-col items-center transition-transform duration-150 hover:-translate-y-0.5"
    >
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-col items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand-strong)]"
      aria-label={owned ? `${card.shortName}, carta ${number}${level > 0 ? `, nível ${level}` : ', conquistada'}${favorite ? ', favorita' : ''}${locked ? ', trancada' : ''}${stat ? `, ${stat === '—' ? 'sem partidas' : stat}` : ''}` : `Carta ${number}, ${card.shortName}, faltando`}
    >
      {owned ? (
        <div className="relative">
          <PlayerCard player={card} lite flat scale={scale} albumLevel={level as AlbumLevel} />
          {spare > 0 ? (
            <span className="absolute right-1 top-1 z-[5] rounded-full border border-black/40 bg-[#E9C46A] px-1.5 py-0.5 text-caption font-bold leading-none text-[#171208] shadow" aria-label={`${spare} ${spare === 1 ? 'cópia extra desta carta' : 'cópias extras desta carta'}`}>
              +{spare}
            </span>
          ) : null}
        </div>
      ) : (
        // Missing: the card itself, in grey and faded, so you know who to look for (its number below).
        <div className="relative" style={{ width, height }}>
          <div className="pointer-events-none" style={{ filter: 'grayscale(1) brightness(.8) contrast(.92)', opacity: .5 }}>
            <PlayerCard player={card} lite flat scale={scale} />
          </div>
        </div>
      )}
      <div className="mt-1.5 flex w-full min-w-0 flex-col items-center" style={{ maxWidth: Math.max(width, 96), marginTop: below + 6 }}>
        <span className={cn('w-full text-center text-label font-bold leading-tight [overflow-wrap:anywhere]', owned ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-faint)]')}>{exclusive ? <Sparkles size={10} aria-label="Exclusiva" className="mr-1 inline -translate-y-px text-[var(--ui-brand-strong)]" /> : null}{card.shortName}</span>
        {owned ? level > 0 ? <LevelStars level={level} size={10} className="mt-0.5" /> : <span className="mt-0.5 text-micro font-semibold uppercase tracking-caps text-[#55CBA0]">Conquistada</span> : <span className="mt-0.5 text-caption font-semibold uppercase tracking-[0.1em] text-[var(--ui-text-faint)]">Nº {number}</span>}
        {stat ? (
          <span className={cn('mt-1 max-w-full truncate rounded-md px-1.5 py-0.5 text-caption font-bold tabular-nums', stat === '—' ? 'text-[var(--ui-text-faint)]' : 'bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]')}>{stat}</span>
        ) : null}
      </div>
    </button>
    {owned && (favorite || locked) ? (
      // Outside the card, above its top-left corner, on the card's left line (-1px: the star's own margin). Nothing is drawn over the frame.
      <CardMarkBadges favorite={favorite} locked={locked} className="pointer-events-none absolute z-10 gap-1" style={{ top: Math.max(0, frameTop - 17), left: `calc(50% - ${width / 2}px - 1px)` }} />
    ) : null}
    </div>
  );
}

