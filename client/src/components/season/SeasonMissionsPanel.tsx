// UCL Immortals — the season missions: three of the day and three of the week. Every mission gives XP to the season pass,
// counted by the server from the competitions the account completed. They are not the campaign missions of the match
// (those pay competition credits). Shown as a tab of the season screen.

import { Check, Clock } from 'lucide-react';
import { SEASON_MISSION_BY_ID, DAILY_MISSION_XP, WEEKLY_MISSION_XP } from '@shared/game/seasonMissions';
import type { SeasonMissionPeriod, SeasonPassState } from '../../lib/seasonPass';
import { Badge, Progress } from '../../design-system';
import { cn } from '../../lib/utils';

function remaining(end: number, now: number): string {
  const ms = Math.max(0, end - now);
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) {
    const days = Math.ceil(ms / 86_400_000);
    return `Reinicia em ${days} ${days === 1 ? 'dia' : 'dias'}`;
  }
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  return hours > 0 ? `Reinicia em ${hours} h ${String(minutes).padStart(2, '0')} min` : `Reinicia em ${Math.max(1, minutes)} min`;
}

function MissionGroup({ title, period, xp, now }: { title: string; period: SeasonMissionPeriod; xp: number; now: number }) {
  const done = period.missions.filter(mission => mission.done).length;
  return (
    <section className="space-y-3" aria-label={title}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-display text-2xl leading-none text-[var(--ui-text)]">{title}</h3>
        <p className="flex items-center gap-3 text-xs text-[var(--ui-text-muted)]">
          <span className="tabular-nums">{done} de {period.missions.length}</span>
          <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" />{remaining(period.end, now)}</span>
        </p>
      </header>
      <ul className="space-y-2">
        {period.missions.map(status => {
          const mission = SEASON_MISSION_BY_ID.get(status.id);
          if (!mission) return null;
          return (
            <li key={status.id} className={cn('rounded-2xl border p-3', status.done ? 'border-[var(--ui-success)]/40 bg-[var(--ui-success-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]')}>
              <div className="flex items-start gap-3">
                <span className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border', status.done ? 'border-[var(--ui-success)] bg-[var(--ui-success)] text-[var(--ui-success-ink)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-faint)]')}>
                  {status.done ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : <span className="size-2 rounded-full bg-current" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg leading-tight text-[var(--ui-text)]">
                    {mission.title}
                    {status.extra && <Badge tone="warning" className="ml-2 align-middle">Premium</Badge>}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[var(--ui-text-muted)]">{mission.description}</p>
                </div>
                <Badge tone={status.done ? 'success' : 'brand'} className="shrink-0 tabular-nums">+{xp} XP</Badge>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Progress value={status.progress} max={status.target} tone={status.done ? 'success' : 'brand'} className="flex-1" aria-label={`${mission.title}: ${status.progress} de ${status.target}`} />
                <span className="w-14 shrink-0 text-right text-xs font-bold tabular-nums text-[var(--ui-text-soft)]">{status.progress} / {status.target}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function SeasonMissionsPanel({ state }: { state: SeasonPassState }) {
  return (
    <div className="space-y-6 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10 xl:space-y-0">
      <MissionGroup title="Missões do dia" period={state.board.daily} xp={DAILY_MISSION_XP} now={state.now} />
      <MissionGroup title="Missões da semana" period={state.board.weekly} xp={WEEKLY_MISSION_XP} now={state.now} />
    </div>
  );
}
