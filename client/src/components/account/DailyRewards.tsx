import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, Clock3, Gift, LockKeyhole, RotateCw } from 'lucide-react';
import { ALBUM_TIER_META, parseItemKey, type AlbumItemKey } from '@shared/game/album';
import { WEEKLY_PACK_REWARDS } from '@shared/game/dailyRewards';
import { DAILY_STREAK_MAX_FREEZES, DAILY_STREAK_WEEK_MULTIPLIERS, streakMultiplier } from '@shared/game/dailyStreak';
import { api, useAccount } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { Badge, Button, GameModal, ObjIcon, StatusBanner } from '../../design-system';
import { cn } from '../../lib/utils';
import { ItemArt } from '../album/AlbumPieces';

/** O que a rota de recompensa diária devolve. O servidor calcula tudo, o cliente só mostra. */
interface DailyRewardsState {
  date: string;
  streak: { current: number; best: number; lastClaimDate: string | null; freezes: number };
  claimedToday: boolean;
  /** Dia da sequência que vale hoje (a atual se já resgatou, senão a que o resgate de hoje produz). */
  todayStreak: number;
  week: number;
  dayIndex: number;
  reward: { dayIndex: number; itemKey: AlbumItemKey; quantity: number };
  atRisk: boolean;
  missedDays: number;
  willFall: boolean;
}

const dailyRewardsRequests = new Map<string, Promise<DailyRewardsState>>();
/** The last state each account saw, so a button that mounts again (the home after another screen) shows it at once. */
const lastWeeklyRewards = new Map<string, DailyRewardsState>();

/** Shared by the startup splash and both daily reward buttons mounted on the home screen. */
export function preloadDailyRewards(accountId: string): Promise<DailyRewardsState> {
  const pending = dailyRewardsRequests.get(accountId);
  if (pending) return pending;
  const request = api<DailyRewardsState>('/api/account/daily-rewards').finally(() => {
    if (dailyRewardsRequests.get(accountId) === request) dailyRewardsRequests.delete(accountId);
  });
  dailyRewardsRequests.set(accountId, request);
  return request;
}

function packLabel(itemKey: AlbumItemKey): string {
  const tier = parseItemKey(itemKey)?.tier;
  return `Pacote ${tier ? ALBUM_TIER_META[tier].label : ''}`.trim();
}

function rewardStatus(dayIndex: number, todayIndex: number, claimed: boolean): string {
  if (claimed) return 'Resgatado';
  if (dayIndex === todayIndex) return 'Disponível hoje';
  if (dayIndex < todayIndex) return 'Resgatado antes';
  return 'Em breve';
}

const WEEK_ROWS = DAILY_STREAK_WEEK_MULTIPLIERS.map((quantity, index) => ({ week: index + 1, quantity }));

function rewardText(reward: { itemKey: AlbumItemKey; quantity: number }): string {
  return `${reward.quantity}× ${packLabel(reward.itemKey)}`;
}

function RewardDay({ reward, quantity, todayIndex, claimed }: {
  reward: typeof WEEKLY_PACK_REWARDS[number];
  quantity: number;
  todayIndex: number;
  /** Já resgatado: os dias antes de hoje na sequência e o próprio hoje, se pago. */
  claimed: boolean;
}) {
  const isToday = reward.dayIndex === todayIndex;
  const status = rewardStatus(reward.dayIndex, todayIndex, claimed);
  return (
    <article
      aria-current={isToday ? 'date' : undefined}
      className={cn(
        'relative flex min-h-[178px] flex-col items-center rounded-2xl border px-3 py-3 text-center transition-colors',
        isToday && !claimed ? 'bg-[var(--ui-surface-2)]' : 'bg-[var(--ui-surface-1)]',
        claimed && 'opacity-80',
      )}
      style={{ borderColor: isToday && !claimed ? 'var(--ui-brand-strong)' : 'var(--ui-line-subtle)' }}
    >
      <div className="relative flex w-full min-w-0 items-center">
        <span className="w-full whitespace-nowrap pr-12 text-left text-micro font-extrabold uppercase tracking-[0.1em] text-[var(--ui-brand)]">{reward.shortDay}</span>
        {isToday ? <Badge tone={claimed ? 'success' : 'brand'} className="absolute right-0 top-1/2 min-h-5 -translate-y-1/2 px-1 py-0 text-micro tracking-normal">Hoje</Badge> : null}
      </div>
      <div className="my-1 flex h-[82px] items-center justify-center">
        <ItemArt itemKey={reward.itemKey} height={78} />
      </div>
      <strong className="text-sm leading-tight text-[var(--ui-text)]">{rewardText({ itemKey: reward.itemKey, quantity })}</strong>
      <span className={cn('mt-1 inline-flex items-center gap-1 text-caption font-semibold', claimed ? 'text-emerald-300' : isToday ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-faint)]')}>
        {claimed ? <Check size={12} aria-hidden="true" /> : reward.dayIndex > todayIndex ? <LockKeyhole size={11} aria-hidden="true" /> : <Clock3 size={12} aria-hidden="true" />}
        {status}
      </span>
      <span className="sr-only">{reward.day}</span>
    </article>
  );
}

