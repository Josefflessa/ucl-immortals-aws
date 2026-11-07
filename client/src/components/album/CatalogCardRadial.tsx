// A card of the free catalogue on a phone: the same ring as the album's sticker sheet, adapted to
// what the catalogue is for. It lists every card, so the ring compares versions of a player and
// says where the card stands in the player's album (read only). The card itself is always the base
// one: no album frame and no level bonus, as in the catalogue grid.
import type { ReactNode } from 'react';
import { BookOpen, Check, Layers, Trophy, UserRound } from 'lucide-react';
import { albumLevelForCard } from '@shared/game/album';
import { getRarityColor, type Rarity } from '@shared/game/gameData';
import { canonicalClubName } from '@shared/game/crests';
import type { RadialSector } from '../../design-system';
import { getPlayerCatalogPath, type CatalogPlayer } from '../../lib/playerCatalog';
import type { StickerState } from '../../contexts/AlbumContext';
import { cn } from '../../lib/utils';
import PlayerCard from '../game/PlayerCard';
import CardCareerStatsPanel from './CardCareerStatsPanel';
import CardFicha from './CardFicha';
import CardOrigin, { cameFrom, howToGet } from './CardOrigin';
import LevelRail from './LevelRail';
import { isExclusiveCard, RARITY_LABEL } from './albumData';
import StickerRadialView, { type StickerPanel } from './StickerRadialView';

/** Where the card stands for this account: not signed in, in the album, or missing. */
export type CatalogOwnership =
  | { status: 'guest' }
  | { status: 'owned'; entry?: StickerState }
  | { status: 'missing' };

interface Props {
  player: CatalogPlayer;
  /** Every card of the same player (this one included), as the catalogue lists them. */
  versions: CatalogPlayer[];
  ownership: CatalogOwnership;
  /** Ids of the cards the account has, to mark them in the versions list. */
  ownedIds: ReadonlySet<string> | null;
  onPickVersion: (player: CatalogPlayer) => void;
  /** Replaces the career panel (the preview page has no account to read it from). */
  career?: ReactNode;
}

function leagueName(player: CatalogPlayer): string | null {
  try { return getPlayerCatalogPath(player).league.name; } catch { return null; }
}

