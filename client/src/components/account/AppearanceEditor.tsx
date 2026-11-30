// The profile's "Personalizar": everything the account owns to dress its profile (photo, frame, cover and
// name style), saved together. The competition cosmetics (pitch, reactions, goal screen) are equipped in the
// Inventory's Cosméticos tab (components/inventory/CosmeticsInventory), which also opens this modal on a category. The modal pins a live preview and the categories on top, scrolls the choices and
// keeps the actions in its footer. Only owned items show here; the store sells the rest (and can equip
// right after a purchase).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Check, UserRound } from 'lucide-react';
import { AVATAR_FRAMES } from '@shared/game/events';
import { clubOfRewardKey } from '@shared/game/clubRewards';
import { getCrest } from '@shared/game/crests';
import { NAME_STYLES } from '@shared/game/nameStyles';
import { getFrameAvatarBackgroundStyle, normalizeProfileAvatarBackgroundKey } from '@shared/profileAppearance';
import { Button, GameModal, Skeleton, StatusBanner, Tab, TabList, Tabs } from '../../design-system';
import { api, useAccount, type AccountProfile } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { normalizeProfileAvatarKey, PATRON_AVATARS, PROFILE_AVATARS, profileCrestAvatarKey, profilePatronAvatarKey, profilePlayerAvatarKey } from '../../lib/profileAvatars';
import { PROFILE_COVER_PRESETS } from '../../lib/profileCovers';
import { cn } from '../../lib/utils';
import { albumCard, CATALOG, RARITY_LABEL, stickerLevel } from '../album/albumData';
import FramedAvatar from './AvatarFrame';
import { ClubCover } from './ClubRewards';
import GalleryPagination from './GalleryPagination';
import ProfileAvatarImage from './ProfileAvatarImage';
import { profileAvatar, ProfileCoverLayer, profileCoverStyle } from './ProfileLook';
import StyledName from './StyledName';

export interface OwnedAppearance {
  frames: string[];
  covers: string[];
  nameStyles: string[];
  pitches: string[];
  pitchKey: string | null;
  /** Deus que a conta escolheu como patrono no Panteão do Olimpo (libera a foto dele). */
  patron?: string | null;
}

export type AppearanceCategory = 'avatar' | 'frame' | 'cover' | 'nameStyle';
type Category = AppearanceCategory;
type AvatarGroup = 'characters' | 'players' | 'crests' | 'event';
interface AvatarChoice { key: string; name: string; detail?: string }
interface Draft { avatarKey: string; avatarFrameKey: string | null; coverKey: string; nameStyleKey: string | null }

const CATEGORIES: [Category, string][] = [['avatar', 'Foto'], ['frame', 'Moldura'], ['cover', 'Capa'], ['nameStyle', 'Nome']];
const AVATARS_PER_PAGE = 12;
const ITEMS_PER_PAGE = 6;

function draftFrom(account: AccountProfile): Draft {
  return {
    avatarKey: normalizeProfileAvatarKey(account.avatarKey),
    avatarFrameKey: account.avatarFrameKey ?? null,
    coverKey: account.coverKey,
    nameStyleKey: account.nameStyleKey ?? null,
  };
}

/** A paged grid of choices, all drawn the same way: art, name and the selection check. */
export function ChoiceGrid<T>({ items, perPage, label, columns, render }: {
  items: readonly T[];
  perPage: number;
  label: string;
  columns: string;
  render: (item: T) => ReactNode;
}) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, pageCount - 1);
  return (
    <>
      <div className={cn('grid gap-3', columns)}>{items.slice(current * perPage, (current + 1) * perPage).map(render)}</div>
      <GalleryPagination page={current} pageCount={pageCount} label={label} onPageChange={setPage} />
    </>
  );
}

export function SelectedMark() {
  return <span className="absolute right-2 top-2 z-10 flex size-5 items-center justify-center rounded-full bg-[var(--ui-brand)] text-[var(--ui-brand-ink)]"><Check size={12} aria-hidden="true" /></span>;
}

