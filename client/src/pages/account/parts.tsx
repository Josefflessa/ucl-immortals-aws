// The small pieces the account screens share (records, ranking and history cards, the career block, labels and helpers).
import { memo, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CalendarDays, ChevronRight, Crown, Heart, Layers, Maximize2, Shield, Sparkles, Star, Trophy, Users } from 'lucide-react';
import { useAccount, type AccountProfile, type AccountStats, type AchievementsPayload, type CompetitionHistoryEntry, type FinishCounts, type ProfileRecordEntry, type PublicProfileData, type PublicRecordEntry, type RecordCardEffectiveStats, type ScoreLeaderboardEntry, type ScoreLeaderboardPosition } from '../../contexts/AccountContext';
import { cardBackdropStyle, ShowcaseSection } from '../../components/account/Achievements';
import type { PlayerRef } from '../../components/social/PublicProfileModal';
import RivalryPanel from '../../components/social/RivalryPanel';
import Crest from '../../components/game/Crest';
import PlayerAvatar from '../../components/game/PlayerAvatar';
import PlayerCard from '../../components/game/PlayerCard';
import { AlbumFrameSpace, type AlbumLevel } from '../../components/game/AlbumLevelFrame';
import { DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY, getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { finishStageFromLegacyPoints, isCompetitionFinishStage, isRankedDifficulty, RANKED_DIFFICULTY_IDS, type CompetitionFinishStage, type RankedDifficultyId } from '@shared/game/competitionRanking';
import { DIFFICULTY_LEVELS, getRarityColor, type Rarity } from '@shared/game/gameData';
import { normalizeRuleSet, presetNameFor } from '@shared/game/ruleset';
import DifficultyEmblem from '../../components/game/DifficultyEmblem';
import SelectMenu, { type SelectMenuOption } from '../../components/account/SelectMenu';
import FramedAvatar from '../../components/account/AvatarFrame';
import { seasonAt, seasonLabel } from '@shared/game/seasons';
import StyledName from '../../components/account/StyledName';
import DreamTeamCard from '../../components/account/DreamTeamCard';
import ProfileAvatarImage from '../../components/account/ProfileAvatarImage';
import { initials, profileAvatar, profileCardBackdrop, ProfileCoverLayer, profileCoverStyle, showAvatarFallback } from '../../components/account/ProfileLook';
import { cn } from '../../lib/utils';
import { Badge, Button, Metric, ObjIcon, Panel, PanelBody, SectionHeader, Skeleton } from '../../design-system';

export const RECORD_LABELS: Record<PublicRecordEntry['category'], { label: string; description: string; icon: typeof Trophy; suffix: string }> = {
  goals: { label: 'Mais gols', description: 'Mais gols marcados por um jogador em uma competição.', icon: Trophy, suffix: 'gols' },
  assists: { label: 'Mais assistências', description: 'Mais assistências dadas por um jogador em uma competição.', icon: Sparkles, suffix: 'assist.' },
  saves: { label: 'Mais defesas', description: 'Mais defesas feitas por um goleiro em uma competição.', icon: Shield, suffix: 'defesas' },
  effective_overall: { label: 'Maior geral efetivo', description: 'Maior geral efetivo de um jogador ao fim de uma competição.', icon: Crown, suffix: 'GERAL' },
};
export const RECORD_CATEGORY_ORDER: PublicRecordEntry['category'][] = ['goals', 'assists', 'saves', 'effective_overall'];
export const RANKING_TAB_LABELS: Record<RankingTab, string> = {
  overall: 'RANKING GERAL',
  records: 'RECORDES',
};
export const RECORD_RANKING_TAB_LABELS: Record<PublicRecordEntry['category'], string> = {
  goals: 'GOLS',
  assists: 'ASSISTÊNCIAS',
  saves: 'DEFESAS',
  effective_overall: 'GERAL EFETIVO',
};
export const RECORD_RANKING_TAB_COMPACT_LABELS: Record<PublicRecordEntry['category'], string> = {
  goals: 'GOLS',
  assists: 'ASSIST.',
  saves: 'DEFESAS',
  effective_overall: 'GERAL',
};
export const STAGE_SHORT_LABELS: Record<CompetitionFinishStage, string> = {
  champion: 'Campeão',
  runnerUp: 'Vice',
  semifinalist: 'Semifinal',
  quarterfinalist: 'Quartas',
  roundOf16: 'Oitavas',
  playoff: 'Playoff',
  leaguePhase: 'Fase de liga',
};
export const HISTORY_FINISH_LABELS: Record<CompetitionFinishStage, string> = {
  champion: 'Campeão',
  runnerUp: 'Vice-campeão',
  semifinalist: 'Encerrou na semifinal',
  quarterfinalist: 'Encerrou nas quartas de final',
  roundOf16: 'Encerrou nas oitavas de final',
  playoff: 'Encerrou no playoff',
  leaguePhase: 'Encerrou na fase de liga',
};
export function difficultyName(id: string | null | undefined): string {
  return DIFFICULTY_LEVELS.find(level => level.id === id)?.name ?? 'Dificuldade desconhecida';
}
export function difficultyColor(id: string | null | undefined): string {
  return isRankedDifficulty(id) ? getRarityColor(id as Rarity) : 'var(--ui-text-muted)';
}
export type DifficultyFilterValue = RankedDifficultyId | 'all';
export type RankingTab = 'overall' | 'records';
export const AUTH_USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/i;
export const AUTH_PASSWORD_MIN_LENGTH = 8;



export function formatMonthYear(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' }).format(new Date(timestamp)).replace(/\.? de /, ' ');
}

export function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(timestamp));
}

