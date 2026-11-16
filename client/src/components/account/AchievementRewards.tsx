// UCL Immortals — achievement rewards: the packs each achievement level pays, collected here.
// The server decides what is collectable and delivers it once (server/achievements.ts); this is presentation.

import { useRef, useState } from 'react';
import { Check, Gift } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACHIEVEMENT_BY_ID, ACHIEVEMENT_CATEGORY_LABELS, ACHIEVEMENT_TIER_LABELS, ACHIEVEMENT_TIERS, achievementGoalText,
} from '@shared/game/achievements';
import type { AlbumItemKey } from '@shared/game/album';
import { Button, EmptyState, Select } from '../../design-system';
import GalleryPagination from './GalleryPagination';
import { useAccount, type AchievementsPayload } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { PassRewardArt, passRewardLabel } from '../season/PassRewardArt';
import AlbumPackOpening from '../album/AlbumPackOpening';
import { achievementRewards, organizeRewards, tierOf, type AchievementReward, type RewardStatus, type RewardTierFilter } from './achievementRewardList';
import { AchievementMedal, achievementLevelColor } from './Achievements';

function RewardCard({ reward, busy, onClaim }: { reward: AchievementReward; busy: boolean; onClaim?: () => void }) {
  const definition = ACHIEVEMENT_BY_ID.get(reward.id);
  if (!definition) return null;
  const tier = tierOf(reward.level);
  const color = achievementLevelColor(reward.level);
  const pack = { kind: 'pack', tier } as const;
  return (
    <li
      className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-xl border bg-[var(--ui-surface-inset)] p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-x-4 sm:p-4"
      style={{ borderColor: reward.claimed ? 'var(--ui-line-subtle)' : `color-mix(in srgb, ${color} 45%, var(--ui-line-subtle))` }}
    >
      <AchievementMedal id={reward.id} level={reward.level} size={52} />
      <div className="min-w-0">
        <p className="text-micro font-black uppercase tracking-wider text-[var(--ui-text-faint)]">Conquista · {ACHIEVEMENT_CATEGORY_LABELS[definition.category]}</p>
        <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <strong className="min-w-0 break-words text-sm leading-tight text-[var(--ui-text)]">{definition.name}</strong>
          <span className="rounded px-1.5 py-0.5 text-caption font-black uppercase leading-none tracking-wider" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
            Nível {ACHIEVEMENT_TIER_LABELS[tier]}
          </span>
        </div>
        <p className="mt-1 text-xs leading-snug text-[var(--ui-text-soft)]">
          <span className="font-bold">Meta cumprida:</span> {achievementGoalText(definition, reward.level - 1)}
        </p>
        {reward.completedAt ? (
          <p className="mt-0.5 text-caption text-[var(--ui-text-faint)]">Concluída em {new Date(reward.completedAt).toLocaleDateString('pt-BR')}</p>
        ) : null}
      </div>
      <div className="col-span-2 flex min-w-0 items-center justify-between gap-3 border-t border-[var(--ui-line-subtle)] pt-3 sm:col-span-1 sm:w-44 sm:flex-col sm:items-stretch sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
        <div className="flex min-w-0 items-center gap-2 sm:flex-col sm:gap-1 sm:text-center">
          <PassRewardArt reward={pack} size={48} />
          <span className="text-xs font-bold text-[var(--ui-text)]">{passRewardLabel(pack)}</span>
        </div>
        {reward.claimed ? (
          <span className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--ui-line-subtle)] px-3 text-xs font-bold text-[var(--ui-text-muted)]">
            <Check size={14} aria-hidden="true" /> Resgatado
          </span>
        ) : (
          <Button type="button" intent="primary" disabled={busy} onClick={onClaim} className="min-h-11 px-4 text-xs" aria-label={`Resgatar ${passRewardLabel(pack)} da conquista ${definition.name}`}>
            Resgatar
          </Button>
        )}
      </div>
    </li>
  );
}

