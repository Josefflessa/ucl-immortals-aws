// The profile's look, shared by the profile screen and the inventory's appearance editor: the cover
// behind it and the framed avatar.
import FramedAvatar from './AvatarFrame';
import ProfileAvatarImage from './ProfileAvatarImage';
import { ClubCover } from './ClubRewards';
import { getProfileCover } from '../../lib/profileCovers';
import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { clubOfRewardKey } from '@shared/game/clubRewards';
import { cn } from '../../lib/utils';

/**
 * Portraits have transparent backgrounds, so the initials fallback must not sit
 * behind them (it showed through around the character). Reveal it only if the
 * image fails to load.
 */
export function showAvatarFallback(event: { currentTarget: HTMLImageElement }) {
  event.currentTarget.style.display = 'none';
  const fallback = event.currentTarget.previousElementSibling as HTMLElement | null;
  if (fallback) fallback.hidden = false;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts.at(-1)?.[0]}` : parts[0]?.slice(0, 2) ?? '?').toUpperCase();
}

/** The cover drawn behind a profile when it is a completed club's (an album reward). */
export function ProfileCoverLayer({ coverKey, coverUrl, dim = true }: { coverKey: string; coverUrl?: string | null; dim?: boolean }) {
  const clubId = coverUrl ? null : clubOfRewardKey(coverKey);
  if (!clubId) return null;
  return (
    <>
      <ClubCover clubId={clubId} className="absolute inset-0 -z-10" />
      {dim ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" style={{ backgroundImage: 'linear-gradient(180deg, rgba(7,9,16,0) 0%, rgba(7,9,16,.3) 46%, rgba(7,9,16,.86) 100%)' }} /> : null}
    </>
  );
}

export function profileCoverStyle(coverKey: string, coverUrl?: string | null, dim = true) {
  // A completed club's cover is drawn in code (ProfileCoverLayer), not an image.
  if (!coverUrl && clubOfRewardKey(coverKey)) return {};
  const imageUrl = coverUrl ?? getProfileCover(coverKey).src;
  const safeImageUrl = imageUrl.replace(/["\\\n\r]/g, character => `\\${character}`);
  return {
    backgroundImage: dim
      ? `linear-gradient(180deg, rgba(7,9,16,.14) 0%, rgba(7,9,16,.48) 46%, rgba(7,9,16,.9) 100%), linear-gradient(90deg, rgba(7,9,16,.58), rgba(7,9,16,.18)), url("${safeImageUrl}")`
      : `url("${safeImageUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundOrigin: 'border-box',
    backgroundClip: 'border-box',
  } as const;
}

/** A profile cover behind a list card, under a dark veil that keeps the text readable. Club covers (drawn in code) get ProfileCoverLayer instead. */
export function profileCardBackdrop(coverKey: string | undefined, coverUrl?: string | null) {
  if (!coverKey && !coverUrl) return {};
  if (!coverUrl && coverKey && clubOfRewardKey(coverKey)) return {};
  const imageUrl = coverUrl ?? getProfileCover(coverKey as string).src;
  const safeImageUrl = imageUrl.replace(/["\\\n\r]/g, character => `\\${character}`);
  return {
    backgroundImage: `linear-gradient(90deg, rgba(8,8,16,.96) 0%, rgba(8,8,16,.86) 55%, rgba(8,8,16,.72) 100%), url("${safeImageUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundOrigin: 'border-box',
    backgroundClip: 'border-box',
  } as const;
}

export function profileAvatar(avatarUrl: string | null, avatarKey: string, name: string, backgroundKey: string, frameKey?: string | null, size = 'size-24') {
  const playerPortrait = avatarKey.startsWith('player:');
  return (
    <FramedAvatar frameKey={frameKey}><div
      role="img"
      aria-label={`Foto de ${name}`}
      className={cn(size, 'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--ui-brand)]/60 text-3xl font-black text-[var(--ui-text)]')}
      style={getFrameAvatarBackgroundStyle(frameKey)}
    >
      {avatarUrl ? <>
        <span aria-hidden="true" hidden>{initials(name)}</span>
        <img key={avatarUrl} src={avatarUrl} alt="" className="absolute inset-0 size-full object-cover" onError={showAvatarFallback} />
      </> : <ProfileAvatarImage
        avatarKey={avatarKey}
        className={cn('absolute inset-0 size-full', playerPortrait ? 'object-cover' : 'object-contain')}
        fallback={<span className="absolute inset-0 flex items-center justify-center">{initials(name)}</span>}
      />}
    </div></FramedAvatar>
  );
}