export const RECORD_CARD_SCALE = 0.55;

export const RecordPlayerCardVisual = memo(function RecordPlayerCardVisual({ player, playerId, photoUrl, name, effectiveStats }: {
  player: PublicRecordEntry['player_card'];
  playerId: string;
  photoUrl: string | null;
  name: string;
  effectiveStats?: RecordCardEffectiveStats | null;
}) {
  if (player) {
    return (
      <div className="shrink-0">
        {/* A moldura de nível passa da borda da carta: reserva o espaço dela de verdade para o cartão do recorde não cortar. */}
        <AlbumFrameSpace mode="room" level={(player.competitionAlbumLevel ?? 0) > 0 ? player.competitionAlbumLevel as AlbumLevel : undefined} cardId={player.id} width={200 * RECORD_CARD_SCALE} height={324 * RECORD_CARD_SCALE}>
          <PlayerCard player={player} effectiveStats={effectiveStats ?? undefined} scale={RECORD_CARD_SCALE} lite />
        </AlbumFrameSpace>
      </div>
    );
  }
  return <div className="flex h-[178px] w-[110px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface)] p-2 text-center">
    <PlayerAvatar playerId={playerId} photoUrl={photoUrl ?? undefined} size={64} rounded="rounded-lg" ring={false} fallback={<ObjIcon name="trofeu" size={24} />} />
    <span className="text-label font-semibold leading-tight text-[var(--ui-text-muted)]">Carta final indisponível</span>
    <span className="max-w-full truncate text-label text-[var(--ui-text-faint)]">{name}</span>
  </div>;
});

/** Torna um cartão inteiro clicável (mouse, toque e teclado) sem aninhar botões. */
function openProfileProps(player: PlayerRef, label: string, onOpen?: (player: PlayerRef) => void) {
  if (!onOpen) return {};
  return {
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    onClick: () => onOpen(player),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onOpen(player); }
    },
  };
}
const OPENABLE_CARD = 'cursor-pointer transition-colors hover:border-[var(--ui-line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand)]';

export const RecordCard = memo(function RecordCard({ record, rank, onOpenProfile }: { record: PublicRecordEntry; rank: number; onOpenProfile?: (player: PlayerRef) => void }) {
  const meta = RECORD_LABELS[record.category];
  const rankPosition = record.rank_position ?? rank;
  const holder: PlayerRef = {
    username: record.username_snapshot,
    displayName: record.profile_display_name || record.username_snapshot,
    avatarKey: record.profile_avatar_key ?? '',
    avatarUrl: record.profile_avatar_url,
    avatarBackgroundKey: record.profile_avatar_background_key ?? undefined,
    avatarFrameKey: record.profile_avatar_frame_key,
  };
  return (
    <article {...openProfileProps(holder,`Ver perfil de @${record.username_snapshot}, recorde de ${record.player_name}`, onOpenProfile)} className={cn('flex min-w-0 items-center gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 sm:gap-4 sm:p-4', onOpenProfile && OPENABLE_CARD)} style={cardBackdropStyle(record.player_card, 'left')}>
      <RecordPlayerCardVisual player={record.player_card} playerId={record.player_id} photoUrl={record.player_photo_url} name={record.player_name} effectiveStats={record.player_effective_stats} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <div aria-label={`Posição ${rankPosition}`} className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg border font-display text-lg tabular-nums', rankPosition === 1 ? 'border-[var(--ui-brand)]/45 bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)]')}>{String(rankPosition).padStart(2, '0')}</div>
          <div className="min-w-0 flex-1">
            <strong className="block truncate text-sm text-[var(--ui-text)]">{record.player_name}</strong>
            <div className="mt-1.5 flex min-w-0 items-center gap-2">
              <CompactProfileAvatar
                name={record.profile_display_name || record.username_snapshot}
                avatarKey={record.profile_avatar_key ?? ''}
                avatarUrl={record.profile_avatar_url}
                backgroundKey={record.profile_avatar_background_key ?? undefined}
                frameKey={record.profile_avatar_frame_key}
                sizeClassName="size-9"
                balanced
              />
              <div className="min-w-0">
                <span className="block text-label uppercase tracking-wider text-[var(--ui-text-faint)]">Recorde por</span>
                <span className="block truncate text-body-sm text-[var(--ui-text-muted)]">@{record.username_snapshot}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-2 flex min-w-0 items-center gap-2 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface)]/70 px-2 py-1.5">
          <Crest crestId={record.crest_id_snapshot} name={record.team_name_snapshot} size={24} className="shrink-0" />
          <div className="min-w-0">
            <span className="block text-label uppercase tracking-wider text-[var(--ui-text-faint)]">Time da campanha</span>
            <span className="block truncate text-xs font-semibold text-[var(--ui-text)]">{record.team_name_snapshot}</span>
          </div>
        </div>
        <div className="mt-2 flex min-w-0 items-end justify-between gap-2">
          <div className="min-w-0">
            <span className="block text-label uppercase tracking-wider text-[var(--ui-text-faint)]">Data da campanha</span>
            <time className="block truncate text-xs text-[var(--ui-text-muted)]" dateTime={new Date(record.completed_at).toISOString()}>{formatDate(record.completed_at)}</time>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-xl leading-none tabular-nums text-[var(--ui-brand-strong)] sm:text-2xl">{record.value}</div>
            <div className="mt-1 text-label uppercase tracking-wider text-[var(--ui-text-faint)]">{meta.suffix}</div>
          </div>
        </div>
      </div>
    </article>
  );
});

