import { getCrest } from '@shared/game/crests';
import {
  PROFILE_AVATARS,
  profileCrestIdFromAvatarKey,
  profilePatronGodIdFromAvatarKey,
  profilePlayerIdFromAvatarKey,
} from '@shared/profileAvatars';

export {
  DEFAULT_PROFILE_AVATAR_KEY,
  PROFILE_AVATARS,
  normalizeProfileAvatarKey,
  PATRON_AVATARS,
  profileCrestAvatarKey,
  profileCrestIdFromAvatarKey,
  profilePatronAvatarKey,
  profilePatronGodIdFromAvatarKey,
  profilePlayerAvatarKey,
  profilePlayerIdFromAvatarKey,
} from '@shared/profileAvatars';

/** Returns a direct image URL for starter and club portraits. Player portraits use PlayerPortrait's fallback chain. */
export function resolveProfileAvatarImage(key: string): string | null {
  const starter = PROFILE_AVATARS.find(avatar => avatar.key === key);
  if (starter) return starter.src;

  const patronGod = profilePatronGodIdFromAvatarKey(key);
  if (patronGod) return `/avatars/olimpo/${patronGod}.webp`;

  const crestId = profileCrestIdFromAvatarKey(key);
  if (crestId) return getCrest(crestId)?.url ?? PROFILE_AVATARS[0].src;

  if (profilePlayerIdFromAvatarKey(key)) return null;
  return PROFILE_AVATARS[0]?.src ?? null;
}
