import { AlertTriangle } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import type { EmergencyReplacementTarget } from '@shared/game/discipline';
import { POS_PT } from '@shared/game/gameData';
import { Button, GameModal } from '../../design-system';
import PlayerCard from './PlayerCard';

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
      className="flex max-h-[95vh] flex-col"
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#F59E0B22', border: '1px solid #F59E0B55' }}>
            <AlertTriangle size={20} style={{ color: '#FBBF24' }} />
          </div>
          <h3 className="text-xl sm:text-2xl font-black tracking-widest leading-none" style={{ fontFamily: 'var(--font-display), sans-serif', color: '#FBBF24' }}>
            CONTRATAÇÃO EMERGENCIAL
          </h3>
        </div>
      }
      subtitle={
        <>
          <b style={{ color: '#FFF' }}>{selection.starterName}</b> está indisponível e não há reserva para <b style={{ color: '#FBBF24' }}>{positionLabel}</b>.
        </>
      }
      footer={
        <div className="flex w-full items-center justify-between">
          <span className="text-[13px] hidden sm:inline" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
            A partida continua bloqueada até ajustar o XI.
          </span>
          <Button intent="ghost" className="ml-auto" onClick={onClose}>
            VOLTAR
          </Button>
        </div>
      }
    >
      <div className="ui-panel ui-panel--inset flex-shrink-0 border-[#F59E0B]/35 bg-[#F59E0B]/[0.07] px-4 py-3">
        <div className="text-caption font-black tracking-wide-caps" style={{ color: '#FBBF24', fontFamily: 'var(--font-game), sans-serif' }}>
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
              className="transition-transform hover:scale-[1.06] active:scale-[0.97] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)]"
              title={`Contratar ${option.shortName} para ${positionLabel}`}
              aria-label={`Contratar ${option.shortName} para ${positionLabel}`}
            >
              <PlayerCard player={option} compact lite />
            </button>
          ))}
        </div>
      </div>
    </GameModal>
  );
}