export const tileClass = (selected: boolean) => cn(
  'relative flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-xl border bg-[var(--ui-surface-1)] p-3 text-center transition-colors',
  selected ? 'border-[var(--ui-brand)] ring-2 ring-[var(--ui-brand)]/35' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-line-strong)]',
);

export default function AppearanceEditor({ open, onOpenChange, initialCategory = 'avatar' }: { open: boolean; onOpenChange: (open: boolean) => void; initialCategory?: AppearanceCategory }) {
  const { account, updateProfile } = useAccount();
  const { album } = useAlbum();
  const [owned, setOwned] = useState<OwnedAppearance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState<Category>('avatar');
  const [avatarGroup, setAvatarGroup] = useState<AvatarGroup>('characters');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const accountId = account?.id ?? null;

  // Fresh on every opening: purchases and event rewards may have arrived since.
  useEffect(() => {
    if (!open || !accountId) return;
    let active = true;
    setError(null);
    api<OwnedAppearance>('/api/account/appearance')
      .then(next => { if (active) setOwned(next); })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar sua aparência.'); });
    return () => { active = false; };
  }, [open, accountId, attempt]);

  // Each opening starts from what the account wears.
  const saved = useMemo(() => (account ? draftFrom(account) : null), [account]);
  useEffect(() => {
    if (!open) { setDraft(null); return; }
    if (saved && !draft) {
      setDraft(saved);
      setCategory(initialCategory);
      setAvatarGroup(saved.avatarKey.startsWith('player:') ? 'players' : saved.avatarKey.startsWith('crest:') ? 'crests' : saved.avatarKey.startsWith('olimpo:') ? 'event' : 'characters');
    }
  }, [open, saved, draft, initialCategory]);

  const playerAvatars = useMemo<AvatarChoice[]>(() => {
    if (!album) return [];
    return Array.from(album.stickers.keys())
      .filter(cardId => stickerLevel(album, cardId) === 5)
      .flatMap(cardId => {
        const player = albumCard(cardId);
        const number = CATALOG.stickers.get(cardId)?.number;
        return player ? [{ key: profilePlayerAvatarKey(cardId), name: player.shortName, detail: `${RARITY_LABEL[player.rarity]}${number ? ` · Nº ${number}` : ''}` }] : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [album]);
  const clubAvatars = useMemo<AvatarChoice[]>(() => {
    if (!album) return [];
    return Array.from(album.completedPages)
      .flatMap(pageId => {
        const page = CATALOG.pageById.get(pageId);
        if (page?.kind !== 'club' || !page.clubId) return [];
        const crest = getCrest(page.clubId);
        return crest ? [{ key: profileCrestAvatarKey(page.clubId), name: crest.name }] : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [album]);

  const ownedFrames = new Set(owned?.frames ?? []);
  const frames: (string | null)[] = [null, ...AVATAR_FRAMES.filter(frame => ownedFrames.has(frame.key)).map(frame => frame.key), ...(owned?.frames ?? []).filter(key => clubOfRewardKey(key))];
  const ownedCovers = new Set([...(owned?.covers ?? []), ...(album?.covers ?? [])]);
  const covers = [
    ...PROFILE_COVER_PRESETS.filter(cover => (cover.shopPrice === undefined && !cover.rewardOnly) || ownedCovers.has(cover.key)).map(cover => ({ key: cover.key, name: cover.name, src: cover.src as string | null, clubId: null as string | null })),
    ...Array.from(ownedCovers).flatMap(key => {
      const clubId = clubOfRewardKey(key);
      return clubId ? [{ key, name: getCrest(clubId)?.name ?? 'Clube', src: null, clubId }] : [];
    }),
  ];
  const ownedStyles = new Set(owned?.nameStyles ?? []);
  const nameStyles: (string | null)[] = [null, ...NAME_STYLES.filter(style => ownedStyles.has(style.key)).map(style => style.key)];
  const patronAvatars: AvatarChoice[] = PATRON_AVATARS.filter(avatar => avatar.godId === owned?.patron).map(avatar => ({ key: profilePatronAvatarKey(avatar.godId), name: avatar.name, detail: 'Panteão do Olimpo' }));
  const avatarChoices: AvatarChoice[] = avatarGroup === 'event' ? patronAvatars : avatarGroup === 'characters' ? PROFILE_AVATARS.map(avatar => ({ key: avatar.key, name: avatar.name })) : avatarGroup === 'players' ? playerAvatars : clubAvatars;
  const counts: Record<Category, number> = {
    avatar: PROFILE_AVATARS.length + playerAvatars.length + clubAvatars.length + patronAvatars.length,
    frame: frames.length - 1,
    cover: covers.length,
    nameStyle: nameStyles.length - 1,
  };

  const changes: Partial<Draft> = {};
  if (draft && saved) (Object.keys(draft) as (keyof Draft)[]).forEach(key => { if (draft[key] !== saved[key]) (changes as Record<string, unknown>)[key] = draft[key]; });
  const dirty = Object.keys(changes).length > 0;
  const set = (patch: Partial<Draft>) => setDraft(current => current ? { ...current, ...patch } : current);

  const save = async () => {
    setSaving(true);
    try {
      await updateProfile(changes);
      toast.success('Aparência atualizada.');
      onOpenChange(false);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível salvar a aparência.');
    } finally {
      setSaving(false);
    }
  };

  const ready = !!(account && draft && owned);
  const avatarUrl = account && draft && draft.avatarKey === normalizeProfileAvatarKey(account.avatarKey) ? account.avatarUrl : null;

  // Pinned under the title: the profile as it will look, and the categories.
  const top = ready ? (
    <div className="space-y-3 border-b border-[var(--ui-line-subtle)] px-4 py-3 sm:px-6">
      {/* A small copy of the profile header: the cover behind everything, the framed avatar and the styled name. */}
      <div className="relative isolate overflow-hidden rounded-[var(--ui-radius-xl)] border border-[var(--ui-line-subtle)]" style={profileCoverStyle(draft.coverKey, draft.coverKey === account.coverKey ? account.coverUrl : null)}>
        <ProfileCoverLayer coverKey={draft.coverKey} />
        <div className="flex flex-col items-center gap-2 px-4 pb-4 pt-7 text-center sm:flex-row sm:items-end sm:gap-5 sm:px-6 sm:pb-5 sm:pt-14 sm:text-left">
          {profileAvatar(avatarUrl, draft.avatarKey, account.displayName, normalizeProfileAvatarBackgroundKey(account.avatarBackgroundKey), draft.avatarFrameKey, 'size-20 sm:size-24')}
          <div className="min-w-0 max-w-full flex-1 sm:pb-1">
            <div className="min-w-0 truncate font-ui text-2xl font-bold text-[var(--ui-text)] sm:text-3xl"><StyledName name={account.displayName} styleKey={draft.nameStyleKey} /></div>
            <div className="mt-0.5 truncate text-sm text-[var(--ui-text-soft)]">@{account.username}</div>
          </div>
        </div>
      </div>
      {/* The game's usual tabs; the choices of each one scroll in the body below. */}
      <Tabs value={category} onValueChange={value => setCategory(value as Category)}>
        <TabList aria-label="O que personalizar" className="ui-tabs--equal -mb-3">
          {CATEGORIES.map(([value, label]) => (
            <Tab key={value} value={value} aria-label={`${label}, ${counts[value]} ${counts[value] === 1 ? 'opção' : 'opções'}`}>{label}<span aria-hidden="true" className="ml-2 text-xs tabular-nums opacity-60">{counts[value]}</span></Tab>
          ))}
        </TabList>
      </Tabs>
    </div>
  ) : null;

  const footer = ready ? (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end">
      {dirty ? <span className="col-span-2 hidden text-xs text-[var(--ui-text-muted)] sm:mr-auto sm:block">Alterações não salvas</span> : null}
      <Button type="button" intent="ghost" disabled={saving || !dirty} onClick={() => setDraft(saved)} className="w-full sm:w-auto">Desfazer</Button>
      <Button type="button" intent="primary" disabled={!dirty} loading={saving} onClick={() => void save()} className="w-full sm:w-auto"><Check size={15} aria-hidden="true" /> Salvar</Button>
    </div>
  ) : null;

  return (
    <GameModal open={open} onOpenChange={onOpenChange} title="Personalizar perfil" size="wide" closeLabel="Fechar personalização" stickyTop={top} footer={footer}>
      {error && !owned ? (
        <StatusBanner tone="danger" title="Não foi possível carregar">
          {error}{' '}
          <Button type="button" intent="secondary" size="small" onClick={() => setAttempt(value => value + 1)} className="ml-1">Tentar novamente</Button>
        </StatusBanner>
      ) : !ready ? (
        <Skeleton className="h-80 w-full rounded-2xl" aria-label="Carregando aparência" />
      ) : (
        <div className="space-y-4">
          {category === 'avatar' ? (
            <>
              <div role="group" aria-label="Tipo de foto" className={cn('grid gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-1', patronAvatars.length ? 'grid-cols-4' : 'grid-cols-3')}>
                {([['characters', 'Personagens', PROFILE_AVATARS.length], ['players', 'Jogadores', playerAvatars.length], ['crests', 'Escudos', clubAvatars.length], ...(patronAvatars.length ? [['event', 'Evento', patronAvatars.length]] : [])] as [AvatarGroup, string, number][]).map(([value, label, count]) => (
                  <button key={value} type="button" aria-pressed={avatarGroup === value} onClick={() => setAvatarGroup(value)} className={cn('flex min-h-10 min-w-0 flex-col items-center justify-center rounded-lg px-1.5 py-1 text-caption font-bold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:text-sm', avatarGroup === value ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)] shadow-sm' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}>
                    <span className="max-w-full truncate">{label}</span><span className="text-micro tabular-nums opacity-60">{count}</span>
                  </button>
                ))}
              </div>
              {avatarChoices.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-4 py-3 text-sm text-[var(--ui-text-muted)]">
                  {avatarGroup === 'players' ? 'Leve uma carta do Álbum ao nível 5 para liberar a foto daquele jogador.' : 'Complete uma página de clube no Álbum para liberar o escudo como foto.'}
                </p>
              ) : (
                <ChoiceGrid key={avatarGroup} items={avatarChoices} perPage={AVATARS_PER_PAGE} label="Paginação das fotos" columns="grid-cols-4 gap-y-4 sm:grid-cols-6" render={item => {
                  const selected = draft.avatarKey === item.key;
                  return (
                    <div key={item.key} className="flex min-w-0 flex-col items-center gap-1.5">
                      <button type="button" aria-label={`Usar ${item.name} como foto`} aria-pressed={selected} onClick={() => set({ avatarKey: item.key })}
                        className={cn('relative aspect-square w-full max-w-[80px] rounded-full border-2 transition-colors', selected ? 'border-[var(--ui-brand)] ring-2 ring-[var(--ui-brand)]/35' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-brand)]/60')}
                        style={getFrameAvatarBackgroundStyle(draft.avatarFrameKey)}>
                        <ProfileAvatarImage avatarKey={item.key} className={cn('size-full rounded-full', item.key.startsWith('player:') ? 'object-cover' : 'object-contain')} fallback={<span className="absolute inset-0 flex items-center justify-center text-[var(--ui-text-muted)]"><UserRound size={20} aria-hidden="true" /></span>} />
                        {selected ? <span className="absolute right-0 top-0 z-10 flex size-5 translate-x-1/4 -translate-y-1/4 items-center justify-center rounded-full border border-[var(--ui-bg)] bg-[var(--ui-brand)] text-[var(--ui-brand-ink)]"><Check size={12} aria-hidden="true" /></span> : null}
                      </button>
                      {avatarGroup === 'characters' ? null : <span className="w-full truncate text-center text-caption font-semibold text-[var(--ui-text-muted)]" title={item.name}>{item.name}</span>}
                      {item.detail ? <span className={cn('-mt-1 w-full text-center text-micro text-[var(--ui-text-faint)]', avatarGroup === 'event' ? 'leading-tight' : 'truncate')}>{item.detail}</span> : null}
                    </div>
                  );
                }} />
              )}
            </>
          ) : null}

          {category === 'frame' ? (
            <ChoiceGrid items={frames} perPage={ITEMS_PER_PAGE} label="Paginação das molduras" columns="grid-cols-2 sm:grid-cols-3" render={frameKey => {
              const frame = AVATAR_FRAMES.find(item => item.key === frameKey);
              const clubId = clubOfRewardKey(frameKey);
              const name = frame?.name ?? (clubId ? getCrest(clubId)?.name ?? 'Clube' : 'Sem moldura');
              const selected = draft.avatarFrameKey === frameKey;
              return (
                <button key={frameKey ?? 'none'} type="button" aria-label={`Usar moldura ${name}`} aria-pressed={selected} onClick={() => set({ avatarFrameKey: frameKey })} className={cn(tileClass(selected), 'py-4')}>
                  <span className="relative grid size-20 place-items-center">
                    <FramedAvatar frameKey={frameKey}>
                      <span className="block size-[57px] overflow-hidden rounded-full" style={getFrameAvatarBackgroundStyle(frameKey)}>
                        <ProfileAvatarImage avatarKey={draft.avatarKey} className={cn('size-full', draft.avatarKey.startsWith('player:') ? 'object-cover' : 'object-contain')} />
                      </span>
                    </FramedAvatar>
                  </span>
                  <span className="text-xs font-bold text-[var(--ui-text)]">{name}</span>
                  {clubId ? <span className="-mt-1 text-caption leading-tight text-[var(--ui-text-muted)]">Página completa no Álbum</span> : null}
                  {selected ? <SelectedMark /> : null}
                </button>
              );
            }} />
          ) : null}

          {category === 'cover' ? (
            <ChoiceGrid items={covers} perPage={ITEMS_PER_PAGE} label="Paginação das capas" columns="grid-cols-2 sm:grid-cols-3" render={cover => {
              const selected = draft.coverKey === cover.key;
              return (
                <button key={cover.key} type="button" aria-label={`Usar capa ${cover.name}`} aria-pressed={selected} onClick={() => set({ coverKey: cover.key })}
                  className={cn('relative aspect-[3/2] w-full overflow-hidden rounded-xl border transition-colors', selected ? 'border-[var(--ui-brand)] ring-2 ring-[var(--ui-brand)]/40' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-line-strong)]')}>
                  {cover.src ? <img src={cover.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" /> : cover.clubId ? <ClubCover clubId={cover.clubId} className="absolute inset-0" /> : null}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-4 text-left text-caption font-bold text-white">{cover.name}</span>
                  {selected ? <SelectedMark /> : null}
                </button>
              );
            }} />
          ) : null}

          {category === 'nameStyle' ? (
            <ChoiceGrid items={nameStyles} perPage={ITEMS_PER_PAGE} label="Paginação dos estilos de nome" columns="grid-cols-2 sm:grid-cols-3" render={styleKey => {
              const style = NAME_STYLES.find(item => item.key === styleKey);
              const selected = draft.nameStyleKey === styleKey;
              return (
                <button key={styleKey ?? 'default'} type="button" aria-pressed={selected} onClick={() => set({ nameStyleKey: styleKey })} className={cn(tileClass(selected), 'min-h-20 justify-center')}>
                  <span className="block w-full min-w-0 overflow-hidden font-ui text-xl font-bold text-[var(--ui-text)]">
                    {styleKey ? <StyledName name={account.displayName} styleKey={styleKey} size="sm" className="w-full" /> : <span className="block truncate">{account.displayName}</span>}
                  </span>
                  <span className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-muted)]">{style?.name ?? 'Padrão'}</span>
                  {selected ? <SelectedMark /> : null}
                </button>
              );
            }} />
          ) : null}

        </div>
      )}
    </GameModal>
  );
}
