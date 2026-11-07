// The identity sheet of a card: key numbers, the eight attributes, club, positions and where it
// comes from. Shared by the album's radial sheet and the catalogue.
import type { ReactNode } from 'react';
import { effectiveSecondaries, EVENT_UNIQUE_CARDS, getRarityColor, POS_PT, type Player } from '@shared/game/gameData';
import { canonicalClubName } from '@shared/game/crests';
import { getPlayerCatalogPath } from '../../lib/playerCatalog';

const EVENT_UNIQUE_CARD_IDS = new Set(EVENT_UNIQUE_CARDS.map(card => card.id));

export const ATTRIBUTE_LABELS: Array<[keyof Pick<Player, 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'vision' | 'composure'>, string]> = [
  ['pace', 'Ritmo'],
  ['shooting', 'Finalização'],
  ['passing', 'Passe'],
  ['dribbling', 'Drible'],
  ['defending', 'Defesa'],
  ['physical', 'Físico'],
  ['vision', 'Visão'],
  ['composure', 'Compostura'],
];

const positionLabel = (position: string) => POS_PT[position] ?? position;

// Event and store cards may have a club that is not in the free catalogue.
function catalogPath(player: Player) {
  try { return getPlayerCatalogPath(player); } catch { return null; }
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3">
      <div className="text-label font-bold uppercase tracking-kicker text-[var(--ui-text-faint)]">{label}</div>
      <div className="mt-1 text-sm text-[var(--ui-text)]">{children}</div>
    </div>
  );
}

/** `bonus` is the album level: each star adds +1 to every attribute in competitions. */
export default function CardFicha({ player, bonus = 0, origin, page }: { player: Player; bonus?: number; origin?: string | null; page?: string }) {
  const color = getRarityColor(player.rarity);
  const path = catalogPath(player);
  const club = path?.club.name ?? canonicalClubName(player.club);
  const secondary = effectiveSecondaries(player).filter(position => position !== player.position);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2">
        <div className="ui-panel ui-panel--inset p-3">
          <div className="text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Geral</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="font-display text-3xl leading-none tabular-nums" style={{ color }}>{player.overall + bonus}</span>
            {bonus > 0 ? <span className="text-xs font-bold tabular-nums text-[var(--ui-brand-strong)]">+{bonus}</span> : null}
          </div>
        </div>
        <div className="ui-panel ui-panel--inset p-3">
          <div className="text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Posição</div>
          <div className="mt-1 font-display text-3xl leading-none text-[var(--ui-text)]">{positionLabel(player.position)}</div>
        </div>
        <div className="ui-panel ui-panel--inset min-w-0 p-3">
          <div className="text-label font-bold uppercase tracking-wide-caps text-[var(--ui-text-faint)]">País</div>
          <div className="mt-1 truncate text-sm font-bold text-[var(--ui-text)]">{player.nation}</div>
        </div>
      </div>

      <section aria-label="Atributos">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[var(--ui-text-faint)]">Atributos</h3>
        <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
          {ATTRIBUTE_LABELS.map(([key, label]) => {
            const value = player[key];
            return (
              <div key={key}>
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[var(--ui-text-muted)]">{label}</span>
                  <span className="font-bold tabular-nums text-[var(--ui-text)]">
                    {value + bonus}
                    {bonus > 0 ? <span className="ml-1 text-[var(--ui-brand-strong)]">+{bonus}</span> : null}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ui-line-subtle)]">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value + bonus))}%`, backgroundColor: color }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Tile label="Clube e liga"><strong>{club}</strong>{path ? ` · ${path.league.name}` : ''}</Tile>
        <Tile label="Posições">
          Principal: <strong>{positionLabel(player.position)}</strong>
          {secondary.length > 0 ? ` · Também: ${secondary.map(positionLabel).join(', ')}` : ''}
        </Tile>
        <Tile label="Disponibilidade">
          {EVENT_UNIQUE_CARD_IDS.has(player.id) ? 'Carta Única exclusiva de evento' : player.rarity === 'unique' ? 'Carta Única' : 'Carta regular do catálogo'}
          {origin ? <span className="mt-1 block text-xs text-[var(--ui-text-muted)]">{origin}</span> : null}
        </Tile>
        {page ? <Tile label="Página do álbum">{page}</Tile> : null}
      </div>
    </div>
  );
}
