import { AVATAR_FRAME_BY_KEY, GAME_EVENTS } from './game/events';
import { ASCENSAO_GODS, ascensaoKey } from './game/ascensaoCatalog';
import { clubOfRewardKey } from './game/clubRewards';
import { clubColors } from './game/clubColors';
import { SEASON_THEMES, seasonLabel } from './game/seasons';

/** The public look of an account, shown on its player card in an online room. */
export interface RoomPlayerProfile {
  avatarKey: string;
  avatarUrl: string | null;
  avatarBackgroundKey: string;
  avatarFrameKey: string | null;
  nameStyleKey: string | null;
  /** Profile cover shown behind the player's card. Optional for old room snapshots. */
  coverKey?: string;
  coverUrl?: string | null;
  /** Goal screen skin of this player (null = the default screen). Frozen into the team at the draft, like the pitch. */
  goalSkinKey?: string | null;
  /** Skin da abertura da partida deste jogador (null = a padrão). Congelada no time no draft, como o gramado. */
  clashSkinKey?: string | null;
  /** Reações ganhas (fora das 8 iniciais): a sala só entrega a reação que o remetente tem. */
  ownedReactionKeys?: string[];
  /** Pitch of this player's home matches: the last one chosen, until the setup picks another. */
  pitchKey?: string | null;
  /** Pitch skins the account owns, so the room can accept the one chosen before the draft. */
  ownedPitchKeys?: string[];
}

export const PROFILE_AVATAR_BACKGROUNDS = [
  { key: 'graphite', label: 'Grafite', color: '#252737' },
  { key: 'ocean', label: 'Azul oceano', color: '#1d3f58' },
  { key: 'teal', label: 'Verde-petróleo', color: '#20544e' },
  { key: 'forest', label: 'Verde floresta', color: '#354b35' },
  { key: 'crimson', label: 'Vermelho', color: '#63313a' },
  { key: 'violet', label: 'Violeta', color: '#493664' },
  { key: 'gold', label: 'Dourado', color: '#69551f' },
  { key: 'rose', label: 'Rosa', color: '#693d56' },
  { key: 'jardim-de-jade', label: 'Jardim de Jade', color: '#10291f', image: '/profile-backgrounds/jardim-de-jade.webp', eventOnly: true },
  { key: 'prisma-fraturado', label: 'Prisma Fraturado', color: '#15132b', image: '/profile-backgrounds/prisma-fraturado.webp', eventOnly: true },
  { key: 'reliquia-do-deserto', label: 'Relíquia do Deserto', color: '#38251b', image: '/profile-backgrounds/reliquia-do-deserto.webp', eventOnly: true },
] as const;

type ProfileAvatarBackgroundKey = (typeof PROFILE_AVATAR_BACKGROUNDS)[number]['key'];

export const DEFAULT_PROFILE_AVATAR_BACKGROUND_KEY: ProfileAvatarBackgroundKey = 'graphite';

export function getProfileAvatarBackground(key: string) {
  return PROFILE_AVATAR_BACKGROUNDS.find(background => background.key === key)
    ?? PROFILE_AVATAR_BACKGROUNDS[0];
}