export default function CatalogCardRadial({ player, versions, ownership, ownedIds, onPickVersion, career }: Props) {
  const entry = ownership.status === 'owned' ? ownership.entry : undefined;
  const level = entry ? albumLevelForCard(player.id, entry.copies, entry.eventMatches ?? 0) : 0;
  const club = canonicalClubName(player.club);
  const league = leagueName(player);
  const accent = getRarityColor(player.rarity);
  const owned = ownership.status === 'owned';

  const sectors: RadialSector[] = [
    { id: 'ficha', label: 'Ficha', icon: UserRound },
    ...(versions.length > 1 ? [{ id: 'versoes', label: 'Versões', icon: Layers, badge: versions.length }] : []),
    ...(ownership.status !== 'guest' ? [{ id: 'album', label: 'No álbum', icon: BookOpen }] : []),
    { id: 'carreira', label: 'Carreira', icon: Trophy },
  ];

  const sortedVersions = [...versions].sort((a, b) => b.overall - a.overall);
  const albumPanel = ownership.status === 'owned' ? (
    entry ? (
      <div className="space-y-3.5">
        <section className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
          <LevelRail cardId={player.id} copies={entry.copies} eventMatches={entry.eventMatches ?? 0} />
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#E9C46A]/20 bg-[#E9C46A]/[.06] px-3.5 py-2.5">
            <span className="font-display text-3xl leading-none tabular-nums text-[#E9C46A]">+{level}</span>
            <p className="text-caption leading-snug text-[var(--ui-text-muted)]">
              em todos os atributos nas competições. Geral <strong className="tabular-nums text-[var(--ui-text)]">{player.overall}</strong> → <strong className="tabular-nums text-[#E9C46A]">{player.overall + level}</strong>
            </p>
          </div>
        </section>
        <p className="px-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">
          {entry.copies} {entry.copies === 1 ? 'cópia aplicada' : 'cópias aplicadas'}{entry.spare > 0 ? ` e ${entry.spare} ${entry.spare === 1 ? 'repetida' : 'repetidas'}` : ''}. Para aplicar ou vender cópias, abra a carta em Minhas cartas.
        </p>
      </div>
    ) : (
      <section className="rounded-xl border border-[#55CBA0]/25 bg-[#55CBA0]/[.04] p-4">
        <div className="text-sm font-bold text-[#55CBA0]">Carta exclusiva conquistada</div>
        <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">{cameFrom(player.id) ?? 'Está na sua coleção.'}</p>
      </section>
    )
  ) : <CardOrigin card={player} fromPage={!isExclusiveCard(player.id)} />;

  const panels: Record<string, StickerPanel> = {
    ficha: { title: 'Ficha', content: <CardFicha player={player} origin={owned ? cameFrom(player.id) : null} /> },
    versoes: {
      title: 'Versões',
      content: (
        <ul className="grid grid-cols-3 gap-x-2 gap-y-5 pt-3" aria-label={`Versões de ${player.shortName}`}>
          {sortedVersions.map(version => {
            const current = version.id === player.id;
            const have = ownedIds?.has(version.id) ?? false;
            const club = canonicalClubName(version.club);
            const detail = RARITY_LABEL[version.rarity as Rarity] ?? version.rarity;
            return (
              <li key={version.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onPickVersion(version)}
                  aria-current={current || undefined}
                  aria-label={`${club}, ${detail}, geral ${version.overall}${have ? ', no seu álbum' : ''}`}
                  className="group flex w-full flex-col items-center gap-1.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
                >
                  <span
                    className={cn(
                      'relative block rounded-xl border-2 p-1 transition-colors',
                      current ? 'border-[var(--ui-brand-strong)] bg-[var(--ui-brand-soft)] shadow-[var(--ui-shadow-brand)]' : 'border-transparent group-active:bg-[var(--ui-surface-3)]',
                    )}
                    style={{ width: 108, height: 170 }}
                  >
                    <PlayerCard player={version} lite flat scale={0.5} />
                    {have ? (
                      <span aria-hidden="true" className="absolute -right-1 -top-1 z-10 grid size-5 place-items-center rounded-full border-2 border-[var(--ui-bg-raised)] bg-[var(--ui-success)] text-[#04210f]">
                        <Check size={11} strokeWidth={3.5} />
                      </span>
                    ) : null}
                  </span>
                  <span className="block w-full min-w-0 text-center">
                    <span className={cn('line-clamp-2 text-xs font-bold leading-tight', current ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]')}>{club}</span>
                    <span className="block truncate text-caption text-[var(--ui-text-muted)]">{detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ),
    },
    album: { title: 'No álbum', content: albumPanel },
    carreira: { title: 'Carreira', content: career ?? <CardCareerStatsPanel cardId={player.id} /> },
  };

  const summary = ownership.status === 'owned' ? (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#55CBA0]/25 bg-[#55CBA0]/[.04] px-3.5 py-3">
      <div className="min-w-0">
        <div className="text-sm font-bold text-[#55CBA0]">No seu álbum</div>
        <p className="mt-0.5 truncate text-caption text-[var(--ui-text-muted)]">{club}{league ? ` · ${league}` : ''}</p>
      </div>
    </div>
  ) : ownership.status === 'missing' ? (
    <div className="rounded-xl border border-dashed border-[var(--ui-line)] bg-[var(--ui-surface-1)]/90 px-3.5 py-3">
      <div className="text-sm font-bold text-[var(--ui-text)]">Fora do seu álbum</div>
      <p className="mt-0.5 text-caption leading-snug text-[var(--ui-text-muted)]">{howToGet(player, !isExclusiveCard(player.id))}</p>
    </div>
  ) : (
    <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]/90 px-3.5 py-3">
      <div className="text-sm font-bold text-[var(--ui-text)]">{club}</div>
      <p className="mt-0.5 text-caption text-[var(--ui-text-muted)]">{league ?? player.nation} · Geral {player.overall}</p>
    </div>
  );

  return (
    <StickerRadialView
      card={player}
      level={0}
      dim={false}
      accent={accent}
      eyebrow={`${club}${league ? ` · ${league}` : ''} · ${RARITY_LABEL[player.rarity as Rarity] ?? player.rarity}`}
      sectors={sectors}
      panels={panels}
      summary={summary}
    />
  );
}
