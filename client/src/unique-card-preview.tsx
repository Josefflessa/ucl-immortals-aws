import { createRoot } from 'react-dom/client';
import { BANNER_3_CARDS } from '@shared/game/gameData';
import PlayerCard from './components/game/PlayerCard';
import { WithoutAlbumLevels } from './contexts/AlbumContext';
import './index.css';

const card = BANNER_3_CARDS[0];

function UniqueCardPreview() {
  return (
    <main className="min-h-screen bg-[#100d14] px-8 py-6 text-white">
      <h1 className="mb-8 text-center font-display text-xl font-bold uppercase tracking-[.22em] text-[#f0c080]">
        Suárez · Única de Halloween · prévia do jogo
      </h1>
      <div className="flex flex-nowrap items-start justify-center gap-8">
        {[1, 2, 3, 4, 5].map(level => (
          <figure key={level} className="flex flex-col items-center gap-12">
            <PlayerCard player={card} albumLevel={level as 1 | 2 | 3 | 4 | 5} lite />
            <figcaption className="text-sm font-semibold text-[#f0c080]">Nível {level}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <WithoutAlbumLevels><UniqueCardPreview /></WithoutAlbumLevels>,
);
