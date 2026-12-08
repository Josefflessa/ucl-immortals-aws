// A card full screen over its textured background, as the Album shows it enlarged, for any
// screen that only has a player: the profile Dream Team and the player sheet.
import type { Player } from '@shared/game/gameData';
import PlayerCard from '../game/PlayerCard';
import { CardRadialModal } from './StickerRadialView';

export default function CardZoomModal({ player, onClose }: { player: Player; onClose: () => void }) {
  return (
    <CardRadialModal open onClose={onClose} card={player} title={`Carta de ${player.shortName}`} closeLabel="Fechar carta">
      <div className="grid h-full place-items-center" onClick={onClose}>
        <PlayerCard player={player} flat scale={1.5} />
      </div>
    </CardRadialModal>
  );
}