export function getProfileAvatarBackgroundStyle(key: string) {
  const background = getProfileAvatarBackground(key);
  const image = 'image' in background ? background.image : undefined;
  return {
    backgroundColor: background.color,
    ...(image ? {
      backgroundImage: `url("${image}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    } : {}),
  };
}

export function isEventProfileAvatarBackground(key: string): boolean {
  return PROFILE_AVATAR_BACKGROUNDS.some(background => background.key === key && 'eventOnly' in background && background.eventOnly);
}

export function normalizeProfileAvatarBackgroundKey(key: string): ProfileAvatarBackgroundKey {
  return getProfileAvatarBackground(key).key;
}

export function isProfileAvatarBackgroundKey(key: string): key is ProfileAvatarBackgroundKey {
  return PROFILE_AVATAR_BACKGROUNDS.some(background => background.key === key);
}

/** The source shown for a locked frame; rewardOnly alone does not identify a season reward. */
export function getAvatarFrameSourceLabel(frameKey: string): string | null {
  const frame = AVATAR_FRAME_BY_KEY.get(frameKey);
  if (!frame) return null;

  const event = GAME_EVENTS.find(item => item.frameKey === frameKey);
  if (event) return `Evento ${event.name}`;

  const season = Object.entries(SEASON_THEMES).find(([, theme]) => theme.frameKey === frameKey)?.[0];
  if (season !== undefined) return seasonLabel(Number(season));

  if (frame.shopPrice !== undefined) return 'Disponível na loja';
  return frame.rewardOnly ?? 'Recompensa exclusiva';
}

/* ── The avatar background now comes from the frame ──────────────────────────────────────────
   Each frame has one fixed background (no separate picker): its own artwork when it has one,
   otherwise a deep tint of the frame's colour (a club frame: of the club's colour). Without a
   frame the avatar sits on the default graphite. */

const FRAME_BACKGROUND_IMAGES: Record<string, string> = {
  'jardim-de-jade': '/profile-backgrounds/jardim-de-jade.webp',
  'prisma-fraturado': '/profile-backgrounds/prisma-fraturado.webp',
  'reliquia-do-deserto': '/profile-backgrounds/reliquia-do-deserto.webp',
  'noites-de-neon': '/profile-backgrounds/noites-de-neon.webp',
  // Panteão do Olimpo: cada acabamento traz o seu fundo.
  'coracao-olimpo-bronze': '/profile-backgrounds/coracao-olimpo-bronze.webp',
  'coracao-olimpo-prata': '/profile-backgrounds/coracao-olimpo-prata.webp',
  'coracao-olimpo-ouro': '/profile-backgrounds/coracao-olimpo-ouro.webp',
  'coracao-olimpo-imortais': '/profile-backgrounds/coracao-olimpo-imortais.webp',
  'coracao-olimpo-doze': '/profile-backgrounds/coracao-olimpo-doze.webp',
  'coracao-olimpo-divino': '/profile-backgrounds/coracao-olimpo-divino.webp',
  // Temporada 1 (Valhalla): cada moldura traz o seu fundo.
  valhalla: '/profile-backgrounds/valhalla.webp',
  'valhalla-corvos': '/profile-backgrounds/valhalla-corvos.webp',
  'valhalla-dourada': '/profile-backgrounds/valhalla-dourada.webp',
  'valhalla-yggdrasil': '/profile-backgrounds/valhalla-yggdrasil.webp',
  'valhalla-escudos': '/profile-backgrounds/valhalla-escudos.webp',
  // Ascensão dos Deuses: o fundo do avatar de cada moldura.
  ...Object.fromEntries(ASCENSAO_GODS.map(god => [ascensaoKey(god.id), `/profile-backgrounds/ascensao/${god.id}.webp`])),
};

/** A deep version of a colour: mostly the dark base, with a share of the colour. */
function deepTint(hex: string, share = 0.28): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return PROFILE_AVATAR_BACKGROUNDS[0].color;
  const value = parseInt(match[1], 16);
  const base = [0x10, 0x11, 0x1c];
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel, i) => Math.round(base[i] * (1 - share) + channel * share));
  return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** The fixed background behind the avatar for a frame (null = no frame). */
export function getFrameAvatarBackgroundStyle(frameKey: string | null | undefined) {
  const fallback = { backgroundColor: PROFILE_AVATAR_BACKGROUNDS[0].color };
  if (!frameKey) return fallback;
  const image = FRAME_BACKGROUND_IMAGES[frameKey];
  const frame = AVATAR_FRAME_BY_KEY.get(frameKey);
  const club = clubOfRewardKey(frameKey);
  const color = frame ? deepTint(frame.color) : club ? deepTint(clubColors(club).primary, 0.34) : null;
  if (!color && !image) return fallback;
  return {
    backgroundColor: color ?? PROFILE_AVATAR_BACKGROUNDS[0].color,
    ...(image ? { backgroundImage: `url("${image}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
  };
}
