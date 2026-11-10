import { CheckCircle2, Clock3, Trophy, XCircle } from 'lucide-react';
import { Button, GameModal, ModalActions } from '../../design-system';
import { MISSION_MAP, MISSION_RARITY_META, missionReward } from '@shared/game/missions';
import type { MissionResolution } from '@shared/game/missions';

interface MissionResolutionModalProps {
  resolution: MissionResolution;
  onClose: () => void;
  missionsProjectLevel?: number;
}

export default function MissionResolutionModal({ resolution, onClose, missionsProjectLevel = 1 }: MissionResolutionModalProps) {
  const completed = resolution.completed
    .map(missionId => MISSION_MAP[missionId])
    .filter(Boolean);
  const expired = resolution.expired
    .map(missionId => MISSION_MAP[missionId])
    .filter(Boolean);
  const completedTotal = completed.reduce((total, mission) => total + missionReward(mission.id, missionsProjectLevel), 0);
  const onlyCompleted = completed.length > 0 && expired.length === 0;
  const onlyExpired = completed.length === 0 && expired.length > 0;
  const title = onlyCompleted
    ? completed.length === 1 ? 'Missão concluída' : 'Missões concluídas'
    : onlyExpired
      ? expired.length === 1 ? 'Missão expirada' : 'Missões expiradas'
      : 'Resultado das missões';
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      dismissible={false}
      tone={onlyExpired ? 'neutral' : 'success'}
      title={title}
      icon={onlyExpired ? <Clock3 /> : <Trophy />}
      subtitle={onlyCompleted || onlyExpired ? undefined : `${count(completed.length, 'concluída', 'concluídas')} · ${count(expired.length, 'expirada', 'expiradas')}`}
      footer={<ModalActions><Button intent="primary" onClick={onClose}>Continuar</Button></ModalActions>}
    >
      <div className="space-y-3">
        {completed.map(mission => {
          const rarity = MISSION_RARITY_META[mission.rarity];
          return (
            <div key={`completed-${mission.id}`} className="rounded-xl border border-[#22C55E33] bg-[#22C55E0D] p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={19} className="mt-0.5 flex-shrink-0" style={{ color: '#4ADE80' }} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-base font-black text-white sm:text-lg" style={{ fontFamily: 'var(--font-display), sans-serif' }}>
                      {mission.title}
                    </strong>
                    <span className="text-base font-black tabular-nums" style={{ color: '#F0C674', fontFamily: 'var(--font-game), sans-serif' }}>
                      +{missionReward(mission.id, missionsProjectLevel)} créditos
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-pretty leading-relaxed" style={{ color: '#A5A5B6', fontFamily: 'var(--font-game), sans-serif' }}>
                    {mission.description}
                  </p>
                  <span className="mt-2 inline-flex rounded px-1.5 py-0.5 text-caption font-black tracking-caps" style={{ color: rarity.color, background: `${rarity.color}18`, fontFamily: 'var(--font-game), sans-serif' }}>
                    CONCLUÍDA · {rarity.label}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {expired.map(mission => (
          <div key={`expired-${mission.id}`} className="rounded-xl border border-[#64748B33] bg-[#64748B0D] p-4">
            <div className="flex items-start gap-3">
              <XCircle size={19} className="mt-0.5 flex-shrink-0" style={{ color: '#94A3B8' }} />
              <div className="min-w-0">
                <strong className="text-base font-black text-white sm:text-lg" style={{ fontFamily: 'var(--font-display), sans-serif' }}>
                  {mission.title}
                </strong>
                <p className="mt-1 text-sm text-pretty leading-relaxed" style={{ color: '#A5A5B6', fontFamily: 'var(--font-game), sans-serif' }}>
                  O prazo terminou e a missão foi encerrada sem recompensa.
                </p>
                <span className="mt-2 inline-flex rounded px-1.5 py-0.5 text-caption font-black tracking-caps" style={{ color: '#94A3B8', background: '#64748B18', fontFamily: 'var(--font-game), sans-serif' }}>
                  EXPIRADA
                </span>
              </div>
            </div>
          </div>
        ))}

        {completedTotal > 0 && (
          <div className="flex items-center justify-between rounded-lg border border-[#F0C67433] bg-[#F0C6740D] px-4 py-3">
            <span className="text-caption font-black tracking-wide-caps" style={{ color: '#A5A5B6', fontFamily: 'var(--font-game), sans-serif' }}>
              TOTAL DE RECOMPENSAS
            </span>
            <strong className="text-lg font-black" style={{ color: '#F0C674', fontFamily: 'var(--font-display), sans-serif' }}>
              +{completedTotal} créditos
            </strong>
          </div>
        )}
      </div>
    </GameModal>
  );
}
