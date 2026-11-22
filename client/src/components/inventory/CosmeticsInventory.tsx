// Aba Cosméticos do Inventário (docs/design/features/inventario-da-conta.md): tudo de cosmético que a conta tem,
// em duas seções. Perfil (moldura, capa, nome): tocar abre a origem e leva ao Personalizar do perfil, onde se equipa.
// Competição (gramado, reações, tela de gol): lista e equipa aqui mesmo, e a competição usa o que está equipado.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Check, UserRound } from 'lucide-react';
import { AVATAR_FRAMES } from '@shared/game/events';
import { clubOfRewardKey } from '@shared/game/clubRewards';
import { avatarOrigin, COSMETIC_KIND_LABEL, cosmeticInfo, type CosmeticKind } from '@shared/game/cosmeticOrigin';
import { GOAL_SKINS } from '@shared/game/goalSkins';
import { CLASH_SKIN_ITEMS } from '@shared/game/clashSkins';
import { NAME_STYLES } from '@shared/game/nameStyles';
import { DEFAULT_PITCH_KEY } from '@shared/game/pitchSkins';
import { normalizeReactionSet, ownedReactionIds, type ReactionId } from '@shared/reactions';
import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { getCrest } from '@shared/game/crests';
import { Button, GameModal, ModalActions, Skeleton, StatusBanner, Tab, TabList, Tabs } from '../../design-system';
import { api, useAccount } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { PROFILE_AVATARS, profileCrestAvatarKey, profilePlayerAvatarKey } from '../../lib/profileAvatars';
import { PROFILE_COVER_PRESETS } from '../../lib/profileCovers';
import { albumCard, CATALOG, RARITY_LABEL, stickerLevel } from '../album/albumData';
import { cn } from '../../lib/utils';
import { useMediaQuery } from '../../lib/useMediaQuery';
import AppearanceEditor, { ChoiceGrid, SelectedMark, tileClass, type AppearanceCategory, type OwnedAppearance } from '../account/AppearanceEditor';
import FramedAvatar from '../account/AvatarFrame';
import { ClubCover } from '../account/ClubRewards';
import ProfileAvatarImage from '../account/ProfileAvatarImage';
import StyledName from '../account/StyledName';
import { PitchPreview } from '../game/pitch/LivePitch';
import { pitchThemeFor } from '../game/pitch/pitchThemes';
import { goalSkinStyleFor } from '../game/match/goalSkinStyles';
import { GoalSkinShowcase } from '../motion/GoalSkins';
import { ClashSkinShowcase, ClashSkinThumb } from '../motion/ClashSkinPreview';

type OwnedCosmetics = OwnedAppearance & { goalSkins: string[]; clashSkins?: string[] };
type Group = 'profile' | 'competition';
type TypeKey = 'avatar' | 'frame' | 'cover' | 'nameStyle' | 'pitch' | 'reactions' | 'goalSkin' | 'clashSkin';

const TYPES: Record<Group, [TypeKey, string][]> = {
  profile: [['avatar', 'Fotos'], ['frame', 'Molduras'], ['cover', 'Capas'], ['nameStyle', 'Nomes']],
  competition: [['pitch', 'Gramados'], ['reactions', 'Reações'], ['goalSkin', 'Tela de gol'], ['clashSkin', 'Aberturas']],
};
const KIND: Partial<Record<TypeKey, CosmeticKind>> = { frame: 'avatar-frame', cover: 'profile-cover', nameStyle: 'name-style', pitch: 'pitch', goalSkin: 'goal-skin', clashSkin: 'clash-skin' };
const EDITOR_CATEGORY: Partial<Record<TypeKey, AppearanceCategory>> = { avatar: 'avatar', frame: 'frame', cover: 'cover', nameStyle: 'nameStyle' };
const PER_PAGE = 6;
const AVATARS_PER_PAGE = 12;
const GRID = 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4';
const AVATAR_GRID = 'grid-cols-3 sm:grid-cols-4 xl:grid-cols-6';