export const CompactProfileAvatar = memo(function CompactProfileAvatar({ name, avatarKey, avatarUrl, backgroundKey = DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY, frameKey, sizeClassName, balanced }: { name: string; avatarKey: string; avatarUrl?: string | null; backgroundKey?: string; frameKey?: string | null; sizeClassName?: string; balanced?: boolean }) {
  const playerPortrait = avatarKey.startsWith('player:');
  return (
    <FramedAvatar frameKey={frameKey} balanced={balanced}><div role="img" aria-label={`Foto de ${name}`} className={cn('relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ui-line-strong)] font-bold text-[var(--ui-text)]', sizeClassName)} style={getFrameAvatarBackgroundStyle(frameKey)}>
      {avatarUrl ? <>
        <span aria-hidden="true" hidden>{initials(name)}</span>
        <img key={avatarUrl} src={avatarUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={showAvatarFallback} />
      </> : <ProfileAvatarImage
        avatarKey={avatarKey}
        loading="lazy"
        className={cn('absolute inset-0 size-full', playerPortrait ? 'object-cover' : 'object-contain')}
        fallback={<span className="absolute inset-0 flex items-center justify-center">{initials(name)}</span>}
      />}
    </div></FramedAvatar>
  );
});

/** Difficulty picker: a button showing the current choice that opens the list of options. */
export function DifficultyFilter({ value, onChange, includeAll = false, label, available }: {
  value: DifficultyFilterValue;
  onChange: (value: DifficultyFilterValue) => void;
  includeAll?: boolean;
  label: string;
  /** Difficulties with data; the others stay selectable but dimmed. */
  available?: ReadonlySet<RankedDifficultyId>;
}) {
  const options: SelectMenuOption<DifficultyFilterValue>[] = [
    ...(includeAll ? [{ value: 'all' as const, text: 'Todas', label: <><span className="grid size-6 place-items-center"><Layers size={16} aria-hidden="true" /></span>Todas</> }] : []),
    ...RANKED_DIFFICULTY_IDS.map(id => ({
      value: id,
      text: difficultyName(id),
      color: difficultyColor(id),
      dimmed: available ? !available.has(id) : false,
      label: <><DifficultyEmblem difficulty={id} size={24} />{difficultyName(id)}</>,
    })),
  ];
  return <SelectMenu label={label} value={value} options={options} onChange={onChange} />;
}

export function DifficultyBadge({ difficultyId }: { difficultyId: string | null | undefined }) {
  const color = difficultyColor(difficultyId);
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border py-0.5 pl-0.5 pr-2 text-label font-bold uppercase leading-none tracking-wide"
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, transparent)`, color, background: `color-mix(in srgb, ${color} 10%, transparent)` }}
    >
      <DifficultyEmblem difficulty={difficultyId} size={20} />
      {difficultyName(difficultyId)}
    </span>
  );
}

/** Full record card (player card, rank, team and date), as pinned on the mural. */
export function PersonalRecordCard({ category, record }: { category: PublicRecordEntry['category']; record: ProfileRecordEntry | undefined }) {
  const meta = RECORD_LABELS[category];
  const Icon = meta.icon;
  const rankPosition = record?.rank_position;
  return (
    <article className="flex min-w-0 items-stretch gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 sm:gap-4 sm:p-4" style={cardBackdropStyle(record?.player_card, 'left')}>
      {record ? <RecordPlayerCardVisual player={record.player_card} playerId={record.player_id} photoUrl={record.player_photo_url} name={record.player_name} effectiveStats={record.player_effective_stats} /> : <div aria-hidden="true" className="flex h-[178px] w-[110px] shrink-0 items-center justify-center rounded-xl border border-dashed border-[var(--ui-line-strong)] bg-[var(--ui-surface)] text-[var(--ui-text-faint)]"><Icon size={24} /></div>}
      {/* Reads top to bottom: what the record is, the mark, who set it, where it ranks, then the campaign. */}
      <div className="flex min-w-0 flex-1 flex-col self-stretch">
        <span className="flex min-w-0 items-start gap-1.5 text-label font-bold uppercase leading-tight tracking-wider text-[var(--ui-text-soft)]">
          <Icon size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--ui-brand-strong)]" />
          <span className="min-w-0 whitespace-normal break-words">{meta.label}</span>
        </span>
        {record ? <>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <strong className="font-display text-4xl leading-none tabular-nums text-[var(--ui-brand-strong)]">{record.value.toLocaleString('pt-BR')}</strong>
            <span className="text-label font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">{meta.suffix}</span>
          </div>
          <strong className="mt-1 block truncate text-sm font-semibold text-[var(--ui-text)]">{record.player_name}</strong>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <DifficultyBadge difficultyId={record.difficulty_id} />
            {rankPosition ? <span role="status" aria-label={`${rankPosition}ª posição no ranking geral de ${meta.label.toLowerCase()}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[var(--ui-brand)]/30 bg-[var(--ui-brand-soft)] px-2 py-1 text-[var(--ui-brand-strong)]">
              <span className="font-display text-sm leading-none tabular-nums">#{rankPosition}</span>
              <span className="text-caption font-bold uppercase leading-none tracking-wider">no geral</span>
            </span> : null}
          </div>
          <div className="mt-auto flex min-w-0 items-center gap-2 border-t border-[var(--ui-line-subtle)] pt-2.5">
            <Crest crestId={record.crest_id_snapshot} name={record.team_name_snapshot} size={26} className="shrink-0" />
            <div className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[var(--ui-text)]">{record.team_name_snapshot}</span>
              <span className="block text-caption font-semibold text-[var(--ui-brand-strong)]">{seasonLabel(record.season ?? seasonAt(record.completed_at))}</span>
              <time className="block text-caption text-[var(--ui-text-muted)]" dateTime={new Date(record.completed_at).toISOString()}>{formatDate(record.completed_at)}</time>
            </div>
          </div>
        </> : <span className="mt-2 block text-xs text-[var(--ui-text-muted)]">Ainda sem marca registrada</span>}
      </div>
    </article>
  );
}

