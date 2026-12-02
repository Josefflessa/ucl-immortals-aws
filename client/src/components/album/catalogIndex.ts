import { canonicalClubName } from '@shared/game/crests';
import { getPlayerCatalogPath, PLAYER_CATALOG } from '../../lib/playerCatalog';

export function normalizeCatalogText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function buildCatalogIndex() {
  const clubs = new Map<string, string>();
  return PLAYER_CATALOG.players.map(player => {
    const path = getPlayerCatalogPath(player);
    let clubName = clubs.get(player.club);
    if (clubName === undefined) {
      clubName = canonicalClubName(player.club);
      clubs.set(player.club, clubName);
    }
    return { player, path, clubName, searchText: normalizeCatalogText([player.shortName, player.fullName, path.club.name, path.league.name, path.country.name, player.nation].join(' ')) };
  });
}

let cachedIndex: ReturnType<typeof buildCatalogIndex> | undefined;
let cachedByName: ReturnType<typeof buildCatalogIndex> | undefined;

/** The catalogue is static for the lifetime of the app, even when the page unmounts. */
export function getCatalogIndex() {
  return cachedIndex ??= buildCatalogIndex();
}

export function getCatalogIndexByName() {
  if (!cachedByName) {
    const collator = new Intl.Collator('pt-BR');
    cachedByName = [...getCatalogIndex()].sort((a, b) =>
      collator.compare(a.player.shortName, b.player.shortName)
      || collator.compare(a.clubName, b.clubName)
      || b.player.overall - a.player.overall,
    );
  }
  return cachedByName;
}