/** Um item da grade: o que aparece no cartão, o nome e a chave (null é o padrão que toda conta tem). */
interface Entry { key: string | null; name: string; origin: string; preview: ReactNode; wide?: boolean; /** Fotos: a que grupo pertence. Personagens não mostram o nome no cartão. */ group?: AvatarGroup }
type AvatarGroup = 'characters' | 'players' | 'crests';

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string, number?][]; onChange: (next: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-1">
      {options.map(([key, text, count]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={cn('min-h-10 min-w-0 flex-1 rounded-lg px-2 text-caption font-bold transition-colors sm:text-sm', value === key ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)] shadow-sm' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}>
          {text}{count !== undefined ? <span className="ml-1.5 text-micro tabular-nums opacity-60">{count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** No celular a tela de gol é desenhada em 420 px fixos: em vez de cortar numa coluna estreita, reduz o desenho inteiro para a largura que há. No PC a prévia é a tela larga e se ajusta sozinha. */
function ScaledGoalSkin({ skinKey }: { skinKey: string | null }) {
  const pc = useMediaQuery('(min-width: 1024px)');
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      if (!box.current || !inner.current) return;
      const scale = Math.min(1, box.current.clientWidth / 420);
      setFit({ scale, height: inner.current.offsetHeight * scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  if (pc) return <div className="w-full"><GoalSkinShowcase skinKey={skinKey} /></div>;
  return (
    <div ref={box} className="w-full max-w-[300px]" style={{ height: fit.height || undefined }}>
      <div ref={inner} style={{ width: 420, transformOrigin: 'top left', transform: `scale(${fit.scale})` }}>
        <GoalSkinShowcase skinKey={skinKey} />
      </div>
    </div>
  );
}

export default function CosmeticsInventory({ initialType }: { initialType?: 'reactions' | 'goalSkin' | 'clashSkin' }) {
  const { account, updateProfile } = useAccount();
  const { album, equipPitch } = useAlbum();
  const [owned, setOwned] = useState<OwnedCosmetics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [group, setGroup] = useState<Group>(initialType ? 'competition' : 'profile');
  const [type, setType] = useState<TypeKey>(initialType ?? 'avatar');
  const changeGroup = (next: Group) => { setGroup(next); setType(TYPES[next][0][0]); };
  const [selected, setSelected] = useState<{ type: TypeKey; entry: Entry } | null>(null);
  const [editorCategory, setEditorCategory] = useState<AppearanceCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const [avatarGroup, setAvatarGroup] = useState<AvatarGroup>('characters');
  const accountId = account?.id ?? null;
  // De 1280px a grade tem 4 colunas (fotos 6): a página enche linhas inteiras, sem espaço vazio.
  const wide = useMediaQuery('(min-width: 1280px)');

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    setError(null);
    api<OwnedCosmetics>('/api/account/appearance')
      .then(next => { if (active) setOwned(next); })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar seus cosméticos.'); });
    return () => { active = false; };
  }, [accountId, attempt]);

  const equippedAvatar = account?.avatarKey ?? null;
  const equippedPitch = album?.pitchKey ?? DEFAULT_PITCH_KEY;
  const equippedGoalSkin = account?.goalSkinKey ?? null;
  const equippedClashSkin = account?.clashSkinKey ?? null;
  const avatarKey = account?.avatarKey ?? '';
  const ownedReactions = ownedReactionIds(account?.ownedReactionKeys);
  const reactionSet = normalizeReactionSet(account?.reactionKeys, ownedReactions);

  const entries = useMemo<Record<TypeKey, Entry[]>>(() => {
    const info = (kind: CosmeticKind, key: string) => cosmeticInfo(kind, key);
    const framePreview = (frameKey: string) => (
      <span className="relative grid size-20 place-items-center">
        <FramedAvatar frameKey={frameKey}>
          <span className="block size-[57px] overflow-hidden rounded-full" style={getFrameAvatarBackgroundStyle(frameKey)}>
            <ProfileAvatarImage avatarKey={avatarKey} className={cn('size-full', avatarKey.startsWith('player:') ? 'object-cover' : 'object-contain')} fallback={<UserRound size={20} aria-hidden="true" />} />
          </span>
        </FramedAvatar>
      </span>
    );
    const frameKeys = [...AVATAR_FRAMES.filter(frame => owned?.frames.includes(frame.key)).map(frame => frame.key), ...(owned?.frames ?? []).filter(key => clubOfRewardKey(key))];
    const coverKeys = new Set([...(owned?.covers ?? []), ...(album?.covers ?? [])]);
    const covers = [
      ...PROFILE_COVER_PRESETS.filter(cover => (cover.shopPrice === undefined && !cover.rewardOnly) || coverKeys.has(cover.key)).map(cover => cover.key),
      ...Array.from(coverKeys).filter(key => clubOfRewardKey(key)),
    ];
    const coverPreview = (key: string) => {
      const preset = PROFILE_COVER_PRESETS.find(cover => cover.key === key);
      const clubId = clubOfRewardKey(key);
      return (
        <span className="relative block aspect-[3/2] w-full overflow-hidden rounded-lg">
          {preset ? <img src={preset.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" /> : clubId ? <ClubCover clubId={clubId} className="absolute inset-0" /> : null}
        </span>
      );
    };
    const make = (kind: CosmeticKind, key: string, preview: ReactNode, wide?: boolean): Entry[] => {
      const found = info(kind, key);
      return found ? [{ key, name: found.name, origin: found.origin, preview, wide }] : [];
    };
    const nameKeys = NAME_STYLES.filter(style => owned?.nameStyles.includes(style.key)).map(style => style.key);
    const pitchKeys = (album?.pitches ?? []).filter(key => key !== DEFAULT_PITCH_KEY);
    const goalKeys = GOAL_SKINS.filter(skin => owned?.goalSkins.includes(skin.key)).map(skin => skin.key);
    const clashKeys = CLASH_SKIN_ITEMS.filter(skin => owned?.clashSkins?.includes(skin.key)).map(skin => skin.key);
    const avatarPreview = (key: string) => (
      <span className="relative block size-16 overflow-hidden rounded-full border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)]">
        <ProfileAvatarImage avatarKey={key} className={cn('size-full', key.startsWith('player:') ? 'object-cover' : 'object-contain')} fallback={<UserRound size={20} aria-hidden="true" />} />
      </span>
    );
    const avatarEntry = (key: string, name: string, origin: string, group: AvatarGroup): Entry => ({ key, name, origin, group, preview: avatarPreview(key) });
    const avatars: Entry[] = [
      ...PROFILE_AVATARS.map(avatar => avatarEntry(avatar.key, avatar.name, avatarOrigin(avatar.key) ?? 'Inicial', 'characters')),
      ...(album ? Array.from(album.stickers.keys()).filter(cardId => stickerLevel(album, cardId) === 5).flatMap(cardId => {
        const player = albumCard(cardId);
        return player ? [avatarEntry(profilePlayerAvatarKey(cardId), player.shortName, `Carta ${RARITY_LABEL[player.rarity]} no nível 5 do Álbum`, 'players')] : [];
      }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) : []),
      ...(album ? Array.from(album.completedPages).flatMap(pageId => {
        const page = CATALOG.pageById.get(pageId);
        const crest = page?.kind === 'club' && page.clubId ? getCrest(page.clubId) : null;
        return crest && page?.clubId ? [avatarEntry(profileCrestAvatarKey(page.clubId), crest.name, avatarOrigin(profileCrestAvatarKey(page.clubId)) ?? 'Álbum', 'crests')] : [];
      }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) : []),
    ];
    return {
      avatar: avatars,
      frame: frameKeys.flatMap(key => make('avatar-frame', key, framePreview(key))),
      cover: covers.flatMap(key => make('profile-cover', key, coverPreview(key), true)),
      nameStyle: nameKeys.flatMap(key => make('name-style', key, <span className="block w-full min-w-0 overflow-hidden font-ui text-xl font-bold text-[var(--ui-text)]"><StyledName name={account?.displayName ?? ''} styleKey={key} size="sm" className="w-full" /></span>)),
      pitch: [
        ...make('pitch', DEFAULT_PITCH_KEY, <PitchPreview theme={pitchThemeFor(DEFAULT_PITCH_KEY)} />, true),
        ...pitchKeys.flatMap(key => make('pitch', key, <PitchPreview theme={pitchThemeFor(key)} />, true)),
      ],
      reactions: ownedReactions.flatMap(id => make('reaction', id, <img src={`/reactions/${id}.webp`} alt="" draggable={false} className="h-16 w-auto" />)),
      goalSkin: [
        { key: null, name: 'Padrão', origin: 'Padrão de toda conta', preview: <span className="relative block h-24 w-[72px] overflow-hidden rounded-md border border-[var(--ui-line-subtle)] bg-[#05050a]"><span className="absolute inset-0 grid place-items-center font-ui text-lg font-black text-[#FFD700]">GOL</span></span> },
        ...goalKeys.flatMap(key => {
          const Scene = goalSkinStyleFor(key)?.scene;
          return make('goal-skin', key, <span className="relative block h-24 w-[72px] overflow-hidden rounded-md border border-[var(--ui-line-subtle)] bg-[#05050a]">{Scene ? <Scene h={560} /> : null}</span>);
        }),
      ],
      clashSkin: [
        { key: null, name: 'Padrão', origin: 'Padrão de toda conta', preview: <ClashSkinThumb skinKey={null} className="w-[72px]" /> },
        ...clashKeys.flatMap(key => make('clash-skin', key, <ClashSkinThumb skinKey={key} className="w-[72px]" />)),
      ],
    };
  }, [owned, album, avatarKey, account?.displayName, account?.ownedReactionKeys]);

  if (!account) return null;
  if (error && !owned) {
    return (
      <StatusBanner tone="danger" title="Não foi possível carregar os cosméticos">
        {error}{' '}
        <Button type="button" intent="secondary" size="small" onClick={() => setAttempt(value => value + 1)} className="ml-1">Tentar novamente</Button>
      </StatusBanner>
    );
  }
  if (!owned) return <Skeleton className="h-72 w-full rounded-2xl" aria-label="Carregando cosméticos" />;

  const countOf = (key: TypeKey) => entries[key].length;
  const isEquipped = (key: TypeKey, entry: Entry) => key === 'avatar' ? entry.key === equippedAvatar : key === 'pitch' ? (entry.key ?? DEFAULT_PITCH_KEY) === equippedPitch : key === 'goalSkin' ? entry.key === equippedGoalSkin : key === 'clashSkin' ? entry.key === equippedClashSkin : key === 'reactions' ? reactionSet.includes(entry.key as ReactionId) : false;

  const equip = async (key: TypeKey, entry: Entry) => {
    setBusy(true);
    try {
      if (key === 'pitch') await equipPitch(entry.key ?? DEFAULT_PITCH_KEY);
      else if (key === 'clashSkin') await updateProfile({ clashSkinKey: entry.key });
      else await updateProfile({ goalSkinKey: entry.key });
      toast.success(`${entry.name} equipado.`);
      setSelected(null);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Não foi possível equipar.');
    } finally {
      setBusy(false);
    }
  };
  const chooseReactions = (next: ReactionId[]) => { void updateProfile({ reactionKeys: next }).catch(cause => toast.error(cause instanceof Error ? cause.message : 'Não foi possível salvar as reações.')); };
  // Coloca a reação numa vaga da bandeja (se já estiver em outra, as duas trocam).
  const placeReaction = (id: ReactionId, slot: number) => {
    const next = [...reactionSet];
    const from = next.indexOf(id);
    if (from >= 0) next[from] = next[slot];
    next[slot] = id;
    chooseReactions(next);
  };

  const avatarCount = (kind: AvatarGroup) => entries.avatar.filter(entry => entry.group === kind).length;
  const body = () => {
    const list = type === 'avatar' ? entries.avatar.filter(entry => entry.group === avatarGroup) : entries[type];
    return (
      <div className="space-y-3">
      {type === 'avatar' ? (
        <Segmented label="Tipo de foto" value={avatarGroup} onChange={setAvatarGroup} options={[['characters', 'Personagens', avatarCount('characters')], ['players', 'Jogadores', avatarCount('players')], ['crests', 'Escudos', avatarCount('crests')]]} />
      ) : null}

      {type === 'reactions' ? (
        <div role="group" aria-label="Na partida" className="rounded-2xl border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] p-2">
          <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1"><p className="font-display text-sm leading-none tracking-caps text-[var(--ui-brand-strong)]">Na partida</p><p className="truncate text-micro text-[var(--ui-text-muted)]">Só em partidas entre jogadores</p></div>
          <div className="grid grid-cols-4 gap-2 xl:grid-cols-8 xl:gap-3">
            {reactionSet.map((id, index) => (
              <button key={index} type="button" aria-label={`Vaga ${index + 1}: ${cosmeticInfo('reaction', id)?.name}`} onClick={() => { const entry = entries.reactions.find(item => item.key === id); if (entry) setSelected({ type: 'reactions', entry }); }} className="relative grid aspect-square min-w-0 place-items-center rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] hover:border-[var(--ui-line-strong)]">
                <span aria-hidden="true" className="absolute left-1.5 top-0.5 text-[10px] font-black tabular-nums text-[var(--ui-text-faint)]">{index + 1}</span>
                <img src={`/reactions/${id}.webp`} alt="" draggable={false} className="h-12 w-auto xl:h-24" />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--ui-line-subtle)] px-4 py-3 text-sm text-[var(--ui-text-muted)]">
          {type === 'avatar' ? (avatarGroup === 'players' ? 'Leve uma carta do Álbum ao nível 5 para liberar a foto daquele jogador.' : 'Complete uma página de clube no Álbum para liberar o escudo como foto.') : 'Você ainda não tem itens desta categoria. Eles saem da loja, do passe da temporada, de eventos e de conquistas.'}
        </p>
      ) : (
        <ChoiceGrid key={`${type}-${avatarGroup}`} items={list} perPage={type === 'avatar' ? (wide ? 18 : AVATARS_PER_PAGE) : (wide ? 8 : PER_PAGE)} label={`Paginação de ${[...TYPES.profile, ...TYPES.competition].find(([key]) => key === type)?.[1].toLowerCase()}`} columns={type === 'avatar' ? AVATAR_GRID : GRID} render={entry => {
          const equipped = isEquipped(type, entry);
          return (
            <button key={entry.key ?? 'default'} type="button" aria-label={`${entry.name}${equipped ? ', equipado' : ''}`} onClick={() => setSelected({ type, entry })} className={cn(tileClass(equipped), 'justify-between', entry.wide ? 'p-2' : 'py-4')}>
              <span className="grid w-full flex-1 place-items-center">{entry.preview}</span>
              {entry.group === 'characters' ? null : <span className="max-w-full text-pretty text-center text-caption font-bold uppercase leading-tight tracking-wider text-[var(--ui-text-muted)] [overflow-wrap:anywhere]">{entry.name}</span>}
              {equipped ? <SelectedMark /> : null}
            </button>
          );
        }} />
      )}
      </div>
    );
  };
  const modalKind = selected ? KIND[selected.type] : undefined;
  const equipsHere = selected ? selected.type === 'pitch' || selected.type === 'goalSkin' || selected.type === 'clashSkin' : false;
  const equippedNow = selected ? isEquipped(selected.type, selected.entry) : false;

  return (
    <div className="space-y-4">
      {/* Seletor entre as duas seções, e as abas do jogo com os tipos da seção escolhida. */}
      <Segmented label="Seção de cosméticos" value={group} onChange={changeGroup} options={[['profile', 'Perfil'], ['competition', 'Competição']]} />
      <Tabs value={type} onValueChange={value => setType(value as TypeKey)}>
        <TabList aria-label={group === 'profile' ? 'Tipos de cosmético de perfil' : 'Tipos de cosmético de competição'} className="ui-tabs--equal">
          {TYPES[group].map(([key, text]) => <Tab key={key} value={key} aria-label={`${text}, ${countOf(key)}`} className="whitespace-nowrap">{text}<span aria-hidden="true" className={cn('ml-2 text-xs tabular-nums opacity-60', group === 'competition' && 'hidden sm:inline')}>{countOf(key)}</span></Tab>)}
        </TabList>
      </Tabs>
      {body()}

      <GameModal
        open={selected !== null}
        onOpenChange={open => { if (!open) setSelected(null); }}
        title={selected?.entry.group === 'characters' ? 'Personagem' : selected?.entry.name}
        subtitle={modalKind ? COSMETIC_KIND_LABEL[modalKind] : selected?.type === 'avatar' ? 'Foto' : undefined}
        closeLabel="Fechar cosmético"
        footer={selected && selected.type !== 'reactions' ? (
          <ModalActions>
            {equipsHere ? (
              <Button type="button" intent="primary" disabled={equippedNow} loading={busy} onClick={() => void equip(selected.type, selected.entry)}>
                {equippedNow ? <><Check size={15} aria-hidden="true" /> Equipado</> : 'Equipar'}
              </Button>
            ) : EDITOR_CATEGORY[selected.type] ? (
              <Button type="button" intent="primary" onClick={() => { setEditorCategory(EDITOR_CATEGORY[selected.type]!); setSelected(null); }}>Equipar no perfil</Button>
            ) : null}
          </ModalActions>
        ) : undefined}
      >
        {selected ? (
          <div className="space-y-4">
            <div className={cn('mx-auto flex w-full justify-center py-2', selected.type === 'goalSkin' || selected.type === 'clashSkin' ? 'max-w-sm lg:max-w-[880px]' : 'max-w-sm')}>
              {selected.type === 'clashSkin' ? <ClashSkinShowcase key={selected.entry.key ?? 'default'} skinKey={selected.entry.key} /> : selected.type === 'goalSkin' ? <ScaledGoalSkin key={selected.entry.key ?? 'default'} skinKey={selected.entry.key} /> : selected.type === 'pitch' ? (
                <div className="w-full"><PitchPreview theme={pitchThemeFor(selected.entry.key ?? DEFAULT_PITCH_KEY)} animated /></div>
              ) : (
                <div className={cn('w-full', selected.type === 'cover' ? '' : 'flex justify-center')} style={selected.type === 'cover' ? undefined : { zoom: 1.8 }}>{selected.entry.preview}</div>
              )}
            </div>
            {selected.type === 'reactions' ? (
              <div className="border-t border-[var(--ui-line-subtle)] pt-3">
                <p className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">{reactionSet.includes(selected.entry.key as ReactionId) ? `Está na vaga ${reactionSet.indexOf(selected.entry.key as ReactionId) + 1}. Escolha outra vaga para mudar de posição` : 'Colocar na partida'}</p>
                <div role="group" aria-label="Vagas da bandeja" className="mt-2 grid grid-cols-4 gap-2">
                  {reactionSet.map((id, index) => {
                    const here = id === selected.entry.key;
                    return (
                      <button key={index} type="button" aria-pressed={here} aria-label={`Colocar na vaga ${index + 1}`} onClick={() => placeReaction(selected.entry.key as ReactionId, index)} className={cn('relative grid aspect-square min-w-0 place-items-center rounded-xl border bg-[var(--ui-surface-1)] transition-colors', here ? 'border-[var(--ui-brand)] ring-2 ring-[var(--ui-brand)]/35' : 'border-[var(--ui-line-subtle)] hover:border-[var(--ui-line-strong)]')}>
                        <span aria-hidden="true" className="absolute left-1.5 top-0.5 text-[10px] font-black tabular-nums text-[var(--ui-text-faint)]">{index + 1}</span>
                        <img src={`/reactions/${id}.webp`} alt="" draggable={false} className="h-10 w-auto" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <div className="border-t border-[var(--ui-line-subtle)] pt-3">
              <p className="text-caption font-bold uppercase tracking-wider text-[var(--ui-text-faint)]">Como foi obtido</p>
              <p className="mt-1 text-body-sm leading-ui-normal text-[var(--ui-text)]">{selected.entry.origin}</p>
            </div>
          </div>
        ) : null}
      </GameModal>

      <AppearanceEditor open={editorCategory !== null} onOpenChange={open => { if (!open) setEditorCategory(null); }} initialCategory={editorCategory ?? 'avatar'} />
    </div>
  );
}