/** The one locked-state pill for appearance items (frames, covers): same look everywhere. */
export const ScoreCard = memo(function ScoreCard({ entry, rank, onOpenProfile }: { entry: ScoreLeaderboardEntry; rank: number; onOpenProfile?: (player: PlayerRef) => void }) {
  const rankTone = rank === 1
    ? 'border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)]'
    : rank === 2
      ? 'border-[var(--rarity-silver)]/35 bg-[var(--rarity-silver)]/10'
      : rank === 3
        ? 'border-[var(--rarity-bronze)]/40 bg-[var(--rarity-bronze)]/10'
        : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)]';

  return (
    <article {...openProfileProps({ username: entry.username, displayName: entry.display_name, avatarKey: entry.avatar_key, avatarUrl: entry.avatar_url, avatarBackgroundKey: entry.avatar_background_key, avatarFrameKey: entry.avatar_frame_key, nameStyleKey: entry.name_style_key },`Ver perfil de ${entry.display_name}, ${rank}º lugar`, onOpenProfile)} className={cn('relative isolate flex min-w-0 items-center gap-2.5 overflow-hidden rounded-(--ui-radius-lg) border p-3 sm:gap-4 sm:p-4', rankTone, onOpenProfile && OPENABLE_CARD)} style={profileCardBackdrop(entry.cover_key, entry.cover_url)}>
      {entry.cover_key ? <ProfileCoverLayer coverKey={entry.cover_key} coverUrl={entry.cover_url} /> : null}
      <div aria-label={`Posição ${rank}`} className="flex w-14 shrink-0 items-center justify-center">
        {rank <= 3
          ? <span className="relative grid size-14 shrink-0 place-items-center">
              <img src={`/achievements/medal-${rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze'}.webp`} alt="" className="size-14 object-contain" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid translate-y-[2px] place-items-center font-display text-title tabular-nums" style={{ color: rank === 1 ? 'var(--rarity-gold)' : rank === 2 ? 'var(--rarity-silver)' : 'var(--rarity-bronze)' }}>{rank}</span>
            </span>
          : <span className="font-display text-title tabular-nums text-[var(--ui-text-muted)]">{rank}</span>}
      </div>
      <CompactProfileAvatar name={entry.display_name} avatarKey={entry.avatar_key} avatarUrl={entry.avatar_url} backgroundKey={entry.avatar_background_key} frameKey={entry.avatar_frame_key} sizeClassName="size-16" balanced />
      <div className="min-w-0 flex-1">
        <strong className="block min-w-0 text-base font-bold text-[var(--ui-text)]"><StyledName name={entry.display_name} styleKey={entry.name_style_key} size="sm" /></strong>
        <div className="truncate text-xs text-[var(--ui-text-muted)]">@{entry.username}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-display text-2xl leading-none tabular-nums text-[var(--ui-brand-strong)]">{entry.points}</div>
        <div className="mt-1 text-label text-[var(--ui-text-muted)]">pontos</div>
      </div>
    </article>
  );
});