/** Faixa de topo: sequência, recorde e as duas casas de folga. */
function StreakBand({ state }: { state: DailyRewardsState }) {
  const { current, best, freezes } = state.streak;
  return (
    <section aria-label="Sequência" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3">
      <div className="min-w-0">
        <strong className="block text-lg font-extrabold leading-tight text-[var(--ui-text)]">{current > 0 ? `Sequência de ${current} ${current === 1 ? 'dia' : 'dias'}` : 'Sem sequência'}</strong>
        <span className="text-caption text-[var(--ui-text-muted)]">Recorde: {best} {best === 1 ? 'dia' : 'dias'}</span>
      </div>
      <div className="flex items-center gap-2" role="img" aria-label={`Folgas: ${freezes} de ${DAILY_STREAK_MAX_FREEZES}`}>
        <span className="text-caption text-[var(--ui-text-muted)]">Folgas</span>
        {Array.from({ length: DAILY_STREAK_MAX_FREEZES }, (_, index) => (
          <span key={index} aria-hidden="true" className={cn('size-4 rounded-sm border', index < freezes ? 'border-[var(--ui-brand-strong)] bg-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)]')} />
        ))}
      </div>
    </section>
  );
}

/** As quatro semanas da sequência, marcando a atual. */
function WeekRow({ week }: { week: number }) {
  return (
    <ol aria-label="Semanas da sequência" className="grid grid-cols-4 gap-2">
      {WEEK_ROWS.map(row => {
        const current = Math.min(week, WEEK_ROWS.length) === row.week;
        return (
          <li
            key={row.week}
            aria-current={current ? 'step' : undefined}
            className={cn('rounded-xl border px-2 py-1.5 text-center', current ? 'bg-[var(--ui-surface-2)]' : 'bg-[var(--ui-surface-1)]')}
            style={{ borderColor: current ? 'var(--ui-brand-strong)' : 'var(--ui-line-subtle)' }}
          >
            <span className={cn('block text-micro font-extrabold uppercase tracking-[0.08em]', current ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-faint)]')}>
              {row.week === WEEK_ROWS.length ? 'Semana 4+' : `Semana ${row.week}`}
            </span>
            <span className="text-caption font-semibold text-[var(--ui-text)]">{row.quantity}× por dia</span>
          </li>
        );
      })}
    </ol>
  );
}

function riskNotice(state: DailyRewardsState): string | null {
  if (state.claimedToday) return null;
  if (state.willFall) return `Os dias perdidos passam das suas folgas: a sequência volta ao Dia ${state.todayStreak}.`;
  if (state.missedDays > 0) return `${state.missedDays === 1 ? 'Uma folga cobre o dia sem resgate' : `${state.missedDays} folgas cobrem os dias sem resgate`}. Resgate hoje para manter a sequência.`;
  return state.atRisk ? 'Resgate hoje para manter a sequência.' : null;
}

/** What a custom trigger needs to draw itself (the home dashboard uses a card instead of the icon). */
export interface DailyRewardTriggerInfo { loading: boolean; available: boolean; rewardLabel: string | null; rewardTier: string | null; streakDay: number | null; /** How many packs today's reward pays (the streak multiplier). */ quantity: number | null; open: () => void }

