import { useMemo, useState } from 'react';
import { Clock3, LockKeyhole, RefreshCw, ScrollText, Trash2, Trophy } from 'lucide-react';
import { useGame } from '../../contexts/GameContext';
import { projectLevel } from '@shared/game/clubProjects';
import {
  MAX_ACTIVE_MISSIONS,
  MISSION_MAP,
  MISSION_RARITY_META,
  canRerollMissionBoard,
  completedMissionCount,
  missionDeadline,
  missionReward,
  missionRemovalCost,
} from '@shared/game/missions';
import { Button, ConfirmDialog, Progress } from '../../design-system';
import CoinIcon from './CoinIcon';
import { useIsPhone } from '../../hooks/useIsPhone';

function deadlineLabel(matches: number): string {
  return `${matches} ${matches === 1 ? 'partida restante' : 'partidas restantes'}`;
}

function MissionCard({
  missionId,
  active,
  resolved = false,
  canAccept,
  canRemove = true,
  missionsProjectLevel = 1,
  compact = false,
  onAccept,
  onRemove,
}: {
  missionId: string;
  active?: { progress: number; matchesRemaining: number };
  resolved?: boolean;
  canAccept: boolean;
  canRemove?: boolean;
  missionsProjectLevel?: number;
  /** Phone: a denser card with the action on the same row as the deadline and the reward. */
  compact?: boolean;
  onAccept: () => void;
  onRemove: () => void;
}) {
  const definition = MISSION_MAP[missionId];
  if (!definition) return null;
  const rarity = MISSION_RARITY_META[definition.rarity];
  // Summing missions (e.g. goal difference) can dip below zero after a defeat.
  const progress = active ? Math.max(0, Math.min(definition.target, active.progress)) : 0;
  const reward = missionReward(missionId, missionsProjectLevel);
  const removalCost = missionRemovalCost(missionId, missionsProjectLevel);
  const deadline = missionDeadline(missionId, missionsProjectLevel);

  if (compact) {
    const game = { fontFamily: 'var(--font-game), sans-serif' };
    return (
      <article
        className="flex flex-col gap-2.5 rounded-xl p-3"
        style={{ background: active ? '#151528' : '#10101C', border: `1px solid ${active ? rarity.color + 'AA' : '#24243A'}`, boxShadow: active ? `0 0 18px ${rarity.color}12` : undefined }}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-[17px] font-black leading-tight text-white" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{definition.title}</h3>
          <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-black" style={{ color: rarity.color, background: `${rarity.color}18`, ...game }}>{rarity.label}</span>
        </div>
        <p className="text-[13px] leading-snug text-[#A5A5B6]" style={game}>{definition.description}</p>
        {active && (
          <div className="flex items-center gap-2" style={game}>
            <div className="min-w-0 flex-1"><Progress value={progress} max={definition.target} tone="success" /></div>
            <span className="shrink-0 text-[13px] font-black tabular-nums text-[#BDBDCC]">{progress}/{definition.target}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-3" style={game}>
          <div className="min-w-0 text-[12px] leading-tight text-[#8E8EA0]">
            <span className="inline-flex items-center gap-1"><Clock3 size={13} aria-hidden="true" />{active ? deadlineLabel(active.matchesRemaining) : `Prazo: ${deadline} ${deadline === 1 ? 'partida' : 'partidas'}`}</span>
            <div className="mt-1 text-[15px] font-black text-[#F0C674]"><CoinIcon />+{reward}</div>
          </div>
          {active ? (
            <Button intent="secondary" size="default" className="min-h-11 shrink-0" disabled={!canRemove} title={!canRemove ? 'Você não tem créditos suficientes para remover esta missão.' : undefined} onClick={onRemove}>
              <Trash2 size={14} aria-hidden="true" />{removalCost === 0 ? 'Remover' : <>Remover · <CoinIcon />{removalCost}</>}
            </Button>
          ) : resolved ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-black text-[#66667A]"><LockKeyhole size={13} aria-hidden="true" />Resolvida</span>
          ) : (
            <Button intent="primary" size="default" className="min-h-11 shrink-0 px-5" disabled={!canAccept} onClick={onAccept}>
              {canAccept ? 'Aceitar' : `${MAX_ACTIVE_MISSIONS} ativas`}
            </Button>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      className="rounded-xl p-4 flex flex-col gap-3"
      style={{
        background: active ? '#151528' : '#10101C',
        border: `1px solid ${active ? rarity.color + 'AA' : '#24243A'}`,
        boxShadow: active ? `0 0 22px ${rarity.color}12` : undefined,
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg"
          style={{ background: `${rarity.color}18`, color: rarity.color }}
        >
          {active ? <Trophy size={17} /> : <ScrollText size={17} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-black tracking-wide text-balance text-white sm:text-xl" style={{ fontFamily: 'var(--font-display), sans-serif' }}>
              {definition.title}
            </h3>
            <span className="rounded px-1.5 py-0.5 text-caption font-black tracking-caps" style={{ color: rarity.color, background: `${rarity.color}18`, fontFamily: 'var(--font-game), sans-serif' }}>
              {rarity.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-pretty leading-relaxed" style={{ color: '#A5A5B6', fontFamily: 'var(--font-game), sans-serif' }}>
            {definition.description}
          </p>
        </div>
      </div>

      {active ? (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm font-bold tabular-nums" style={{ color: '#BDBDCC', fontFamily: 'var(--font-game), sans-serif' }}>
              <span>PROGRESSO</span>
              <span>{progress}/{definition.target}</span>
            </div>
            <Progress value={progress} max={definition.target} tone="success" />
          </div>
          <div className="mt-auto space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: '#8E8EA0', fontFamily: 'var(--font-game), sans-serif' }}>
              <span className="inline-flex items-center gap-1"><Clock3 size={14} /> {deadlineLabel(active.matchesRemaining)}</span>
              <span className="font-black" style={{ color: '#F0C674' }}><CoinIcon />+{reward}</span>
            </div>
            <Button
              intent="danger"
              size="default"
              className="w-full"
              disabled={!canRemove}
              title={!canRemove ? 'Você não tem créditos suficientes para remover esta missão.' : undefined}
              onClick={onRemove}
            >
              <Trash2 size={14} /> {removalCost === 0 ? 'Remover grátis' : <>Remover por <CoinIcon />{removalCost}</>}
            </Button>
          </div>
        </>
      ) : (
        <div className="mt-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: '#8E8EA0', fontFamily: 'var(--font-game), sans-serif' }}>
            <span className="inline-flex items-center gap-1"><Clock3 size={14} /> Prazo: {deadline} {deadline === 1 ? 'partida' : 'partidas'}</span>
            <span className="font-black" style={{ color: '#F0C674' }}><CoinIcon />+{reward}</span>
          </div>
          {resolved ? (
            <div className="flex items-center justify-center gap-1.5 rounded-md py-2 text-caption font-black tracking-caps" style={{ color: '#66667A', background: '#0B0B14', fontFamily: 'var(--font-game), sans-serif' }}>
              <LockKeyhole size={12} /> JÁ RESOLVIDA NESTE MURAL
            </div>
          ) : (
            <Button intent="primary" size="default" className="w-full" disabled={!canAccept} onClick={onAccept}>
              {canAccept ? 'ACEITAR MISSÃO' : `${MAX_ACTIVE_MISSIONS} MISSÕES ATIVAS`}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export default function MissionsTab() {
  const { state, dispatch, acceptMissionOnline, rerollMissionsOnline, removeMissionOnline } = useGame();
  const isPhone = useIsPhone();
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);
  const online = state.mode === 'online';
  const activeById = useMemo(() => new Map(state.missions.active.map(active => [active.missionId, active])), [state.missions.active]);
  const board = state.missions.boardIds
    .map(id => MISSION_MAP[id])
    .filter(definition => definition && !activeById.has(definition.id));
  const activeCount = state.missions.active.length;
  const completedCount = completedMissionCount(state.missions);
  const availableCredits = Math.max(0, state.points);
  const missionsProjectLevel = projectLevel(state.playerTeam?.clubProjects, 'missions');
  const rerollAvailable = canRerollMissionBoard(state.missions, missionsProjectLevel);

  const accept = (missionId: string) => {
    if (online) acceptMissionOnline(missionId);
    else dispatch({ type: 'ACCEPT_MISSION', missionId });
  };
  const remove = (missionId: string) => {
    if (online) removeMissionOnline(missionId);
    else dispatch({ type: 'REMOVE_MISSION', missionId });
    setRemoveTarget(null);
  };
  const reroll = () => {
    if (!rerollAvailable) return;
    if (online) rerollMissionsOnline();
    else dispatch({ type: 'REROLL_MISSIONS' });
  };

  return (
    <div className="space-y-5">
      {isPhone ? (
        <div className="rounded-2xl px-4 py-3" style={{ background: 'linear-gradient(135deg, #17172B, #10101A)', border: '1px solid #2A2A46', fontFamily: 'var(--font-game), sans-serif' }}>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="flex min-w-0 items-center gap-2 text-xl font-black leading-none tracking-wide text-balance text-white" style={{ fontFamily: 'var(--font-display), sans-serif' }}><ScrollText size={18} aria-hidden="true" className="shrink-0" style={{ color: '#F0C674' }} />MURAL DE MISSÕES</h2>
              {missionsProjectLevel >= 2 && (
                <Button intent={rerollAvailable ? 'primary' : 'secondary'} size="small" className="mt-2 min-h-11" disabled={!rerollAvailable} aria-label={rerollAvailable ? 'Atualizar o mural' : 'Mural já atualizado nesta rodada'} title={rerollAvailable ? 'Faz um novo sorteio, sem repetir as ofertas que estão no mural. 1 uso por rodada.' : 'A atualização gratuita desta rodada já foi usada.'} onClick={reroll}>
                  <RefreshCw size={15} aria-hidden="true" />{rerollAvailable ? 'Atualizar' : 'Atualizado'}
                </Button>
              )}
            </div>
            {/* The two numbers you come here for, side by side and big. */}
            <div className="flex shrink-0 items-stretch gap-2">
              <div className="min-w-[68px] rounded-lg px-2.5 py-2 text-center" style={{ background: '#0B0B15', border: '1px solid #34344E' }}>
                <div className="text-[11px] font-black tracking-wide-caps" style={{ color: '#85859A' }}>ATIVAS</div>
                <div className="mt-0.5 text-3xl font-black leading-none tabular-nums" style={{ color: activeCount === MAX_ACTIVE_MISSIONS ? '#F0C674' : '#FFF', fontFamily: 'var(--font-display), sans-serif' }}>{activeCount}/{MAX_ACTIVE_MISSIONS}</div>
              </div>
              <div className="min-w-[68px] rounded-lg px-2.5 py-2 text-center" style={{ background: '#0B0B15', border: '1px solid #34344E' }}>
                <div className="text-[11px] font-black tracking-wide-caps" style={{ color: '#85859A' }}>CONCLUÍDAS</div>
                <div className="mt-0.5 text-3xl font-black leading-none tabular-nums" style={{ color: '#8FE3B0', fontFamily: 'var(--font-display), sans-serif' }}>{completedCount}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
      <div className="rounded-2xl p-5" style={{ background: 'linear-gradient(135deg, #17172B, #10101A)', border: '1px solid #2A2A46' }}>
        {/* Text on the left, counters (and the refresh) grouped on the right. */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="min-w-0 md:max-w-2xl">
            <div className="flex items-center gap-2">
              <ScrollText size={20} style={{ color: '#F0C674' }} />
              <h2 className="text-2xl font-black tracking-widest text-balance text-white" style={{ fontFamily: 'var(--font-display), sans-serif' }}>MURAL DE MISSÕES</h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-pretty leading-relaxed" style={{ color: '#9696AA', fontFamily: 'var(--font-game), sans-serif' }}>
              O mural é sorteado a cada rodada. Missões aceitas valem até serem concluídas, expirarem ou serem removidas.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 md:ml-auto md:shrink-0">
            <div className="flex items-stretch gap-2">
              <div className="rounded-lg px-3 py-2 text-center" style={{ background: '#0B0B15', border: '1px solid #34344E' }}>
                <div className="text-caption font-black tracking-wide-caps" style={{ color: '#85859A', fontFamily: 'var(--font-game), sans-serif' }}>MISSÕES ATIVAS</div>
                <div className="mt-0.5 text-3xl font-black tabular-nums" style={{ color: activeCount === MAX_ACTIVE_MISSIONS ? '#F0C674' : '#FFF', fontFamily: 'var(--font-display), sans-serif' }}>{activeCount}/{MAX_ACTIVE_MISSIONS}</div>
              </div>
              <div className="rounded-lg px-3 py-2 text-center" style={{ background: '#0B0B15', border: '1px solid #34344E' }}>
                <div className="text-caption font-black tracking-wide-caps" style={{ color: '#85859A', fontFamily: 'var(--font-game), sans-serif' }}>CONCLUÍDAS</div>
                <div className="mt-0.5 text-3xl font-black tabular-nums" style={{ color: '#8FE3B0', fontFamily: 'var(--font-display), sans-serif' }}>{completedCount}</div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 empty:hidden md:shrink-0">
            {missionsProjectLevel >= 2 && (
              <Button
                intent={rerollAvailable ? 'primary' : 'secondary'}
                size="default"
                disabled={!rerollAvailable}
                title={rerollAvailable
                  ? 'Faz um novo sorteio, sem repetir as ofertas que estão no mural. 1 uso por rodada.'
                  : 'A atualização gratuita desta rodada já foi usada.'}
                onClick={reroll}
              >
                <RefreshCw size={15} /> {rerollAvailable ? 'ATUALIZAR MURAL' : 'MURAL ATUALIZADO'}
              </Button>
            )}
          </div>
        </div>
      </div>

      )}

      {state.missions.active.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Trophy size={15} style={{ color: '#F0C674' }} />
            <h2 className="text-base font-black tracking-widest text-balance text-white" style={{ fontFamily: 'var(--font-game), sans-serif' }}>SUAS MISSÕES</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {state.missions.active.map(active => (
              <MissionCard
                key={active.missionId}
                missionId={active.missionId}
                active={active}
                resolved={false}
                canAccept={false}
                missionsProjectLevel={missionsProjectLevel}
                compact={isPhone}
                canRemove={availableCredits >= missionRemovalCost(active.missionId, missionsProjectLevel)}
                onAccept={() => undefined}
                onRemove={() => {
                  if (availableCredits >= missionRemovalCost(active.missionId, missionsProjectLevel)) setRemoveTarget(active.missionId);
                }}
              />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScrollText size={15} style={{ color: '#8E8EA0' }} />
            <h2 className="text-base font-black tracking-widest text-balance text-white" style={{ fontFamily: 'var(--font-game), sans-serif' }}>MISSÕES DISPONÍVEIS</h2>
          </div>
          <span className="text-xs font-bold" style={{ color: '#77778A', fontFamily: 'var(--font-game), sans-serif' }}>
            {board.length} {board.length === 1 ? 'oferta disponível' : 'ofertas disponíveis'}
          </span>
        </div>
        {board.length === 0 ? (
          <div className="rounded-xl border px-4 py-5 text-sm" style={{ borderColor: '#24243A', background: '#10101C', color: '#9696AA', fontFamily: 'var(--font-game), sans-serif' }}>
            Todas as ofertas deste mural foram aceitas ou resolvidas. Faça a atualização gratuita, se ainda estiver disponível, ou aguarde o próximo sorteio.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {board.map(definition => {
              const active = activeById.get(definition.id);
              const resolved = state.missions.history.some(history => history.missionId === definition.id && history.cycleKey === state.missions.cycleKey);
              return (
                <MissionCard
                  key={definition.id}
                  missionId={definition.id}
                  active={active}
                  resolved={resolved}
                  canAccept={activeCount < MAX_ACTIVE_MISSIONS && !resolved}
                  missionsProjectLevel={missionsProjectLevel}
                  compact={isPhone}
                  onAccept={() => accept(definition.id)}
                  onRemove={() => setRemoveTarget(definition.id)}
                />
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={open => { if (!open) setRemoveTarget(null); }}
        title="Remover missão?"
        description="A missão é encerrada antes do prazo."
        confirmLabel={removeTarget && missionRemovalCost(removeTarget, missionsProjectLevel) > 0
          ? <>Remover · <CoinIcon />{missionRemovalCost(removeTarget, missionsProjectLevel)}</>
          : 'Remover'}
        onConfirm={() => removeTarget && remove(removeTarget)}
        intent="danger"
      />
    </div>
  );
}

