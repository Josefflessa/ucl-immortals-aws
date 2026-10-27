/** Starter profile portraits available to every account. */
export const PROFILE_AVATARS = [
  { key: 'mark-evans', name: 'Mark Evans', src: '/avatars/inazuma/mark-evans.webp' },
  { key: 'axel-blaze', name: 'Axel Blaze', src: '/avatars/inazuma/axel-blaze.webp' },
  { key: 'jude-sharp', name: 'Jude Sharp', src: '/avatars/inazuma/jude-sharp.webp' },
  { key: 'nathan-swift', name: 'Nathan Swift', src: '/avatars/inazuma/nathan-swift.webp' },
  { key: 'jack-wallside', name: 'Jack Wallside', src: '/avatars/inazuma/jack-wallside.webp' },
  { key: 'kevin-dragonfly', name: 'Kevin Dragonfly', src: '/avatars/inazuma/kevin-dragonfly.webp' },
  { key: 'tod-ironside', name: 'Tod Ironside', src: '/avatars/inazuma/tod-ironside.webp' },
  { key: 'steve-grim', name: 'Steve Grim', src: '/avatars/inazuma/steve-grim.webp' },
  { key: 'maxwell-carson', name: 'Maxwell Carson', src: '/avatars/inazuma/maxwell-carson.webp' },
  { key: 'tim-saunders', name: 'Tim Saunders', src: '/avatars/inazuma/tim-saunders.webp' },
  { key: 'sam-kincaid', name: 'Sam Kincaid', src: '/avatars/inazuma/sam-kincaid.webp' },
  { key: 'shawn-froste', name: 'Shawn Froste', src: '/avatars/inazuma/shawn-froste.webp' },
  { key: 'erik-eagle', name: 'Erik Eagle', src: '/avatars/inazuma/erik-eagle.webp' },
  { key: 'bobby-shearer', name: 'Bobby Shearer', src: '/avatars/inazuma/bobby-shearer.webp' },
  { key: 'celia-hills', name: 'Celia Hills', src: '/avatars/inazuma/celia-hills.webp' },
  { key: 'joseph-king', name: 'Joseph King', src: '/avatars/inazuma/joseph-king.webp' },
] as const;

export const DEFAULT_PROFILE_AVATAR_KEY = PROFILE_AVATARS[0].key;
const STARTER_AVATAR_KEYS = new Set<string>(PROFILE_AVATARS.map(avatar => avatar.key));
const DYNAMIC_AVATAR_ID_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/;

export function profilePlayerAvatarKey(playerId: string): string {
  return `player:${playerId}`;
}

export function profileCrestAvatarKey(clubId: string): string {
  return `crest:${clubId}`;
}

export function profilePlayerIdFromAvatarKey(key: string): string | null {
  const playerId = key.startsWith('player:') ? key.slice('player:'.length) : '';
  return DYNAMIC_AVATAR_ID_RE.test(playerId) ? playerId : null;
}

export function profileCrestIdFromAvatarKey(key: string): string | null {
  const clubId = key.startsWith('crest:') ? key.slice('crest:'.length) : '';
  return DYNAMIC_AVATAR_ID_RE.test(clubId) ? clubId : null;
}

export function isStarterProfileAvatarKey(key: string): boolean {
  return STARTER_AVATAR_KEYS.has(key);
}

/** Unknown legacy portrait keys now resolve to the default starter portrait. */
export function normalizeProfileAvatarKey(key: string): string {
  if (isStarterProfileAvatarKey(key) || profilePlayerIdFromAvatarKey(key) || profileCrestIdFromAvatarKey(key)) return key;
  return DEFAULT_PROFILE_AVATAR_KEY;
}

export function isProfileAvatarKey(key: string): boolean {
  return normalizeProfileAvatarKey(key) === key;
}