export default function DailyRewardsHomeButton({ renderTrigger }: { renderTrigger?: (info: DailyRewardTriggerInfo) => ReactNode } = {}) {
  const { account } = useAccount();
  const { refresh: refreshAlbum } = useAlbum();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<DailyRewardsState | null>(() => (account ? lastWeeklyRewards.get(account.id) ?? null : null));
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    try {
      const next = await preloadDailyRewards(account.id);
      lastWeeklyRewards.set(account.id, next);
      setState(next);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as recompensas.');
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => { void load(); }, [load]);

  const claimedToday = state?.claimedToday ?? false;
  const todayReward = state?.reward;
  const quantity = state ? streakMultiplier(state.todayStreak) : 1;
  const notice = useMemo(() => (state ? riskNotice(state) : null), [state]);

  const claimToday = async () => {
    if (!todayReward || claiming || claimedToday) return;
    setClaiming(true);
    setError('');
    setSuccess('');
    try {
      const updated = await api<DailyRewardsState>('/api/account/daily-rewards/claim', { method: 'POST' });
      if (account) lastWeeklyRewards.set(account.id, updated);
      setState(updated);
      await refreshAlbum();
      setSuccess(`${rewardText(todayReward)} guardado no Inventário.`);
    } catch (cause) {
      const status = (cause as Error & { status?: number }).status;
      if (status === 409) {
        setError('A recompensa de hoje já foi resgatada.');
        void load();
      } else {
        setError(cause instanceof Error ? cause.message : 'Não foi possível resgatar o pacote.');
      }
    } finally {
      setClaiming(false);
    }
  };

  const openModal = () => { setOpen(true); setSuccess(''); void load(); };

  return (
    <>
      {renderTrigger ? renderTrigger({
        loading: loading && !state,
        available: Boolean(state && !claimedToday),
        rewardLabel: todayReward ? rewardText(todayReward) : null,
        rewardTier: todayReward ? parseItemKey(todayReward.itemKey)?.tier ?? null : null,
        streakDay: state?.todayStreak ?? null,
        quantity: todayReward?.quantity ?? null,
        open: openModal,
      }) : <Button
        type="button"
        intent="ghost"
        aria-label={!claimedToday && state ? 'Recompensa diária disponível' : 'Recompensas diárias'}
        title="Recompensas diárias"
        onClick={openModal}
        className="relative size-10 min-h-10 w-10 justify-center rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface)]/90 p-0 sm:size-11 sm:min-h-11 sm:w-11"
      >
        <ObjIcon name="presente" size={24} />
        {!claimedToday && state ? <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-[var(--ui-bg)] bg-[var(--ui-brand-strong)]" /> : null}
      </Button>}

      <GameModal
        open={open}
        onOpenChange={setOpen}
        title="Recompensas diárias"
        size="wide"
        bodyClassName="space-y-4"
        footer={(
          <div className="flex w-full flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">Resgate todo dia para manter a sequência. Cada dia termina à meia-noite, no horário de Brasília. A cada 7 dias seguidos você ganha uma folga, que cobre um dia perdido (guarda até {DAILY_STREAK_MAX_FREEZES}).</p>
            {todayReward && !claimedToday ? (
              <Button intent="primary" loading={claiming} disabled={loading} onClick={() => void claimToday()} className="shrink-0">
                <Gift size={16} aria-hidden="true" /> Resgatar {rewardText(todayReward)}
              </Button>
            ) : claimedToday ? (
              <Button intent="secondary" disabled className="shrink-0"><Check size={16} aria-hidden="true" /> Resgatado hoje</Button>
            ) : null}
          </div>
        )}
      >
        {error ? <StatusBanner tone="danger" title="Não foi possível resgatar">{error}</StatusBanner> : null}
        {success ? <StatusBanner tone="success" silent title="Recompensa recebida">{success}</StatusBanner> : null}
        {loading && !state ? (
          <div className="flex min-h-32 items-center justify-center text-sm text-[var(--ui-text-muted)]"><RotateCw size={16} className="mr-2 animate-spin" aria-hidden="true" /> Carregando calendário…</div>
        ) : state ? (
          <>
            <StreakBand state={state} />
            {notice ? <p className="text-caption text-[var(--ui-text-muted)]" role="status">{notice}</p> : null}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4">
              {WEEKLY_PACK_REWARDS.map(reward => (
                <RewardDay
                  key={reward.dayIndex}
                  reward={reward}
                  quantity={quantity}
                  todayIndex={state.dayIndex}
                  claimed={reward.dayIndex < state.dayIndex || (claimedToday && reward.dayIndex === state.dayIndex)}
                />
              ))}
            </div>
            <WeekRow week={state.week} />
            {state.week >= WEEK_ROWS.length ? <p className="text-center text-caption text-[var(--ui-text-muted)]">Semana {WEEK_ROWS.length}, máximo. Continue sem perder um dia para manter.</p> : null}
          </>
        ) : (
          <div className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-5 text-center">
            <p className="text-sm text-[var(--ui-text-muted)]">Não foi possível carregar o calendário agora.</p>
            <Button intent="secondary" onClick={() => void load()} className="mt-3"><RotateCw size={15} aria-hidden="true" /> Tentar novamente</Button>
          </div>
        )}
      </GameModal>
    </>
  );
}