/** The "Prêmios" tab of the achievements screen. `onClaimed` lets the screen pick up the payload the claim just refreshed. */
export default function AchievementRewards({ payload, onClaimed }: { payload: AchievementsPayload; onClaimed?: () => void }) {
  const { claimAchievementRewards } = useAccount();
  const { refresh } = useAlbum();
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState<AlbumItemKey[] | null>(null);
  const [filters, setFilters] = useState<{ status: RewardStatus; tier: RewardTierFilter; page: number }>({ status: 'pending', tier: 'all', page: 0 });
  const listTop = useRef<HTMLDivElement | null>(null);
  const rewards = achievementRewards(payload);
  const view = organizeRewards(rewards, filters.status, filters.tier, filters.page);
  const pending = view.pendingCount;
  const setFilter = (next: Partial<typeof filters>) => setFilters({ status: view.status, tier: view.tier, page: view.page, ...next });

  const claim = async (target: { id: string; level: number } | 'all') => {
    if (busy) return;
    setBusy(true);
    try {
      const claimed = await claimAchievementRewards(target);
      onClaimed?.();
      await refresh().catch(() => { /* the packs are already in the inventory */ });
      if (claimed.length === 0) { toast('Esse prêmio já tinha sido resgatado.'); return; }
      const keys = claimed.map(reward => reward.key);
      toast.success(claimed.length === 1 ? `${passRewardLabel({ kind: 'pack', tier: tierOf(claimed[0].level) })} guardado no Inventário` : `${claimed.length} pacotes guardados no Inventário`, {
        action: { label: claimed.length === 1 ? 'Abrir agora' : 'Abrir todos', onClick: () => setOpening(keys) },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível resgatar.');
    } finally {
      setBusy(false);
    }
  };

  if (opening) return <AlbumPackOpening items={opening} onClose={() => setOpening(null)} />;

  return (
    <div className="space-y-5">
      <section aria-label="Resumo dos prêmios" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
        <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-brand-strong)]"><Gift size={22} /></span>
        <div className="min-w-0 flex-1 basis-56">
          <p role="status" className="font-display text-xl leading-none text-[var(--ui-text)]">
            {pending > 0 ? `${pending} ${pending === 1 ? 'prêmio' : 'prêmios'} para resgatar` : 'Tudo resgatado'}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ui-text-muted)]">
            Cada nível de uma conquista dá um pacote do mesmo nível. Eles não aparecem mais depois das partidas. Você resgata aqui e o pacote vai para o Inventário.
          </p>
        </div>
        {pending > 1 ? (
          <Button type="button" intent="primary" disabled={busy} onClick={() => { void claim('all'); }} className="min-h-11 w-full px-4 text-xs sm:w-auto">Resgatar tudo ({pending})</Button>
        ) : null}
      </section>

      {rewards.length === 0 ? (
        <EmptyState icon={<Gift size={20} aria-hidden="true" />} title="Nenhum prêmio ainda" description="Ao alcançar o primeiro nível de uma conquista, o pacote dela aparece aqui para você resgatar." />
      ) : (
        <>
          <div ref={listTop} className="scroll-mt-4">
            <div className="grid grid-cols-2 gap-2">
              <Select
                aria-label="Situação dos prêmios"
                value={view.status}
                onValueChange={status => setFilter({ status: status as RewardStatus, tier: 'all', page: 0 })}
                options={[
                  { value: 'pending', label: `Para resgatar (${view.pendingCount})` },
                  { value: 'done', label: `Resgatados (${view.doneCount})` },
                ]}
              />
              <Select
                aria-label="Nível do pacote"
                value={view.tier}
                disabled={view.tierCounts.size < 2}
                onValueChange={tier => setFilter({ tier: tier as RewardTierFilter, page: 0 })}
                options={[
                  { value: 'all', label: 'Todos os níveis' },
                  ...ACHIEVEMENT_TIERS.filter(tier => view.tierCounts.has(tier)).map(tier => ({ value: tier, label: `${ACHIEVEMENT_TIER_LABELS[tier]} (${view.tierCounts.get(tier)})` })),
                ]}
              />
            </div>
          </div>

          <section aria-label={view.status === 'pending' ? 'Prêmios para resgatar' : 'Prêmios resgatados'} className="space-y-3">
            <ul className="grid gap-2 lg:grid-cols-2">
              {view.items.map(reward => <RewardCard key={`${reward.id}:${reward.level}`} reward={reward} busy={busy} onClaim={reward.claimed ? undefined : () => { void claim({ id: reward.id, level: reward.level }); }} />)}
            </ul>
            <GalleryPagination page={view.page} pageCount={view.pageCount} label="Paginação dos prêmios" disabled={busy} onPageChange={page => { setFilter({ page }); listTop.current?.scrollIntoView({ block: 'start' }); }} />
          </section>
        </>
      )}
    </div>
  );
}
