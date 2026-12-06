// The one shell of the player sheet ("Ficha do jogador"): header, textured body, Fechar and the
// enlarged card. The Clube tab fills it with the managed sheet, the match report with the read-only one.
import { useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import { getEvolutionLevel } from '@shared/game/gameEngine';
import { Button, GameModal, IconButton, ModalActions, type ModalSize } from '../../design-system';
import { cardTexture, UNIQUE_STYLE } from './PlayerCard';

export default function PlayerSheetModal({ player, where, zoom, size = 'wide', stacked = false, onClose, children }: {
  player: Player;
  /** Where the player is in the team: "titular · Zagueiro" or "reserva". */
  where: string;
  /** The enlarged card, drawn by the caller (it knows the effective stats and the album level). */
  zoom: ReactNode;
  size?: ModalSize;
  /** The sheet opens over another modal (the match report). */
  stacked?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const texture = UNIQUE_STYLE[player.id]?.texture ?? cardTexture(player.rarity, getEvolutionLevel(player), player.specialization);
  return (
    <>
      <GameModal
        open
        stacked={stacked}
        onOpenChange={open => { if (!open) onClose(); }}
        size={size}
        title="Ficha do jogador"
        subtitle={<><b>{player.shortName}</b> · {where}</>}
        headerExtra={<IconButton label="Ver carta ampliada" onClick={() => setZoomOpen(true)}><Search size={18} strokeWidth={2.4} aria-hidden="true" /></IconButton>}
        footer={<ModalActions><Button intent="secondary" onClick={onClose}>Fechar</Button></ModalActions>}
        bodyClassName="relative"
        bodyStyle={{
          backgroundColor: '#090910',
          backgroundImage: `linear-gradient(180deg,rgba(9,9,16,.48),rgba(9,9,16,.66)),url(${texture})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          backgroundRepeat: 'no-repeat',
          backgroundAttachment: 'scroll',
        }}
      >
        {children}
      </GameModal>
      <GameModal open={zoomOpen} stacked size="sm" onOpenChange={setZoomOpen} title={`Carta de ${player.shortName}`} bodyClassName="flex items-center justify-center xl:overflow-hidden">
        {/* PC: a carta ampliada diminui para caber sem rolagem (a escala não encolhe a caixa, por isso a margem negativa). */}
        <div className="xl:-my-12 xl:origin-center xl:scale-[0.8]">{zoom}</div>
      </GameModal>
    </>
  );
}
