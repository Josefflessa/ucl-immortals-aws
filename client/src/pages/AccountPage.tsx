import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, Lock, ChevronLeft, Palette, ChevronRight, Crown, Eye, EyeOff, Heart, Info, Layers, LogIn, LogOut, Maximize2, Pencil, Search, Shield, Sparkles, Trophy, UserPlus, Users, X } from 'lucide-react';
import { useAccount, type AccountProfile, type AccountStats, type AchievementsPayload, type CompetitionHistoryEntry, type FinishCounts, type FriendshipEntry, type ProfileRecordEntry, type PublicProfileData, type PublicRecordEntry, type RecordCardEffectiveStats, type ScoreLeaderboardEntry, type ScoreLeaderboardPosition } from '../contexts/AccountContext';
import { useGame, type AccountSection } from '../contexts/GameContext';
import AppearanceEditor from '../components/account/AppearanceEditor';
import SocialPage from '../components/social/SocialPage';
import { cardBackdropStyle, ShowcaseEditor, ShowcaseSection } from '../components/account/Achievements';
import Crest from '../components/game/Crest';
import PlayerAvatar from '../components/game/PlayerAvatar';
import PlayerCard from '../components/game/PlayerCard';
import { albumFrameOverflow } from '../components/game/AlbumLevelFrame';
import { DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY, getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import {
  COMPETITION_FINISH_STAGES,
  competitionStagePoints,
  finishStageFromLegacyPoints,
  isCompetitionFinishStage,
  isRankedDifficulty,
  RANKED_DIFFICULTY_IDS,
  type CompetitionFinishStage,
  type RankedDifficultyId,
} from '@shared/game/competitionRanking';
import { DIFFICULTY_LEVELS, getRarityColor, type Rarity } from '@shared/game/gameData';
import DifficultyEmblem from '../components/game/DifficultyEmblem';
import SelectMenu, { type SelectMenuOption } from '../components/account/SelectMenu';
import FramedAvatar from '../components/account/AvatarFrame';
import SeasonBar from '../components/account/SeasonPanel';
import { currentSeason, seasonAt, seasonLabel } from '@shared/game/seasons';
import GalleryPagination from '../components/account/GalleryPagination';
import StyledName from '../components/account/StyledName';
import ProfileAvatarImage from '../components/account/ProfileAvatarImage';
import { initials, profileAvatar, profileCardBackdrop, ProfileCoverLayer, profileCoverStyle, showAvatarFallback } from '../components/account/ProfileLook';
import ReportPage from './ReportPage';
import { cn } from '../lib/utils';
import {
  AppShell,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GameModal,
  Input,
  Metric,
  PageContainer,
  Panel,
  PanelBody,
  SectionHeader,
  Skeleton,
  StatusBanner,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  TopBar,
} from '../design-system';

const RECORD_LABELS: Record<PublicRecordEntry['category'], { label: string; description: string; icon: typeof Trophy; suffix: string }> = {
  goals: { label: 'Mais gols', description: 'Mais gols marcados por um jogador em uma competição.', icon: Trophy, suffix: 'gols' },
  assists: { label: 'Mais assistências', description: 'Mais assistências dadas por um jogador em uma competição.', icon: Sparkles, suffix: 'assist.' },
  saves: { label: 'Mais defesas', description: 'Mais defesas feitas por um goleiro em uma competição.', icon: Shield, suffix: 'defesas' },
  effective_overall: { label: 'Maior geral efetivo', description: 'Maior geral efetivo de um jogador ao fim de uma competição.', icon: Crown, suffix: 'GERAL' },
};
const RECORD_CATEGORY_ORDER: PublicRecordEntry['category'][] = ['goals', 'assists', 'saves', 'effective_overall'];
const RANKING_TAB_LABELS: Record<RankingTab, string> = {
  overall: 'RANKING GERAL',
  records: 'RECORDES',
};
const RECORD_RANKING_TAB_LABELS: Record<PublicRecordEntry['category'], string> = {
  goals: 'GOLS',
  assists: 'ASSISTÊNCIAS',
  saves: 'DEFESAS',
  effective_overall: 'GERAL EFETIVO',
};
const RECORD_RANKING_TAB_COMPACT_LABELS: Record<PublicRecordEntry['category'], string> = {
  goals: 'GOLS',
  assists: 'ASSIST.',
  saves: 'DEFESAS',
  effective_overall: 'GERAL',
};
const STAGE_SHORT_LABELS: Record<CompetitionFinishStage, string> = {
  champion: 'Campeão',
  runnerUp: 'Vice',
  semifinalist: 'Semifinal',
  quarterfinalist: 'Quartas',
  roundOf16: 'Oitavas',
  playoff: 'Playoff',
  leaguePhase: 'Fase de liga',
};
const HISTORY_FINISH_LABELS: Record<CompetitionFinishStage, string> = {
  champion: 'Campeão',
  runnerUp: 'Vice-campeão',
  semifinalist: 'Encerrou na semifinal',
  quarterfinalist: 'Encerrou nas quartas de final',
  roundOf16: 'Encerrou nas oitavas de final',
  playoff: 'Encerrou no playoff',
  leaguePhase: 'Encerrou na fase de liga',
};
function difficultyName(id: string | null | undefined): string {
  return DIFFICULTY_LEVELS.find(level => level.id === id)?.name ?? 'Dificuldade desconhecida';
}
function difficultyColor(id: string | null | undefined): string {
  return isRankedDifficulty(id) ? getRarityColor(id as Rarity) : 'var(--ui-text-muted)';
}
type DifficultyFilterValue = RankedDifficultyId | 'all';
type RankingTab = 'overall' | 'records';
const AUTH_USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/i;
const AUTH_PASSWORD_MIN_LENGTH = 8;



function formatMonthYear(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' }).format(new Date(timestamp)).replace(/\.? de /, ' ');
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(timestamp));
}

const RECORD_CARD_SCALE = 0.55;

function RecordPlayerCardVisual({ player, playerId, photoUrl, name, effectiveStats }: {
  player: PublicRecordEntry['player_card'];
  playerId: string;
  photoUrl: string | null;
  name: string;
  effectiveStats?: RecordCardEffectiveStats | null;
}) {
  if (player) {
    // An evolved card's album frame grows past the card: leave that room so it never touches the record's border.
    const reach = albumFrameOverflow(player.competitionAlbumLevel, player.id);
    const [width, height] = [200 * RECORD_CARD_SCALE, 324 * RECORD_CARD_SCALE];
    return (
      <div className="shrink-0" style={{ margin: `${Math.round(reach.top * height)}px ${Math.round(reach.right * width)}px ${Math.round(reach.bottom * height)}px ${Math.round(reach.left * width)}px` }}>
        <PlayerCard player={player} effectiveStats={effectiveStats ?? undefined} scale={RECORD_CARD_SCALE} lite />
      </div>
    );
  }
  return <div className="flex h-[178px] w-[110px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface)] p-2 text-center">
    <PlayerAvatar playerId={playerId} photoUrl={photoUrl ?? undefined} size={64} rounded="rounded-lg" ring={false} fallback={<Trophy size={20} aria-hidden="true" className="text-[var(--ui-text-muted)]" />} />
    <span className="text-label font-semibold leading-tight text-[var(--ui-text-muted)]">Carta final indisponível</span>
    <span className="max-w-full truncate text-label text-[var(--ui-text-faint)]">{name}</span>
  </div>;
}