const PODIUM_TONES = [
  { color: 'var(--rarity-gold)', step: 'h-20', avatar: 'size-24' },
  { color: 'var(--rarity-silver)', step: 'h-14', avatar: 'size-16' },
  { color: 'var(--rarity-bronze)', step: 'h-11', avatar: 'size-16' },
] as const;

/** Top 3 of the overall ranking as a podium (2nd, 1st, 3rd). Fewer than three players leave the other steps out. */
export function ScorePodium({ entries, onOpenProfile }: { entries: ScoreLeaderboardEntry[]; onOpenProfile?: (player: PlayerRef) => void }) {
  const order = [1, 0, 2].filter(index => entries[index]);
  return (
    <ol aria-label="Pódio do ranking geral" className="mx-auto grid max-w-xl grid-flow-col auto-cols-fr items-end gap-2 pb-1 pt-2 sm:gap-4">
      {order.map(index => {
        const entry = entries[index]!;
        const rank = index + 1;
        const tone = PODIUM_TONES[index]!;
        return (
          <li key={entry.username} className="min-w-0">
            <div {...openProfileProps({ username: entry.username, displayName: entry.display_name, avatarKey: entry.avatar_key, avatarUrl: entry.avatar_url, avatarBackgroundKey: entry.avatar_background_key, avatarFrameKey: entry.avatar_frame_key, nameStyleKey: entry.name_style_key }, `Ver perfil de ${entry.display_name}, ${rank}º lugar`, onOpenProfile)} className={cn('flex min-w-0 flex-col items-center rounded-(--ui-radius-lg) text-center', onOpenProfile && 'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand)]')}>
              <CompactProfileAvatar name={entry.display_name} avatarKey={entry.avatar_key} avatarUrl={entry.avatar_url} backgroundKey={entry.avatar_background_key} frameKey={entry.avatar_frame_key} sizeClassName={tone.avatar} balanced />
              <strong className="mt-2 block w-full min-w-0 truncate text-sm font-bold text-[var(--ui-text)]"><StyledName name={entry.display_name} styleKey={entry.name_style_key} size="sm" /></strong>
              <span className="mt-0.5 font-display text-lg leading-none tabular-nums" style={{ color: tone.color }}>{entry.points.toLocaleString('pt-BR')}<span className="ml-1 text-label font-bold text-[var(--ui-text-muted)]">pts</span></span>
              <div aria-hidden="true" className={cn('mt-2 grid w-full place-items-center rounded-t-lg border border-b-0 font-display text-4xl leading-none', tone.step)} style={{ color: tone.color, borderColor: `color-mix(in srgb, ${tone.color} 55%, transparent)`, background: `linear-gradient(180deg, color-mix(in srgb, ${tone.color} 28%, transparent), color-mix(in srgb, ${tone.color} 6%, transparent))` }}>{rank}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ProfileCareerContent({
  scorePosition,
  scorePositionLoading = false,
  competitionsCompleted,
  finishCounts,
  finishCountsByDifficulty,
  records,
  recordsLoading = false,
  achievements,
  achievementsLoading = false,
  onEditShowcase,
  dreamTeam,
  twoColumns = false,
  showcaseEmptyText = 'Fixe conquistas, recordes e cartas do Álbum para mostrar no seu perfil.',
}: {
  scorePosition: ScoreLeaderboardPosition | null;
  scorePositionLoading?: boolean;
  competitionsCompleted: number;
  finishCounts: AccountStats['finishCounts'];
  finishCountsByDifficulty: AccountStats['finishCountsByDifficulty'];
  /** The player's best records: the mural shows the ones pinned to it. */
  records: ProfileRecordEntry[];
  recordsLoading?: boolean;
  achievements?: AchievementsPayload | null;
  achievementsLoading?: boolean;
  /** Full-page desktop layout: summary on the left, mural on the right. */
  twoColumns?: boolean;
  onEditShowcase?: () => void;
  /** O Time dos Sonhos entra logo abaixo de ranking e competições. */
  dreamTeam?: ReactNode;
  showcaseEmptyText?: string;
}) {
  const [finishDifficulty, setFinishDifficulty] = useState<DifficultyFilterValue>('all');
  const finishDifficulties = useMemo(
    () => new Set(Object.keys(finishCountsByDifficulty ?? {}).filter(isRankedDifficulty)),
    [finishCountsByDifficulty],
  );
  const shownFinishCounts = finishDifficulty === 'all'
    ? finishCounts
    : finishCountsByDifficulty?.[finishDifficulty] ?? EMPTY_FINISH_COUNTS;
  return (
    <div className={twoColumns ? 'space-y-5 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-6 lg:space-y-0' : 'space-y-5'}>
      <div className="space-y-5">
      <div className="space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
        {scorePositionLoading ? <div className="space-y-2 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3"><Skeleton className="h-3 w-28" /><Skeleton className="h-8 w-16" /><Skeleton className="h-3 w-36" /></div>
          : <Metric
            label="Ranking geral"
            value={scorePosition?.position ? `#${scorePosition.position}` : '—'}
            detail={!scorePosition
              ? 'Posição indisponível no momento'
              : scorePosition.status === 'ranked'
                ? `${scorePosition.points.toLocaleString('pt-BR')} pontos`
                : scorePosition.status === 'profile_not_public'
                  ? 'Perfil fora do ranking público'
                  : 'Sem pontuação ainda'}
            tone="brand"
          />}
        <Metric label="Competições" value={competitionsCompleted} detail="registradas no total" />
      </div>
      {dreamTeam}
      <CareerFinishBreakdown
        counts={shownFinishCounts}
        filter={<DifficultyFilter label="Dificuldade das competições" includeAll value={finishDifficulty} onChange={setFinishDifficulty} available={finishDifficulties} />}
      />
      </div>
      {/* Pinned records come from the records list, so wait for both. */}
      {achievementsLoading || recordsLoading
        ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Carregando mural">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-[150px] w-full rounded-xl" />)}</div>
        : achievements ? <ShowcaseSection payload={achievements} records={records} onEdit={onEditShowcase} emptyText={showcaseEmptyText} renderRecord={record => <PersonalRecordCard category={record.category} record={record} />} /> : null}
    </div>
  );
}

/** Like / unlike another player's profile, with the running count. */
export function ProfileLikeButton({ username, initialLiked, initialCount }: { username: string; initialLiked: boolean; initialCount: number }) {
  const { likeProfile } = useAccount();
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    const next = !liked;
    // Optimistic: the heart reacts at once and rolls back if the server refuses.
    setLiked(next);
    setCount(value => Math.max(0, value + (next ? 1 : -1)));
    setBusy(true);
    try {
      const result = await likeProfile(username, next);
      setLiked(result.liked);
      setCount(result.likeCount);
    } catch {
      setLiked(!next);
      setCount(value => Math.max(0, value + (next ? -1 : 1)));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      type="button"
      intent="ghost"
      aria-pressed={liked}
      aria-label={liked ? 'Descurtir perfil' : 'Curtir perfil'}
      disabled={busy}
      onClick={() => void toggle()}
      className={cn('min-h-9 gap-1.5 rounded-full border px-3 text-xs disabled:opacity-100', liked ? 'border-rose-400/60 bg-rose-500/15 text-rose-300' : 'border-[var(--ui-line-subtle)] bg-black/40 text-[var(--ui-text-soft)]')}
    >
      <Heart size={15} aria-hidden="true" className={cn('transition-transform', liked && 'scale-110 fill-current')} />
      <span className="tabular-nums">{count}</span>
      <span className="hidden sm:inline">{liked ? 'CURTIDO' : 'CURTIR'}</span>
    </Button>
  );
}

export function FriendProfileView({ data, onViewFullscreen }: { data: PublicProfileData; onViewFullscreen: (profile: AccountProfile) => void }) {
  const { profile, records } = data;
  const coverStyle = profileCoverStyle(profile.coverKey, profile.coverUrl);

  return (
    <div className="space-y-5">
      {/* Same layout as the own profile: cover on top (actions at its corners), avatar and name below. */}
      <Panel className="relative isolate overflow-hidden" style={coverStyle} aria-label={`Perfil de ${profile.displayName}`}>
        <ProfileCoverLayer coverKey={profile.coverKey} coverUrl={profile.coverUrl} />
        <div className="relative h-[8.5rem] sm:h-40 lg:h-48">
          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
            <Button type="button" intent="ghost" onClick={() => onViewFullscreen(profile)} aria-label={`Ver perfil de ${profile.displayName} em tela cheia`} title="Ver perfil em tela cheia" className="size-10 min-h-10 w-10 justify-center border border-white/20 bg-black/55 p-0 text-white backdrop-blur-sm hover:bg-black/75">
              <Maximize2 size={16} aria-hidden="true" />
            </Button>
            <ProfileLikeButton key={profile.username} username={profile.username} initialLiked={Boolean(data.likedByViewer)} initialCount={profile.likeCount ?? 0} />
          </div>
        </div>
        <div className="relative px-4 pb-5 sm:px-6 lg:px-8 lg:pb-6">
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-end sm:gap-5 sm:text-left">
            <div className="-mt-12 shrink-0 sm:-mt-14">
              {profileAvatar(profile.avatarUrl, profile.avatarKey, profile.displayName, profile.avatarBackgroundKey, profile.avatarFrameKey, 'size-24 sm:size-28')}
            </div>
            <div className="mt-3 min-w-0 flex-1 sm:mt-0 sm:pb-1">
              <h2 className="min-w-0 truncate font-ui text-2xl font-bold text-[var(--ui-text)] sm:text-3xl"><StyledName name={profile.displayName} styleKey={profile.nameStyleKey} /></h2>
              <p className="mt-0.5 truncate text-sm text-[var(--ui-text-soft)]">@{profile.username}<span aria-hidden="true" className="mx-1.5 text-[var(--ui-text-faint)]">·</span>Desde {formatMonthYear(profile.createdAt)}</p>
            </div>
            <div className="mt-4 flex w-full items-stretch gap-2 sm:mt-0 sm:w-auto sm:pb-1">
              <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:flex-none sm:px-4">
                <Users size={15} aria-hidden="true" className="text-[var(--ui-text-muted)]" />
                <span className="text-sm font-bold tabular-nums text-[var(--ui-text)]">{data.friendCount}</span>
                <span className="text-xs text-[var(--ui-text-muted)]">{data.friendCount === 1 ? 'amigo' : 'amigos'}</span>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {data.rivalry && ((data.rivalry.standard?.matches ?? 0) > 0 || (data.rivalry.custom?.matches ?? 0) > 0) ? (
        <RivalryPanel rivalry={data.rivalry} opponentName={profile.displayName} />
      ) : null}

      <ProfileCareerContent
        scorePosition={data.scorePosition}
        competitionsCompleted={profile.stats.competitionsCompleted}
        finishCounts={profile.stats.finishCounts}
        finishCountsByDifficulty={profile.stats.finishCountsByDifficulty}
        records={records}
        achievements={data.achievements ?? null}
        showcaseEmptyText="Este jogador ainda não tem destaques."
        dreamTeam={<DreamTeamCard profile={profile} isOwn={false} />}
      />
    </div>
  );
}

export function reportNumber(report: Record<string, unknown>, key: string): number | null {
  const value = report[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export const HistoryCard = memo(function HistoryCard({ entry, onView, onFavorite, favoriteBusy }: { entry: CompetitionHistoryEntry; onView: (entry: CompetitionHistoryEntry) => void; onFavorite?: (entry: CompetitionHistoryEntry) => void; favoriteBusy?: boolean }) {
  const report = entry.report ?? {};
  const competitionPoints = entry.competition_points ?? reportNumber(report, 'competitionPoints');
  // Rows saved before stages were recorded were all scored with the full table.
  const finishStage = isCompetitionFinishStage(entry.finish_stage)
    ? entry.finish_stage
    : finishStageFromLegacyPoints(competitionPoints, entry.champion);
  const champion = Boolean(entry.champion) || finishStage === 'champion';
  const partial = report.partial === true;
  const interrupted = report.interrupted === true;
  const summaryOnly = report.snapshotArchived === true;
  const wins = reportNumber(report, 'wins');
  const draws = reportNumber(report, 'draws');
  const losses = reportNumber(report, 'losses');
  const hasRecord = wins !== null && draws !== null && losses !== null;
  const finishLabel = interrupted
    ? 'Campanha interrompida'
    : finishStage
      ? HISTORY_FINISH_LABELS[finishStage]
      : !partial && entry.mode === 'online' && entry.placement
        ? `${entry.placement}º na liga`
        : !partial && entry.placement
          ? `Terminou em ${entry.placement}º lugar`
          : partial ? 'Campanha encerrada' : 'Campanha concluída';
  // Personalizada: não tem dificuldade nem pontos, o que identifica é o modelo (ou "Regras próprias").
  const custom = entry.rules !== undefined;
  const modelLabel = custom ? (entry.rules ? presetNameFor(normalizeRuleSet(entry.rules).rules) : null) ?? 'Regras próprias' : '';
  const title = `${partial ? 'Ver resumo parcial' : 'Ver resultado final'}: ${entry.team_name}, ${finishLabel}, ${custom ? modelLabel : difficultyName(entry.difficulty_id)}, ${formatDate(entry.completed_at)}`;

  return (
    <Panel density="compact" className={cn('relative overflow-hidden p-0 transition-colors hover:border-[var(--ui-line-strong)]', champion && 'border-[color-mix(in_srgb,var(--ui-brand)_45%,var(--ui-line-subtle))]')}>
      {/* Faixa lateral: dourada para o título, neutra nas demais campanhas. */}
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1', champion ? 'bg-[var(--ui-brand)]' : 'bg-[var(--ui-line-strong)]')} />
      <PanelBody className="p-0">
        <div className="p-3 pl-4 sm:pl-5">
          <Button
            type="button"
            intent="ghost"
            aria-label={title}
            onClick={() => onView(entry)}
            className="group h-auto min-h-0 w-full min-w-0 justify-start whitespace-normal rounded-lg border-0 bg-transparent p-0 text-left normal-case font-normal tracking-normal hover:translate-y-0 hover:border-transparent hover:bg-transparent"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-2.5">
              <span className={cn('flex min-w-0 items-center gap-3', onFavorite && 'pr-10')}>
                <span className="grid size-12 shrink-0 place-items-center rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] sm:size-14">
                  <Crest crestId={entry.crest_id} name={entry.team_name} size={44} className="p-0.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-lg font-bold leading-tight text-[var(--ui-text)] sm:text-xl">{entry.team_name}</span>
                  <span className={cn('mt-0.5 flex items-center gap-1 text-sm font-bold', champion ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-soft)]')}>
                    {champion ? <Trophy size={13} aria-hidden="true" /> : null}{finishLabel}
                  </span>
                  <span className="flex items-center gap-1 text-xs tabular-nums text-[var(--ui-text-muted)]"><CalendarDays size={12} aria-hidden="true" />{formatDate(entry.completed_at)}</span>
                </span>
              </span>
              <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-[var(--ui-line-subtle)] pt-2.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={entry.mode === 'online' ? 'info' : 'default'} className="px-2 py-0.5 text-label">{entry.mode === 'online' ? 'ONLINE' : 'SOLO'}</Badge>
                  {partial ? <Badge className="px-2 py-0.5 text-label">PARCIAL</Badge> : null}
                  {summaryOnly ? <Badge className="px-2 py-0.5 text-label">RESUMO</Badge> : null}
                  {custom ? <Badge className="px-2 py-0.5 text-label">{modelLabel}</Badge> : <DifficultyBadge difficultyId={entry.difficulty_id} />}
                  {competitionPoints && !custom ? <span className="text-xs font-black tabular-nums text-[var(--ui-brand-strong)]">+{competitionPoints} pts</span> : null}
                </span>
                {hasRecord && <span className="flex items-center gap-2 text-xs font-bold tabular-nums" aria-label={`${wins} vitórias, ${draws} empates, ${losses} derrotas`}>
                  <span className="text-[var(--ui-success)]">{wins}V</span>
                  <span className="text-[var(--ui-warning)]">{draws}E</span>
                  <span className="text-[var(--ui-danger)]">{losses}D</span>
                </span>}
              </span>
            </span>
          </Button>
          {onFavorite ? <button type="button" aria-label={entry.favorite ? `Remover ${entry.team_name} dos favoritos` : `Favoritar ${entry.team_name}`} aria-pressed={!!entry.favorite} disabled={favoriteBusy} onClick={() => onFavorite(entry)} className="absolute right-1 top-1 grid size-11 place-items-center rounded-lg text-[var(--ui-brand)] hover:bg-[var(--ui-surface-2)] focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)] disabled:opacity-50"><Star size={19} fill={entry.favorite ? 'currentColor' : 'none'} aria-hidden="true" /></button> : null}
        </div>
      </PanelBody>
    </Panel>
  );
});

export const EMPTY_FINISH_COUNTS: FinishCounts = { leaguePhase: 0, playoff: 0, roundOf16: 0, quarterfinal: 0, semifinal: 0, runnerUp: 0, champion: 0 };

export function CareerFinishBreakdown({ counts, filter }: { counts: AccountStats['finishCounts']; filter?: React.ReactNode }) {
  const finishes = [
    { label: 'Vice-campeão', value: counts.runnerUp },
    { label: 'Semifinal', value: counts.semifinal },
    { label: 'Quartas de final', value: counts.quarterfinal },
    { label: 'Oitavas de final', value: counts.roundOf16 },
    { label: 'Playoff', value: counts.playoff },
    { label: 'Fase de liga', value: counts.leaguePhase },
  ];

  return (
    <section aria-label="Competições por fase" className="space-y-3">
      <SectionHeader level="section" title="Competições por fase" className="mb-0" />
      <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">Quantidade de competições encerradas em cada fase.</p>
      {filter}
      <div className="space-y-2">
        <Metric label="Campeão" value={counts.champion} tone="brand" className="p-3" />
        {/* Six fixed phases: 2, 3 or 6 per row always fill every row. */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {finishes.map(finish => <Metric key={finish.label} label={finish.label} value={finish.value} className="p-3" />)}
        </div>
      </div>
    </section>
  );
}
