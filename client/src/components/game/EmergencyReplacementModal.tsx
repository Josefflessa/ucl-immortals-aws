import { AlertTriangle } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import type { EmergencyReplacementTarget } from '@shared/game/discipline';
import { POS_PT } from '@shared/game/gameData';
import { Button, GameModal, ModalActions } from '../../design-system';
import PlayerCard from './PlayerCard';
import SecondaryBadges from './SecondaryBadges';

export default function EmergencyReplacementModal({
  selection,
  onClose,
  onChoose,
}: {
  selection: EmergencyReplacementTarget | null;
  onClose: () => void;
  onChoose: (player: Player) => void;
}) {
  if (!selection || selection.options.length === 0) return null;

  const positionLabel = POS_PT[selection.position] ?? selection.position;

  return (
    <GameModal
      open
      onOpenChange={open => { if (!open) onClose(); }}
      size="wide"
      tone="warning"
      title="Contratação emergencial"
      icon={<AlertTriangle />}
      subtitle={<><b>{selection.starterName}</b> indisponível · sem reserva para <b>{positionLabel}</b></>}
      footer={<ModalActions><Button intent="ghost" onClick={onClose}>Cancelar</Button></ModalActions>}
    >
      <div className="ui-panel ui-panel--inset flex-shrink-0 border-(--ui-warning-line) bg-(--ui-warning-soft) px-4 py-3">
        <div className="text-caption font-black tracking-wide-caps" style={{ color: 'var(--ui-warning)', fontFamily: 'var(--font-game), sans-serif' }}>
          ESCOLHA GRATUITA · PRATA OU BRONZE
        </div>
        <div className="text-[13px] mt-1" style={{ color: '#A9A9B8', fontFamily: 'var(--font-game), sans-serif' }}>
          O escolhido entra como titular e o indisponível vai para o banco.
        </div>
      </div>

      <div className="py-5 flex-1 min-h-0 flex items-center justify-center">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 justify-items-center">
          {selection.options.map(option => (
            <button
              key={option.id}
              onClick={() => onChoose(option)}
              className="px-3 sm:px-4 transition-transform hover:scale-[1.06] active:scale-[0.97] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)]"
              title={`Contratar ${option.shortName} para ${positionLabel}`}
              aria-label={`Contratar ${option.shortName} para ${positionLabel}`}
            >
              {/* Same card as the draft, so the secondary-position chips fit; px leaves room for the half outside the edge. */}
              <div className="relative flex w-fit">
                <PlayerCard player={option} lite scale={0.7} />
                <SecondaryBadges player={option} scale={0.7} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </GameModal>
  );
}