function RecordCard({ record, rank }: { record: PublicRecordEntry; rank: number }) {
  const meta = RECORD_LABELS[record.category];
  const rankPosition = record.rank_position ?? rank;
  return (
    <article className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 sm:gap-4 sm:p-4" style={cardBackdropStyle(record.player_card, 'left')}>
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
}

function CompactProfileAvatar({ name, avatarKey, avatarUrl, backgroundKey = DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY, frameKey, sizeClassName }: { name: string; avatarKey: string; avatarUrl?: string | null; backgroundKey?: string; frameKey?: string | null; sizeClassName?: string }) {
  const playerPortrait = avatarKey.startsWith('player:');
  return (
    <FramedAvatar frameKey={frameKey}><div role="img" aria-label={`Foto de ${name}`} className={cn('relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ui-line-strong)] font-bold text-[var(--ui-text)]', sizeClassName)} style={getFrameAvatarBackgroundStyle(frameKey)}>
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
}

/** Difficulty picker: a button showing the current choice that opens the list of options. */
function DifficultyFilter({ value, onChange, includeAll = false, label, available }: {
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

function DifficultyBadge({ difficultyId }: { difficultyId: string | null | undefined }) {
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
function PersonalRecordCard({ category, record }: { category: PublicRecordEntry['category']; record: ProfileRecordEntry | undefined }) {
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
function ScoreCard({ entry, rank }: { entry: ScoreLeaderboardEntry; rank: number }) {
  const rankTone = rank === 1
    ? 'border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)]'
    : rank === 2
      ? 'border-[var(--rarity-silver)]/35 bg-[var(--rarity-silver)]/10'
      : rank === 3
        ? 'border-[var(--rarity-bronze)]/40 bg-[var(--rarity-bronze)]/10'
        : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)]';

  return (
    <article className={cn('relative isolate flex min-w-0 items-center gap-2.5 overflow-hidden rounded-(--ui-radius-lg) border p-3 sm:gap-4 sm:p-4', rankTone)} style={profileCardBackdrop(entry.cover_key, entry.cover_url)}>
      {entry.cover_key ? <ProfileCoverLayer coverKey={entry.cover_key} coverUrl={entry.cover_url} /> : null}
      <div aria-label={`Posição ${rank}`} className="flex w-14 shrink-0 items-center justify-center">
        {rank <= 3
          ? <span className="relative grid size-14 shrink-0 place-items-center">
              <img src={`/achievements/medal-${rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze'}.webp`} alt="" className="size-14 object-contain" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid translate-y-[2px] place-items-center font-display text-title tabular-nums" style={{ color: rank === 1 ? 'var(--rarity-gold)' : rank === 2 ? 'var(--rarity-silver)' : 'var(--rarity-bronze)' }}>{rank}</span>
            </span>
          : <span className="font-display text-title tabular-nums text-[var(--ui-text-muted)]">{rank}</span>}
      </div>
      <CompactProfileAvatar name={entry.display_name} avatarKey={entry.avatar_key} avatarUrl={entry.avatar_url} backgroundKey={entry.avatar_background_key} frameKey={entry.avatar_frame_key} sizeClassName="size-16" />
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
}

function ProfileCareerContent({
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
        <Metric label="Competições" value={competitionsCompleted} detail="concluídas no total" />
      </div>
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
function ProfileLikeButton({ username, initialLiked, initialCount }: { username: string; initialLiked: boolean; initialCount: number }) {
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

function FriendProfileView({ data, onViewFullscreen }: { data: PublicProfileData; onViewFullscreen: (profile: AccountProfile) => void }) {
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

      <ProfileCareerContent
        scorePosition={data.scorePosition}
        competitionsCompleted={profile.stats.competitionsCompleted}
        finishCounts={profile.stats.finishCounts}
        finishCountsByDifficulty={profile.stats.finishCountsByDifficulty}
        records={records}
        achievements={data.achievements ?? null}
        showcaseEmptyText="Este jogador ainda não tem destaques."
      />
    </div>
  );
}

function reportNumber(report: Record<string, unknown>, key: string): number | null {
  const value = report[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function HistoryCard({ entry, onView }: { entry: CompetitionHistoryEntry; onView: (entry: CompetitionHistoryEntry) => void }) {
  const report = entry.report ?? {};
  const competitionPoints = entry.competition_points ?? reportNumber(report, 'competitionPoints');
  // Rows saved before stages were recorded were all scored with the full table.
  const finishStage = isCompetitionFinishStage(entry.finish_stage)
    ? entry.finish_stage
    : finishStageFromLegacyPoints(competitionPoints, entry.champion);
  const champion = Boolean(entry.champion) || finishStage === 'champion';
  const partial = report.partial === true;
  const hasFinishStage = finishStage !== null;
  const summaryOnly = report.snapshotArchived === true;
  const finishLabel = finishStage
    ? HISTORY_FINISH_LABELS[finishStage]
    : !partial && entry.mode === 'online' && entry.placement
      ? `${entry.placement}º na liga`
      : !partial && entry.placement
        ? `Terminou em ${entry.placement}º lugar`
        : partial ? 'Campanha encerrada' : 'Campanha concluída';
  const title = `${partial ? 'Ver resumo parcial' : 'Ver resultado final'}: ${entry.team_name}, ${finishLabel}, ${difficultyName(entry.difficulty_id)}, ${formatDate(entry.completed_at)}`;

  return (
    <Panel density="compact" className="overflow-hidden p-0 transition-colors hover:border-[var(--ui-line-strong)]">
      <PanelBody className="p-0">
        <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
          <Button
            type="button"
            intent="ghost"
            aria-label={title}
            onClick={() => onView(entry)}
            className="group h-auto min-h-0 min-w-0 flex-1 justify-start whitespace-normal rounded-lg border-0 bg-transparent p-0 text-left normal-case font-normal tracking-normal hover:translate-y-0 hover:border-transparent hover:bg-transparent"
          >
            <span className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              <span className="grid size-[68px] shrink-0 place-items-center rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] shadow-sm">
                <Crest crestId={entry.crest_id} name={entry.team_name} size={64} className="p-1" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-start gap-2">
                  <span className="min-w-0 truncate font-display text-xl font-bold leading-tight text-[var(--ui-text)] sm:text-2xl">{entry.team_name}</span>
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <Badge tone={champion ? 'brand' : 'default'} className="px-2 py-1 text-label">{finishLabel}</Badge>
                  {partial ? <Badge className="px-2 py-1 text-label">PARCIAL</Badge> : null}
                  {summaryOnly ? <Badge className="px-2 py-1 text-label">RESUMO</Badge> : null}
                </span>
                {/* Difficulty always on its own line, with the points right after it. */}
                <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <DifficultyBadge difficultyId={entry.difficulty_id} />
                  {competitionPoints ? <span className="text-xs font-bold tabular-nums text-[var(--ui-brand-strong)]">+{competitionPoints} pts</span> : null}
                </span>
                <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-xs tabular-nums text-[var(--ui-text-muted)]">
                  <CalendarDays size={13} aria-hidden="true" />
                  {formatDate(entry.completed_at)}
                </span>
                {entry.mode === 'online' && hasFinishStage && entry.placement && !partial ? (
                  <span className="mt-2 block border-t border-[var(--ui-line-subtle)] pt-2 text-xs text-[var(--ui-text-muted)]">Classificação na liga: <strong className="text-[var(--ui-text)]">{entry.placement}º lugar</strong></span>
                ) : null}
              </span>
            </span>
            <ChevronRight size={18} aria-hidden="true" className="shrink-0 self-center text-[var(--ui-text-faint)] transition-transform group-hover:translate-x-0.5" />
          </Button>
        </div>
      </PanelBody>
    </Panel>
  );
}

const EMPTY_FINISH_COUNTS: FinishCounts = { leaguePhase: 0, playoff: 0, roundOf16: 0, quarterfinal: 0, semifinal: 0, runnerUp: 0, champion: 0 };

function CareerFinishBreakdown({ counts, filter }: { counts: AccountStats['finishCounts']; filter?: React.ReactNode }) {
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

export default function AccountPage() {
  const { state, dispatch } = useGame();
  const { account, loading, refreshProfileIfStale, login, logout, register, updateProfile, getOwnAchievements, peekOwnAchievements, updateShowcase, peekFriends, getHistory, peekHistory, getRecords, peekRecords, getOwnRecordHighlights, peekOwnRecordHighlights, getScoreLeaderboard, peekScoreLeaderboard, getSeasonStanding, getScoreLeaderboardPosition, peekScoreLeaderboardPosition, getPublicProfile, getFriends, sendFriendRequest, updateFriendship } = useAccount();
  const tab: AccountSection = state.accountSection;
  const accountId = account?.id ?? null;
  const [history, setHistory] = useState<CompetitionHistoryEntry[]>(() => peekHistory(1)?.history ?? []);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyTotalPages, setHistoryTotalPages] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<CompetitionHistoryEntry | null>(null);
  useEffect(() => {
    if (tab !== 'history') setSelectedHistory(null);
  }, [tab]);
  const [records, setRecords] = useState<PublicRecordEntry[]>(() => peekRecords({ difficulty: 'immortal' }) ?? []);
  const [scoreRanking, setScoreRanking] = useState<ScoreLeaderboardEntry[]>(() => peekScoreLeaderboard(null) ?? []);
  const [scorePosition, setScorePosition] = useState<ScoreLeaderboardPosition | null>(() => peekScoreLeaderboardPosition());
  const [ownRecords, setOwnRecords] = useState<ProfileRecordEntry[]>(() => peekOwnRecordHighlights() ?? []);
  const [ownRecordsError, setOwnRecordsError] = useState('');
  const [ownAchievements, setOwnAchievements] = useState<AchievementsPayload | null>(() => peekOwnAchievements());
  const [ownAchievementsLoading, setOwnAchievementsLoading] = useState(false);
  const [showcaseEditorOpen, setShowcaseEditorOpen] = useState(false);
  const [friends, setFriends] = useState<FriendshipEntry[]>(() => peekFriends() ?? []);
  const reloadFriends = useCallback(async () => { setFriends(await getFriends()); }, [getFriends]);
  const [friendProfileUsername, setFriendProfileUsername] = useState<string | null>(null);
  const [friendProfileData, setFriendProfileData] = useState<PublicProfileData | null>(null);
  const [friendProfileLoading, setFriendProfileLoading] = useState(false);
  const [friendProfileError, setFriendProfileError] = useState('');
  const [rankingTab, setRankingTab] = useState<RankingTab>('overall');
  const [recordRankingTab, setRecordRankingTab] = useState<PublicRecordEntry['category']>('goals');
  const [recordsDifficulty, setRecordsDifficulty] = useState<RankedDifficultyId>('immortal');
  // Rankings and records are always read per season (no all-time view).
  const [rankingSeason, setRankingSeason] = useState(() => currentSeason());
  const [seasonStanding, setSeasonStanding] = useState<ScoreLeaderboardPosition | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [scoreLoading, setScoreLoading] = useState(false);
  const [scorePositionLoading, setScorePositionLoading] = useState(false);
  const [ownRecordsLoading, setOwnRecordsLoading] = useState(false);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [pointsInfoOpen, setPointsInfoOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const handleLogout = async () => {
    setLogoutBusy(true);
    setLogoutError('');
    try {
      await logout();
      dispatch({ type: 'SET_PHASE', phase: 'menu' });
    } catch {
      setLogoutError('Não foi possível sair da conta. Tente novamente.');
    } finally {
      setLogoutBusy(false);
    }
  };
  const friendProfileRequestId = useRef(0);
  const [profilePreviewProfile, setProfilePreviewProfile] = useState<AccountProfile | null>(null);
  const profilePreviewOpenRef = useRef(false);
  const profilePreviewOwnsFullscreen = useRef(false);
  const releaseProfileFullscreen = useCallback(() => {
    if (!profilePreviewOwnsFullscreen.current) return;
    profilePreviewOwnsFullscreen.current = false;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  const openProfilePreview = (profile: AccountProfile) => {
    profilePreviewOpenRef.current = true;
    setProfilePreviewProfile(profile);
    if (!document.fullscreenEnabled || document.fullscreenElement) return;
    void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      profilePreviewOwnsFullscreen.current = true;
      if (!profilePreviewOpenRef.current) {
        releaseProfileFullscreen();
      }
    }).catch(() => {});
  };
  const changeProfilePreview = (open: boolean) => {
    profilePreviewOpenRef.current = open;
    if (!open) {
      setProfilePreviewProfile(null);
      releaseProfileFullscreen();
    }
  };
  useEffect(() => () => releaseProfileFullscreen(), [releaseProfileFullscreen]);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [nameEditorOpen, setNameEditorOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authSubmitted, setAuthSubmitted] = useState(false);
  const [authForm, setAuthForm] = useState({ username: '', displayName: '', password: '', confirmPassword: '' });

  useEffect(() => {
    setError('');
    setNotice('');
    let active = true;
    let friendsRefreshTimer: number | undefined;
    if (tab === 'history' && accountId) {
      const cached = peekHistory(historyPage);
      if (cached) {
        setHistory(cached.history);
        setHistoryTotal(cached.total);
        setHistoryTotalPages(cached.totalPages);
      }
      setHistoryLoading(!cached);
      void getHistory(historyPage)
        .then(result => {
          if (!active) return;
          setHistory(result.history);
          setHistoryTotal(result.total);
          setHistoryTotalPages(result.totalPages);
          if (result.page !== historyPage) setHistoryPage(result.page);
        })
        .catch(err => { if (active) setError(err.message); })
        .finally(() => { if (active) setHistoryLoading(false); });
    }
    if (tab === 'profile' && accountId) {
      void refreshProfileIfStale().then(refreshed => {
        if (active && !refreshed) setError('Não foi possível atualizar os dados do perfil. Tente abrir esta aba novamente.');
      });
      const cachedPosition = peekScoreLeaderboardPosition();
      if (cachedPosition) setScorePosition(cachedPosition);
      setScorePositionLoading(!cachedPosition);
      void getScoreLeaderboardPosition().then(setScorePosition).catch(err => setError(err.message)).finally(() => setScorePositionLoading(false));
      const cachedRecords = peekOwnRecordHighlights();
      if (cachedRecords) setOwnRecords(cachedRecords);
      setOwnRecordsError('');
      setOwnRecordsLoading(!cachedRecords);
      void getOwnRecordHighlights().then(setOwnRecords).catch(err => setOwnRecordsError(err instanceof Error ? err.message : 'Não foi possível carregar seus recordes.')).finally(() => setOwnRecordsLoading(false));
      const cachedAchievements = peekOwnAchievements();
      if (cachedAchievements) setOwnAchievements(cachedAchievements);
      setOwnAchievementsLoading(!cachedAchievements);
      void getOwnAchievements()
        .then(payload => { if (active) setOwnAchievements(payload); })
        // The rest of the profile still works without achievements.
        .catch(err => { if (active) { if (!cachedAchievements) setOwnAchievements(null); console.error('[account] conquistas indisponíveis:', err); } })
        .finally(() => { if (active) setOwnAchievementsLoading(false); });
    }

    if (tab === 'friends' && accountId) {
      const cachedFriends = peekFriends();
      if (cachedFriends) setFriends(cachedFriends);
      setFriendsLoading(!cachedFriends);
      void getFriends().then(rows => { if (active) setFriends(rows); }).catch(err => { if (active) setError(err.message); }).finally(() => { if (active) setFriendsLoading(false); });
      friendsRefreshTimer = window.setInterval(() => {
        void getFriends().then(rows => { if (active) setFriends(rows); }).catch(() => {});
      }, 8000);
    }
    return () => { active = false; if (friendsRefreshTimer !== undefined) window.clearInterval(friendsRefreshTimer); };
  }, [tab, accountId, historyPage, getHistory, peekHistory, peekFriends, getOwnRecordHighlights, peekOwnRecordHighlights, getOwnAchievements, peekOwnAchievements, getScoreLeaderboardPosition, peekScoreLeaderboardPosition, getFriends, refreshProfileIfStale]);

  // Rankings reload on their own filter, without refetching the other lists.
  useEffect(() => {
    if (tab !== 'records') return;
    let active = true;
    const cached = peekScoreLeaderboard(null, rankingSeason);
    setScoreRanking(cached ?? []);
    setScoreLoading(!cached);
    // One overall ranking per season: points from every difficulty add up.
    void getScoreLeaderboard(null, rankingSeason)
      .then(ranking => { if (active) setScoreRanking(ranking); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setScoreLoading(false); });
    setSeasonStanding(null);
    if (accountId) {
      void getSeasonStanding(rankingSeason)
        .then(standing => { if (active) setSeasonStanding(standing); })
        .catch(() => { /* the ranking still works without the viewer's position */ });
    }
    return () => { active = false; };
  }, [tab, rankingSeason, accountId, getScoreLeaderboard, peekScoreLeaderboard, getSeasonStanding]);

  useEffect(() => {
    if (tab !== 'records') return;
    let active = true;
    const cached = peekRecords({ difficulty: recordsDifficulty, season: rankingSeason });
    setRecords(cached ?? []);
    setLeaderboardLoading(!cached);
    void getRecords({ difficulty: recordsDifficulty, season: rankingSeason })
      .then(list => { if (active) setRecords(list); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLeaderboardLoading(false); });
    return () => { active = false; };
  }, [tab, recordsDifficulty, rankingSeason, getRecords, peekRecords]);

  const authUsernameError = authSubmitted
    ? !authForm.username.trim()
      ? 'Informe seu nome de usuário.'
      : !AUTH_USERNAME_RE.test(authForm.username.trim())
        ? 'Use de 3 a 24 letras, números, ponto, hífen ou sublinhado; comece com letra ou número.'
        : ''
    : '';
  const authPasswordError = authSubmitted
    ? !authForm.password
      ? 'Informe sua senha.'
      : authMode === 'register' && authForm.password.length < AUTH_PASSWORD_MIN_LENGTH
        ? `A senha precisa ter pelo menos ${AUTH_PASSWORD_MIN_LENGTH} caracteres.`
        : ''
    : '';
  const authConfirmPasswordError = authSubmitted && authMode === 'register'
    ? !authForm.confirmPassword
      ? 'Confirme sua senha.'
      : authForm.confirmPassword !== authForm.password
        ? 'As senhas não coincidem.'
        : ''
    : '';
  const submitAuth = async () => {
    setAuthSubmitted(true);
    setError('');
    setNotice('');
    const usernameIsValid = AUTH_USERNAME_RE.test(authForm.username.trim());
    const passwordIsValid = Boolean(authForm.password) && (authMode !== 'register' || authForm.password.length >= AUTH_PASSWORD_MIN_LENGTH);
    const confirmationIsValid = authMode !== 'register' || (Boolean(authForm.confirmPassword) && authForm.confirmPassword === authForm.password);
    if (!usernameIsValid || !passwordIsValid || !confirmationIsValid) return;

    setBusy(true);
    try {
      if (authMode === 'login') {
        await login(authForm.username.trim(), authForm.password);
        dispatch({ type: 'SET_PHASE', phase: 'menu' });
        return;
      }
      if (authMode === 'register') {
        await register(authForm.username.trim(), authForm.password, authForm.displayName.trim());
        setAuthMode('login');
        setAuthSubmitted(false);
        setAuthForm(form => ({ ...form, password: '', confirmPassword: '' }));
        setShowPassword(false);
        setShowConfirmPassword(false);
        setNotice('Conta criada. Agora entre com seu nome de usuário e senha.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir essa ação.');
    } finally {
      setBusy(false);
    }
  };

  const openNameEditor = () => {
    if (!account) return;
    setNameDraft(account.displayName);
    setNameError('');
    setNameEditorOpen(true);
  };

  const saveDisplayName = async () => {
    const displayName = nameDraft.trim();
    if (!displayName) {
      setNameError('Informe um nome de exibição.');
      return;
    }
    setNameBusy(true);
    setNameError('');
    try {
      await updateProfile({ displayName });
      setNotice('Nome atualizado.');
      setNameEditorOpen(false);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Não foi possível atualizar o nome.');
    } finally {
      setNameBusy(false);
    }
  };

  const viewFriendProfile = async (username: string) => {
    const requestId = ++friendProfileRequestId.current;
    setFriendProfileUsername(username);
    setFriendProfileData(null);
    setFriendProfileError('');
    setFriendProfileLoading(true);
    try {
      const data = await getPublicProfile(username);
      if (friendProfileRequestId.current === requestId) setFriendProfileData(data);
    } catch (err) {
      if (friendProfileRequestId.current === requestId) {
        setFriendProfileError(err instanceof Error && err.message === 'profile_private'
          ? 'Este perfil não está disponível para você.'
          : err instanceof Error ? err.message : 'Não foi possível carregar este perfil.');
      }
    } finally {
      if (friendProfileRequestId.current === requestId) setFriendProfileLoading(false);
    }
  };

  const closeFriendProfile = () => {
    friendProfileRequestId.current += 1;
    setFriendProfileUsername(null);
    setFriendProfileData(null);
    setFriendProfileError('');
    setFriendProfileLoading(false);
  };

  if (loading) {
    return <AppShell>{account ? null : <TopBar title="UCL IMMORTALS" />}<PageContainer narrow className="space-y-4 py-8"><Skeleton className="h-40 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-64 w-full" /></PageContainer></AppShell>;
  }

  if (!account) {
    return (
      <AppShell>
        <TopBar title="UCL IMMORTALS" />
        <PageContainer narrow className="flex min-h-[calc(100dvh-64px)] items-center justify-center py-6 sm:py-8">
          <div className="mx-auto w-full max-w-lg">
            <Panel className="w-full overflow-hidden border-[var(--ui-line-strong)] shadow-[0_24px_70px_rgba(0,0,0,.3)]">
              <PanelBody className="space-y-5 p-4 sm:p-7">
                <div role="group" aria-label="Acesso à conta" className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-1">
                  {(['login', 'register'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={authMode === mode}
                      disabled={busy}
                      onClick={() => {
                        setAuthMode(mode);
                        setAuthSubmitted(false);
                        setAuthForm(form => ({ ...form, password: '', confirmPassword: '' }));
                        setShowPassword(false);
                        setShowConfirmPassword(false);
                        setError('');
                        setNotice('');
                      }}
                      className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]', authMode === mode ? 'bg-[var(--ui-surface-2)] text-[var(--ui-brand-strong)] shadow-sm' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}
                    >
                      {mode === 'login' ? <LogIn size={15} aria-hidden="true" /> : <UserPlus size={15} aria-hidden="true" />}
                      {mode === 'login' ? 'Entrar' : 'Criar conta'}
                    </button>
                  ))}
                </div>

                <div>
                  <h2 className="font-display text-xl text-[var(--ui-text)]">{authMode === 'login' ? 'Bem-vindo de volta' : 'Seus dados de acesso'}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">
                    {authMode === 'login' ? 'Use o nome de usuário e a senha cadastrados.' : 'Escolha um nome de usuário e uma senha para proteger sua conta.'}
                  </p>
                </div>

                {notice ? <StatusBanner tone="success" title="Cadastro concluído">{notice}</StatusBanner> : null}
                {error ? <StatusBanner tone="danger" title="Não foi possível acessar a conta">{error}</StatusBanner> : null}

                <form noValidate className="space-y-4" onSubmit={event => { event.preventDefault(); void submitAuth(); }}>
                  <label htmlFor="account-username" className="block space-y-2">
                    <span className="ui-kicker">NOME DE USUÁRIO</span>
                    <Input
                      id="account-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={authForm.username}
                      maxLength={24}
                      placeholder="ex.: treinador01"
                      aria-invalid={Boolean(authUsernameError)}
                      aria-describedby={authUsernameError ? 'account-username-error' : authMode === 'register' ? 'account-username-help' : undefined}
                      onChange={event => { setAuthForm(form => ({ ...form, username: event.target.value })); setError(''); setNotice(''); }}
                    />
                    {authUsernameError ? <span id="account-username-error" className="block text-xs text-[var(--ui-danger)]" role="alert">{authUsernameError}</span>
                      : authMode === 'register' ? <span id="account-username-help" className="block text-xs text-[var(--ui-text-faint)]">3–24 caracteres: letras, números, ponto, hífen ou sublinhado.</span> : null}
                  </label>

                  {authMode === 'register' ? <label htmlFor="account-display-name" className="block space-y-2">
                    <span className="ui-kicker">NOME DE EXIBIÇÃO <span className="normal-case tracking-normal text-[var(--ui-text-faint)]">· opcional</span></span>
                    <Input
                      id="account-display-name"
                      name="nickname"
                      autoComplete="nickname"
                      value={authForm.displayName}
                      maxLength={40}
                      placeholder="Como você quer aparecer no jogo"
                      onChange={event => { setAuthForm(form => ({ ...form, displayName: event.target.value })); setError(''); setNotice(''); }}
                    />
                    <span className="block text-xs text-[var(--ui-text-faint)]">Se deixar em branco, usaremos seu nome de usuário. Você pode mudar depois.</span>
                  </label> : null}

                  <label htmlFor="account-password" className="block space-y-2">
                    <span className="ui-kicker">SENHA</span>
                    <span className="relative block">
                      <Input
                        id="account-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        required
                        minLength={authMode === 'register' ? AUTH_PASSWORD_MIN_LENGTH : undefined}
                        value={authForm.password}
                        placeholder={authMode === 'register' ? 'Pelo menos 8 caracteres' : 'Sua senha'}
                        aria-invalid={Boolean(authPasswordError)}
                        aria-describedby={authPasswordError ? 'account-password-error' : authMode === 'register' ? 'account-password-help' : undefined}
                        onChange={event => { setAuthForm(form => ({ ...form, password: event.target.value })); setError(''); setNotice(''); }}
                        className="pr-12"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        aria-pressed={showPassword}
                        title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => setShowPassword(value => !value)}
                        className="absolute right-2 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]"
                      >
                        {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                      </button>
                    </span>
                    {authPasswordError ? <span id="account-password-error" className="block text-xs text-[var(--ui-danger)]" role="alert">{authPasswordError}</span>
                      : authMode === 'register' ? <span id="account-password-help" className={cn('flex items-center gap-1.5 text-xs', authForm.password.length >= AUTH_PASSWORD_MIN_LENGTH ? 'text-[var(--ui-success)]' : 'text-[var(--ui-text-faint)]')}><Check size={13} aria-hidden="true" /> Use pelo menos {AUTH_PASSWORD_MIN_LENGTH} caracteres.</span> : null}
                  </label>

                  {authMode === 'register' ? <label htmlFor="account-password-confirm" className="block space-y-2">
                    <span className="ui-kicker">CONFIRMAR SENHA</span>
                    <span className="relative block">
                      <Input
                        id="account-password-confirm"
                        name="password-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={authForm.confirmPassword}
                        placeholder="Digite a senha novamente"
                        aria-invalid={Boolean(authConfirmPasswordError)}
                        aria-describedby={authConfirmPasswordError ? 'account-password-confirm-error' : undefined}
                        onChange={event => { setAuthForm(form => ({ ...form, confirmPassword: event.target.value })); setError(''); setNotice(''); }}
                        className="pr-12"
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPassword ? 'Ocultar confirmação da senha' : 'Mostrar confirmação da senha'}
                        aria-pressed={showConfirmPassword}
                        title={showConfirmPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => setShowConfirmPassword(value => !value)}
                        className="absolute right-2 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]"
                      >
                        {showConfirmPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                      </button>
                    </span>
                    {authConfirmPasswordError ? <span id="account-password-confirm-error" className="block text-xs text-[var(--ui-danger)]" role="alert">{authConfirmPasswordError}</span>
                      : authForm.confirmPassword && authForm.confirmPassword === authForm.password ? <span className="flex items-center gap-1.5 text-xs text-[var(--ui-success)]"><Check size={13} aria-hidden="true" /> As senhas conferem.</span> : null}
                  </label> : null}

                  <Button type="submit" intent="primary" size="large" className="w-full" loading={busy}>
                    <span className="inline-flex items-center justify-center gap-2">{authMode === 'login' ? <LogIn size={18} aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}{authMode === 'login' ? 'ENTRAR NA CONTA' : 'CRIAR MINHA CONTA'}</span>
                  </Button>
                </form>

                {authMode === 'register' ? <div className="flex gap-2.5 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 text-xs leading-relaxed text-[var(--ui-text-muted)]">
                  <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--ui-brand-strong)]" />
                  <p>As contas usam nome de usuário e senha. Não há recuperação automática de senha; guarde seus dados de acesso com segurança.</p>
                </div> : null}

                <div className="border-t border-[var(--ui-line-subtle)] pt-4">
                  <Button type="button" intent="ghost" disabled={busy} className="w-full" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'menu' })}>Continuar como convidado</Button>
                  <p className="mt-2 text-center text-caption leading-relaxed text-[var(--ui-text-faint)]">O modo convidado continua disponível sem criar uma conta.</p>
                </div>
              </PanelBody>
            </Panel>
          </div>
        </PageContainer>
      </AppShell>
    );
  }

  if (tab === 'history' && selectedHistory) {
    return <ReportPage
      key={selectedHistory.id}
      historyEntry={selectedHistory}
    hideTopBar
      onHistoryBack={() => {
        setSelectedHistory(null);
        window.scrollTo(0, 0);
      }}
    />;
  }

  const pendingIncoming = friends.filter(friend => friend.status === 'pending' && friend.addressee_id === account.id);
  const acceptedFriends = friends.filter(friend => friend.status === 'accepted');
  const pendingOutgoing = friends.filter(friend => friend.status === 'pending' && friend.requester_id === account.id);
  const coverStyle = profileCoverStyle(account.coverKey, account.coverUrl);
  const historyStart = historyTotal > 0 ? (historyPage - 1) * 10 + 1 : 0;
  const historyEnd = Math.min(historyPage * 10, historyTotal);

  return (
    <AppShell>
      <PageContainer wide className="space-y-5 py-5 pb-28 sm:py-8 sm:pb-28 xl:pb-10">
        {logoutError ? <StatusBanner tone="danger" title="Não foi possível sair">{logoutError}</StatusBanner> : null}
        {tab === 'profile' ? <Panel className="relative isolate overflow-hidden" style={coverStyle}>
          {/* The cover fills the whole card; it darkens towards the bottom, where the name and numbers sit. */}
          <ProfileCoverLayer coverKey={account.coverKey} coverUrl={account.coverUrl} />
          <div className="relative h-[8.5rem] sm:h-40 lg:h-48">
            <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
              <Button type="button" intent="ghost" onClick={() => openProfilePreview(account)} aria-label="Visualizar perfil em tela cheia" title="Visualizar perfil em tela cheia" className="size-10 min-h-10 w-10 justify-center border border-white/20 bg-black/55 p-0 text-white backdrop-blur-sm hover:bg-black/75">
                <Maximize2 size={16} aria-hidden="true" />
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" intent="ghost" onClick={() => setAppearanceOpen(true)} className="min-h-10 border border-white/20 bg-black/55 px-3.5 text-xs text-white backdrop-blur-sm hover:bg-black/75">
                  <Palette size={15} aria-hidden="true" /> PERSONALIZAR
                </Button>
                <Button type="button" intent="ghost" loading={logoutBusy} onClick={() => setLogoutConfirmOpen(true)} aria-label="Sair da conta" title="Sair da conta" className="size-10 min-h-10 w-10 justify-center border border-red-300/30 bg-black/55 p-0 text-red-200 backdrop-blur-sm hover:bg-red-950/70 sm:w-auto sm:px-3.5">
                  {!logoutBusy ? <LogOut size={15} aria-hidden="true" /> : null}<span className="hidden text-xs sm:inline">SAIR</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Who: the avatar, the name and the numbers. Centred on phones. */}
          <div className="relative px-4 pb-5 sm:px-6 lg:px-8 lg:pb-6">
            <div className="flex flex-col items-center text-center sm:flex-row sm:items-end sm:gap-5 sm:text-left">
              <div className="-mt-12 shrink-0 sm:-mt-14">
                {profileAvatar(account.avatarUrl, account.avatarKey, account.displayName, account.avatarBackgroundKey, account.avatarFrameKey, 'size-24 sm:size-28')}
              </div>
              <div className="mt-3 min-w-0 flex-1 sm:mt-0 sm:pb-1">
                <div className="flex min-w-0 items-center justify-center gap-1 sm:justify-start">
                  <h1 className="min-w-0 truncate font-ui text-2xl font-bold text-[var(--ui-text)] sm:text-3xl"><StyledName name={account.displayName} styleKey={account.nameStyleKey} /></h1>
                  <Button type="button" intent="ghost" aria-label="Editar nome de exibição" title="Editar nome de exibição" onClick={openNameEditor} className="size-9 min-h-9 shrink-0 rounded-full px-0 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"><Pencil size={14} aria-hidden="true" /></Button>
                </div>
                <p className="mt-0.5 truncate text-sm text-[var(--ui-text-soft)]">@{account.username}<span aria-hidden="true" className="mx-1.5 text-[var(--ui-text-faint)]">·</span>Desde {formatMonthYear(account.createdAt)}</p>
              </div>
              <div className="mt-4 flex w-full items-stretch gap-2 sm:mt-0 sm:w-auto sm:pb-1">
                <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:flex-none sm:px-4">
                  <Users size={15} aria-hidden="true" className="text-[var(--ui-text-muted)]" />
                  <span className="text-sm font-bold tabular-nums text-[var(--ui-text)]">{acceptedFriends.length}</span>
                  <span className="text-xs text-[var(--ui-text-muted)]">{acceptedFriends.length === 1 ? 'amigo' : 'amigos'}</span>
                </div>
                <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:flex-none sm:px-4" aria-label={`${account.likeCount ?? 0} curtidas no perfil`}>
                  <Heart size={15} aria-hidden="true" className="text-rose-300" />
                  <span className="text-sm font-bold tabular-nums text-[var(--ui-text)]">{account.likeCount ?? 0}</span>
                  <span className="text-xs text-[var(--ui-text-muted)]">{(account.likeCount ?? 0) === 1 ? 'curtida' : 'curtidas'}</span>
                </div>
              </div>
            </div>
          </div>
        </Panel> : null}

        {error ? <StatusBanner tone="danger" title="Não foi possível concluir">{error}</StatusBanner> : null}
        {notice ? <StatusBanner tone="success" title="Tudo certo">{notice}</StatusBanner> : null}

        <Tabs value={tab}>
          <TabPanel value="profile" className="space-y-5 pt-0">
            <ProfileCareerContent
              twoColumns
              scorePosition={scorePosition}
              scorePositionLoading={scorePositionLoading}
              competitionsCompleted={account.stats.competitionsCompleted}
              finishCounts={account.stats.finishCounts}
              finishCountsByDifficulty={account.stats.finishCountsByDifficulty}
              records={ownRecords}
              recordsLoading={ownRecordsLoading}
              achievements={ownAchievements}
              achievementsLoading={ownAchievementsLoading}
              onEditShowcase={ownAchievements ? () => setShowcaseEditorOpen(true) : undefined}
            />
            {ownAchievements ? (
              <ShowcaseEditor
                open={showcaseEditorOpen}
                onOpenChange={setShowcaseEditorOpen}
                payload={ownAchievements}
                records={ownRecords}
                onSave={async items => {
                  // An empty pick goes back to the automatic mural, which the server fills.
                  await updateShowcase(items);
                  setOwnAchievements(await getOwnAchievements());
                }}
              />
            ) : null}
            <ConfirmDialog
              open={logoutConfirmOpen}
              onOpenChange={setLogoutConfirmOpen}
              title="Sair da conta?"
              description="Seu histórico, recordes e campanha salva continuam guardados na sua conta."
              confirmLabel="Sair"
              onConfirm={() => { setLogoutConfirmOpen(false); void handleLogout(); }}
            />
          </TabPanel>

          <TabPanel value="records" className="space-y-5 pt-0">
            <SectionHeader title="Rankings" className="items-center" />
            <SeasonBar season={rankingSeason} onSeasonChange={setRankingSeason} standing={seasonStanding} />
            <Tabs value={rankingTab} onValueChange={value => setRankingTab(value as RankingTab)}>
              <TabList aria-label="Seções do ranking" className="ui-tabs--equal">
                {(Object.keys(RANKING_TAB_LABELS) as RankingTab[]).map(section => <Tab key={section} value={section} aria-label={RANKING_TAB_LABELS[section]} title={RANKING_TAB_LABELS[section]}>{RANKING_TAB_LABELS[section]}</Tab>)}
              </TabList>
              <TabPanel value="overall" className="space-y-3 pt-4">
                <div className="flex min-h-12 items-start justify-between gap-3">
                  <div><h2 className="font-display text-2xl leading-none text-[var(--ui-text)]">Ranking geral por pontos</h2><p className="mt-1 text-xs text-[var(--ui-text-muted)]">Soma dos pontos de todas as dificuldades nesta temporada.</p></div>
                  <Button type="button" intent="ghost" aria-label="Como funciona o ranking geral" title="Como funciona o ranking geral" onClick={() => setPointsInfoOpen(true)} className="min-h-9 shrink-0 gap-2 px-2 text-xs"><Info size={16} aria-hidden="true" /><span className="hidden sm:inline">COMO FUNCIONA</span></Button>
                </div>
                {scoreLoading ? <div className="space-y-2" aria-label="Carregando ranking de pontos">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-[76px] w-full rounded-xl" />)}</div>
                  : scoreRanking.length === 0 ? <EmptyState title="O ranking começa com as próximas campanhas" description="Cada competição concluída registra pontos conforme a fase alcançada e a dificuldade." />
                    : <>
                      <ol className="space-y-2">{scoreRanking.slice(0, 10).map((entry, index) => <li key={entry.username}><ScoreCard entry={entry} rank={index + 1} /></li>)}</ol>
                      {/* The viewer's own place when it is not in the Top 10 shown above. */}
                      {seasonStanding && !(seasonStanding.status === 'ranked' && seasonStanding.position !== null && seasonStanding.position <= 10) ? (
                        <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-(--ui-radius-lg) border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] px-4 py-3">
                          <span className="ui-section-label">Sua posição</span>
                          <span className="text-body-sm font-semibold text-[var(--ui-text)]">
                            {seasonStanding.status === 'ranked' && seasonStanding.position !== null
                              ? `${seasonStanding.position}º de ${seasonStanding.participants.toLocaleString('pt-BR')} · ${seasonStanding.points.toLocaleString('pt-BR')} pontos`
                              : seasonStanding.status === 'profile_not_public'
                                ? 'Seu perfil é privado e não aparece no ranking.'
                                : 'Você ainda não pontuou nesta temporada. Conclua uma competição para entrar.'}
                          </span>
                        </div>
                      ) : null}
                    </>}
              </TabPanel>
              <TabPanel value="records" className="space-y-3 pt-4">
                <DifficultyFilter label="Dificuldade dos recordes" value={recordsDifficulty} onChange={value => { if (value !== 'all') setRecordsDifficulty(value); }} />
                <Tabs value={recordRankingTab} onValueChange={value => setRecordRankingTab(value as PublicRecordEntry['category'])}>
                  <TabList aria-label="Categorias de recordes" className="ui-tabs--equal">
                    {RECORD_CATEGORY_ORDER.map(category => <Tab key={category} value={category} aria-label={RECORD_RANKING_TAB_LABELS[category]} title={RECORD_RANKING_TAB_LABELS[category]}>
                      <span className="hidden sm:inline">{RECORD_RANKING_TAB_LABELS[category]}</span>
                      <span className="sm:hidden">{RECORD_RANKING_TAB_COMPACT_LABELS[category]}</span>
                    </Tab>)}
                  </TabList>
                  {RECORD_CATEGORY_ORDER.map(category => {
                    const meta = RECORD_LABELS[category];
                    const Icon = meta.icon;
                    const categoryRecords = records.filter(record => record.category === category).slice(0, 10);
                    return <TabPanel key={category} value={category} className="space-y-3 pt-4">
                      <div className="flex min-h-12 items-start justify-between gap-3">
                        <div className="min-w-0"><h2 className="flex min-w-0 items-center gap-2 font-display text-2xl leading-none text-[var(--ui-text)]"><Icon size={17} aria-hidden="true" className="shrink-0 text-[var(--ui-brand-strong)]" />{meta.label}</h2><p className="mt-1 text-xs text-[var(--ui-text-muted)]">{meta.description}</p></div>
                      </div>
                      {leaderboardLoading ? <div className="space-y-2" aria-label={`Carregando ranking de ${meta.label.toLowerCase()}`}>{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-[210px] w-full rounded-xl" />)}</div>
                        : categoryRecords.length === 0 ? <EmptyState title={`Ainda sem recordes no ${difficultyName(recordsDifficulty)}`} description="Os recordes aparecem quando uma competição é concluída nesta dificuldade." />
                          : <ol className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">{categoryRecords.map((record, index) => <li key={record.id}><RecordCard record={record} rank={index + 1} /></li>)}</ol>}
                    </TabPanel>;
                  })}
                </Tabs>
              </TabPanel>
            </Tabs>
          </TabPanel>

          <TabPanel value="history" className="space-y-5 pt-0">
            <SectionHeader title="Histórico de competições" actions={<span role="status" aria-label={`${historyTotal} ${historyTotal === 1 ? 'competição salva' : 'competições salvas'}`} aria-atomic="true" className={cn('font-display whitespace-nowrap text-[clamp(30px,5vw,46px)] font-normal leading-[0.98] tabular-nums', historyTotal > 0 ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]')}>{historyTotal}</span>} />
            {historyLoading ? <div className="space-y-2" aria-label="Carregando histórico">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-[96px] w-full rounded-xl" />)}</div>
              : history.length === 0 ? <EmptyState title="Nenhuma competição salva" description="Suas competições concluídas aparecerão aqui." />
                : <>
                  <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">{history.map(entry => <HistoryCard key={entry.id} entry={entry} onView={setSelectedHistory} />)}</div>
                  {historyTotalPages > 1 ? <nav aria-label="Paginação do histórico" className="flex flex-col items-center justify-between gap-3 border-t border-[var(--ui-line-subtle)] pt-3 sm:flex-row">
                    <span className="text-xs text-[var(--ui-text-muted)]">Mostrando <strong className="tabular-nums text-[var(--ui-text)]">{historyStart}–{historyEnd}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{historyTotal}</strong> · Página <strong className="tabular-nums text-[var(--ui-text)]">{historyPage}</strong> de <strong className="tabular-nums text-[var(--ui-text)]">{historyTotalPages}</strong></span>
                    <div className="flex items-center gap-2">
                      <Button type="button" intent="secondary" aria-label="Página anterior do histórico" onClick={() => setHistoryPage(page => Math.max(1, page - 1))} disabled={historyPage <= 1 || historyLoading} className="min-h-9 px-3 text-xs"><ChevronLeft size={15} aria-hidden="true" /> Anterior</Button>
                      <Button type="button" intent="secondary" aria-label="Próxima página do histórico" onClick={() => setHistoryPage(page => Math.min(historyTotalPages, page + 1))} disabled={historyPage >= historyTotalPages || historyLoading} className="min-h-9 px-3 text-xs">Próxima <ChevronRight size={15} aria-hidden="true" /></Button>
                    </div>
                  </nav> : null}
                </>}
          </TabPanel>

          <TabPanel value="friends" className="space-y-5 pt-0">
            <SocialPage friends={friends} setFriends={setFriends} loading={friendsLoading} reload={reloadFriends} onViewProfile={username => void viewFriendProfile(username)} />
          </TabPanel>
        </Tabs>
      </PageContainer>
      <GameModal
        open={nameEditorOpen}
        onOpenChange={open => { setNameEditorOpen(open); if (!open) setNameError(''); }}
        title="EDITAR NOME"
        subtitle="Esse é o nome que aparece no seu perfil, no ranking e para seus amigos."
        size="wide"
        closeLabel="Fechar edição do nome"
        footer={<div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" intent="ghost" disabled={nameBusy} onClick={() => setNameEditorOpen(false)} className="w-full sm:w-auto">CANCELAR</Button><Button type="button" intent="primary" loading={nameBusy} onClick={() => void saveDisplayName()} className="w-full sm:w-auto"><Check size={15} /> SALVAR NOME</Button></div>}
      >
        <div className="min-w-0 space-y-3">
          {nameError ? <StatusBanner tone="danger" title="Não foi possível salvar">{nameError}</StatusBanner> : null}
          <label className="block min-w-0 space-y-2"><span className="ui-kicker">NOME DE EXIBIÇÃO</span><Input autoFocus value={nameDraft} maxLength={40} onChange={event => setNameDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void saveDisplayName(); }} /></label>
          {/* Live preview: big as on the profile, small as in the ranking. */}
          <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 text-center sm:p-4">
            <div className="w-full min-w-0 overflow-hidden font-ui text-[clamp(1.5rem,8vw,2.25rem)] font-bold leading-tight text-[var(--ui-text)]">{account?.nameStyleKey ? <StyledName name={nameDraft.trim() || 'Seu nome'} styleKey={account.nameStyleKey} className="w-full" /> : <span className="block w-full truncate">{nameDraft.trim() || 'Seu nome'}</span>}</div>
            <div className="mt-2 w-full min-w-0 overflow-hidden text-sm font-bold text-[var(--ui-text)]">{account?.nameStyleKey ? <StyledName name={nameDraft.trim() || 'Seu nome'} styleKey={account.nameStyleKey} size="sm" className="w-full" /> : <span className="block w-full truncate">{nameDraft.trim() || 'Seu nome'}</span>}</div>
          </div>
          <p className="text-xs text-[var(--ui-text-muted)]">O estilo do nome fica em Personalizar, junto com a foto, a moldura e a capa.</p>
        </div>
      </GameModal>
      <AppearanceEditor open={appearanceOpen} onOpenChange={setAppearanceOpen} />
      <GameModal
        open={pointsInfoOpen}
        onOpenChange={setPointsInfoOpen}
        title="PONTUAÇÃO DO RANKING"
        subtitle="Pontos por fase alcançada e dificuldade."
        closeLabel="Fechar explicação da pontuação"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">Cada competição concluída rende pontos uma vez, pela fase alcançada. Quanto maior a dificuldade, mais vale cada fase:</p>
          <div className="overflow-hidden rounded-lg border border-[var(--ui-line-subtle)]">
            <table className="w-full table-fixed border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--ui-surface-inset)]">
                  <th scope="col" className="w-[26%] px-2 py-2 text-left font-bold text-[var(--ui-text-soft)]">Fase</th>
                  {RANKED_DIFFICULTY_IDS.map(id => <th key={id} scope="col" className="px-1 py-2 text-right text-caption font-bold sm:px-1.5 sm:text-xs" style={{ color: difficultyColor(id) }}>
                    <DifficultyEmblem difficulty={id} size={28} className="mb-0.5 ml-auto block" />
                    {id === 'legendary' ? <><span className="sm:hidden" aria-hidden="true">Lend.</span><span className="sr-only sm:not-sr-only">{difficultyName(id)}</span></> : difficultyName(id)}
                  </th>)}
                </tr>
              </thead>
              <tbody>
                {COMPETITION_FINISH_STAGES.map(stage => <tr key={stage} className="border-t border-[var(--ui-line-subtle)]">
                  <th scope="row" className="px-2 py-1.5 text-left font-normal leading-tight text-[var(--ui-text-soft)]">{STAGE_SHORT_LABELS[stage]}</th>
                  {RANKED_DIFFICULTY_IDS.map(id => <td key={id} className="px-1 py-1.5 text-right font-display text-sm tabular-nums text-[var(--ui-text)] sm:px-1.5 sm:text-base">{competitionStagePoints(stage, id)}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">O ranking geral soma os pontos de todas as competições concluídas, solo e online, em qualquer dificuldade. Em caso de empate: mais títulos; depois, mais competições pontuadas.</p>
        </div>
      </GameModal>
      <GameModal
        open={friendProfileUsername !== null}
        onOpenChange={open => { if (!open) closeFriendProfile(); }}
        title={friendProfileData?.profile.displayName ?? (friendProfileUsername ? `@${friendProfileUsername}` : 'PERFIL DO JOGADOR')}
        subtitle={friendProfileData ? `@${friendProfileData.profile.username}` : 'Perfil de amigo'}
        size="wide"
        closeLabel="Fechar perfil do amigo"
      >
        {friendProfileLoading ? <div className="space-y-3" aria-label="Carregando perfil do amigo"><Skeleton className="h-36 w-full rounded-xl" /><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-20 rounded-xl" />)}</div></div>
          : friendProfileError ? <StatusBanner tone="danger" title="Não foi possível abrir o perfil">{friendProfileError}</StatusBanner>
          : friendProfileData ? <FriendProfileView data={friendProfileData} onViewFullscreen={openProfilePreview} /> : null}
      </GameModal>
      <GameModal
        open={profilePreviewProfile !== null}
        onOpenChange={changeProfilePreview}
        fullscreen
        title={<span className="sr-only">Perfil de {profilePreviewProfile?.displayName ?? 'jogador'} em tela cheia</span>}
        closeLabel="Fechar visualização do perfil"
        bodyClassName="!p-0"
      >
        {profilePreviewProfile ? <div className="relative flex size-full min-h-full items-center justify-center overflow-hidden bg-black">
          <div className="profile-preview-stage relative isolate flex items-center justify-center overflow-hidden" style={profileCoverStyle(profilePreviewProfile.coverKey, profilePreviewProfile.coverUrl, false)}>
            <ProfileCoverLayer coverKey={profilePreviewProfile.coverKey} coverUrl={profilePreviewProfile.coverUrl} dim={false} />
            <div className="relative z-10 flex size-full flex-col items-center justify-center gap-4 px-5 py-4 text-center sm:gap-8 sm:px-8 sm:py-8">
              {profileAvatar(profilePreviewProfile.avatarUrl, profilePreviewProfile.avatarKey, profilePreviewProfile.displayName, profilePreviewProfile.avatarBackgroundKey, profilePreviewProfile.avatarFrameKey, 'size-28 sm:size-48 md:size-56')}
              <h1 className="max-w-[90vw] font-ui text-3xl font-bold text-white drop-shadow-[0_3px_16px_rgba(0,0,0,.85)] sm:text-6xl">
                <StyledName name={profilePreviewProfile.displayName} styleKey={profilePreviewProfile.nameStyleKey} className="text-3xl sm:text-6xl" />
              </h1>
            </div>
          </div>
        </div> : null}
      </GameModal>
    </AppShell>
  );
}
