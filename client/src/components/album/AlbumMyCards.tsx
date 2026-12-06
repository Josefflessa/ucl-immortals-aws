// The album's "Minhas cartas" tab: every card the account has, and its spare copies to apply or sell.
import { memo } from 'react';
import { useAlbum } from '../../contexts/AlbumContext';
import { useAccount } from '../../contexts/AccountContext';
import { CATALOG } from './albumData';
import { OwnedCardsView } from './AlbumBook';
import AlbumSpareCards from './AlbumSpareCards';
import { AlbumViewSwitch } from './AlbumControls';

export type MyCardsView = 'all' | 'spares';

function AlbumMyCards({ view, onViewChange }: { view: MyCardsView; onViewChange: (view: MyCardsView) => void }) {
  const { album } = useAlbum();
  const { eventCards } = useAccount();
  const ownedCount = new Set([...Array.from(album?.stickers.keys() ?? []), ...eventCards].filter(id => CATALOG.stickers.has(id))).size;
  let spareCards = 0;
  album?.stickers.forEach(sticker => { if (sticker.spare > 0) spareCards++; });
  const options: [MyCardsView, string, number][] = [['all', 'Todas', ownedCount], ['spares', 'Repetidas', spareCards]];

  const switcher = <AlbumViewSwitch label="Quais cartas mostrar" value={view} onChange={onViewChange} className="mb-3" options={options.map(([value, label, count]) => ({ value, label, count }))} />;
  return (
    <div>
      {view === 'all' ? <OwnedCardsView lead={switcher} /> : <AlbumSpareCards lead={switcher} />}
    </div>
  );
}

export default memo(AlbumMyCards);
