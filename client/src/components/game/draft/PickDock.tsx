// The panel docked at the foot of a phone screen where you pick a card: what the card in hand is (name,
// where it plays, the six attributes, vision, composure and style traits) and the one action that confirms it.
// It keeps the detail and the button in reach of the thumb, so choosing never means scrolling past the cards.
import type { ReactNode } from 'react';
import { Armchair, Eye, Snowflake, X } from 'lucide-react';
import { getRarityColor, type Player } from '@shared/game/gameData';
import { activePlayerTraits, getTraitInfo, traitEffectLabel, traitLabel } from '@shared/game/traits';
import { canonicalClubName } from '@shared/game/crests';
import { Button } from '../../../design-system';
import PlaystyleIcon from '../PlaystyleIcon';
import PlayerAvatar from '../PlayerAvatar';
import { getPlayerCardDisplayStats } from '../PlayerCard';
import { cn } from '../../../lib/utils';

/** Where a pick would go: a slot of the starting XI (with its role) or the bench. */
export type DraftLanding = { kind: 'slot'; label: string } | { kind: 'bench' } | null;

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const ATTRIBUTES = [
  ['RIT', 'pace'], ['FIN', 'shooting'], ['PAS', 'passing'],
  ['DRI', 'dribbling'], ['DEF', 'defending'], ['FIS', 'physical'],
] as const;

/** A small round button that puts the card back without confirming it. Inside the dock's corner, so it never sits over the cards above. */
function ClearButton({ onClear, className }: { onClear: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label="Desmarcar carta"
      className={cn('grid size-7 shrink-0 place-items-center rounded-full bg-[var(--ui-surface-3)] text-[var(--ui-text-muted)] transition-colors hover:text-[var(--ui-text)]', className)}
    >
      <X size={14} strokeWidth={2.5} aria-hidden="true" />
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

interface PickDockProps {
  player: Player | null;
  landing: DraftLanding;
  onConfirm: () => void;
  /** Puts the card back (nothing selected). */
  onClear?: () => void;
  /** What to say while no card is picked. */
  hint: ReactNode;
}

export default function PickDock({ player, landing, onConfirm, onClear, hint }: PickDockProps) {
  const shell = 'relative rounded-t-3xl border border-b-0 border-[var(--ui-brand-line)] bg-[var(--ui-bg-raised)]/97 px-4 pt-2.5 shadow-[0_-18px_44px_rgba(0,0,0,.55)] backdrop-blur';
  const safeBottom = { paddingBottom: 'max(10px, env(safe-area-inset-bottom))' };

  if (!player) {
    return (
      <div className={shell} style={safeBottom}>
        <p className="py-2 text-center text-sm text-[var(--ui-text-muted)]" style={GAME}>{hint}</p>
      </div>
    );
  }

  const color = getRarityColor(player.rarity);
  const stats = getPlayerCardDisplayStats(player, player.competitionAlbumLevel ?? 0);
  const traits = activePlayerTraits(player.traits).filter(trait => getTraitInfo(trait));

  return (
    <div className={shell} style={safeBottom}>
      {onClear ? <ClearButton onClear={onClear} className="absolute right-3 top-2.5" /> : null}
      <div className={cn('flex items-start justify-between gap-3', onClear && 'pr-9')}>
        <div className="min-w-0">
          <h2 className="truncate font-display text-[26px] uppercase leading-none tracking-display text-[var(--ui-text)]">{player.shortName}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)]" style={GAME}>
            <span className="truncate">{canonicalClubName(player.club)}</span>
            <LandingChip landing={landing} />
          </p>
        </div>
        <span className="font-display text-[34px] leading-none tabular-nums" style={{ color }} aria-label={`Geral ${stats.overall}`}>{stats.overall}</span>
      </div>

      <div className="mt-2 grid grid-cols-6 gap-x-2" style={GAME}>
        {ATTRIBUTES.map(([label, key]) => {
          const value = stats[key];
          return (
            <div key={key} className="min-w-0">
              <div className="flex items-baseline justify-between text-[10px] font-bold text-[var(--ui-text-faint)]">
                <span>{label}</span>
              </div>
              <div className="text-base font-black leading-tight tabular-nums text-[var(--ui-text)]">{value}</div>
              <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-[var(--ui-line-subtle)]">
                <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[12px]" style={GAME}>
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--ui-surface-2)] px-2 py-1 text-[var(--ui-text-muted)]" title="Visão influencia a criação de jogadas e pode ativar a habilidade do Guardiola.">
          <Eye size={12} strokeWidth={2.5} aria-hidden="true" />Visão <b className="text-[var(--ui-text)]">{player.vision}</b>
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--ui-surface-2)] px-2 py-1 text-[var(--ui-text-muted)]" title="Compostura: frieza nos momentos decisivos, pênaltis e escolha do batedor.">
          <Snowflake size={12} strokeWidth={2.5} aria-hidden="true" />Compostura <b className="text-[var(--ui-text)]">{player.composure}</b>
        </span>
        {traits.map(trait => {
          const info = getTraitInfo(trait);
          const effect = traitEffectLabel(trait);
          const rolled = trait === player.rolledTrait;
          return (
            <span key={trait} className="inline-flex items-center gap-1 rounded-md border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-2 py-1 font-bold text-[var(--ui-brand-strong)]">
              <PlaystyleIcon trait={trait} fallback={info?.icon} size={12} color="var(--ui-brand-strong)" className="shrink-0" />
              {traitLabel(trait)}{rolled ? ' (sorteada)' : ''}{effect ? <span className="font-medium text-[var(--ui-text-soft)]"> · {effect}</span> : null}
            </span>
          );
        })}
      </div>

      <Button type="button" intent="primary" size="large" block className="mt-2.5" onClick={onConfirm}>CONFIRMAR ESCOLHA ✓</Button>
    </div>
  );
}

/** The slim version of the dock, for the other tabs: the card waiting to be confirmed and a compact button. */
export function PickBar({ player, landing, onConfirm, onClear }: { player: Player; landing: DraftLanding; onConfirm: () => void; onClear?: () => void }) {
  const stats = getPlayerCardDisplayStats(player, player.competitionAlbumLevel ?? 0);
  return (
    <div className="flex items-center gap-3 rounded-t-3xl border border-b-0 border-[var(--ui-brand-line)] bg-[var(--ui-bg-raised)]/97 px-4 pt-2.5 shadow-[0_-18px_44px_rgba(0,0,0,.55)] backdrop-blur" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
      <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={44} />
      <div className="min-w-0 flex-1" style={GAME}>
        <div className="truncate text-base font-black text-[var(--ui-text)]">{player.shortName}</div>
        <div className="mt-0.5 flex items-center gap-1.5"><LandingChip landing={landing} /><span className="font-display text-lg leading-none tabular-nums" style={{ color: getRarityColor(player.rarity) }}>{stats.overall}</span></div>
      </div>
      {onClear ? <ClearButton onClear={onClear} /> : null}
      <Button type="button" intent="primary" onClick={onConfirm}>CONFIRMAR ✓</Button>
    </div>
  );
}
