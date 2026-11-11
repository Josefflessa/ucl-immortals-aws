import { Clock3, Trophy } from 'lucide-react';
import { Button, GameModal, ModalActions } from '../../design-system';
import MissionStamps, { missionResultsCues, missionResultsDuration, type MissionResultItem } from '../motion/MissionStamps';
import { useTimeline } from '../motion/useTimeline';
import { MISSION_MAP, missionReward } from '@shared/game/missions';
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
  const onlyCompleted = completed.length > 0 && expired.length === 0;
  const onlyExpired = completed.length === 0 && expired.length > 0;
  const title = onlyCompleted
    ? completed.length === 1 ? 'Missão concluída' : 'Missões concluídas'
    : onlyExpired
      ? expired.length === 1 ? 'Missão expirada' : 'Missões expiradas'
      : 'Resultado das missões';
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  // Every mission is settled in turn: a completed one ticks its check and shows its reward, an expired one is struck through.
  // Tap to skip, Continuar closes at any time, and with prefers-reduced-motion it starts at the end.
  const items: MissionResultItem[] = [
    ...completed.map(mission => ({ id: mission.id, title: mission.title, description: mission.description, kind: 'done' as const, reward: missionReward(mission.id, missionsProjectLevel) })),
    ...expired.map(mission => ({ id: mission.id, title: mission.title, description: mission.description, kind: 'expired' as const })),
  ];
  const { t, skip } = useTimeline({ duration: missionResultsDuration(items.length), cues: missionResultsCues(items), frozen: null, runKey: 0 });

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
      <div role="presentation" onClick={skip}>
        <MissionStamps t={t} items={items} />
      </div>
    </GameModal>
  );
}
