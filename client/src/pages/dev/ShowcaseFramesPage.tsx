// Dev-only (#mural-molduras): the profile's mural with an album card at every level (★1 to ★5) and the
// themed frames (Kane, Halloween), to check that each tile leaves room for the frame around the card.
import { ShowcaseSection } from '../../components/account/Achievements';
import { CATALOG } from '../../components/album/albumData';
import { DevOwnedItemsContext } from '../../contexts/AlbumContext';
import { BANNER_3_UNIQUE_CARDS } from '@shared/game/players/halloweenBannerCards';

const OWNED_ITEMS = new Set(['kane-card-frame-set', 'olimpo-card-frame-set']);
const regular = Array.from(CATALOG.stickers.keys())[0];

const items = [
  ...([1, 2, 3, 4, 5] as const).map(albumLevel => ({ type: 'card' as const, cardId: regular, albumLevel })),
  { type: 'card' as const, cardId: 'kane_ballon_dor_2026_unico', albumLevel: 5 as const },
  { type: 'card' as const, cardId: BANNER_3_UNIQUE_CARDS[0].id, albumLevel: 5 as const },
];

const payload = {
  achievements: [],
  showcase: { items, automatic: false },
  rarity: { players: 0, percentByAchievement: {} },
} as unknown as Parameters<typeof ShowcaseSection>[0]['payload'];

export default function ShowcaseFramesPage() {
  return (
    <DevOwnedItemsContext.Provider value={OWNED_ITEMS}>
      <div className="mx-auto max-w-3xl p-4">
        <ShowcaseSection payload={payload} records={[]} emptyText="" />
      </div>
    </DevOwnedItemsContext.Provider>
  );
}
