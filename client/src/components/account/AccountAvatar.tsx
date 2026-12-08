// UCL Immortals — an account's avatar (photo on its background colour) with its frame.
// Shared by lists that show other players: the online lobby, rankings, friends.

import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import { profilePlayerIdFromAvatarKey } from '../../lib/profileAvatars';
import { cn } from '../../lib/utils';
import FramedAvatar from './AvatarFrame';
import ProfileAvatarImage from './ProfileAvatarImage';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts.at(-1)?.[0]}` : parts[0]?.slice(0, 2) ?? '?').toUpperCase();
}

function showFallback(event: { currentTarget: HTMLImageElement }) {
  event.currentTarget.style.display = 'none';
  const fallback = event.currentTarget.previousElementSibling as HTMLElement | null;
  if (fallback) fallback.hidden = false;
}

export default function AccountAvatar({ name, avatarKey, avatarUrl, backgroundKey, frameKey, sizeClassName = 'size-12', balanced = false }: {
  name: string;
  avatarKey: string;
  avatarUrl?: string | null;
  backgroundKey: string;
  frameKey?: string | null;
  /** Tailwind size of the round photo (the frame is drawn around it). */
  sizeClassName?: string;
  balanced?: boolean;
}) {
  const playerPortrait = !!profilePlayerIdFromAvatarKey(avatarKey);
  return (
    <FramedAvatar frameKey={frameKey} balanced={balanced}>
      <div
        role="img"
        aria-label={`Foto de ${name}`}
        className={cn('relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ui-line-strong)] font-bold text-[var(--ui-text)]', sizeClassName)}
        style={getFrameAvatarBackgroundStyle(frameKey)}
      >
        {avatarUrl ? <>
          <span aria-hidden="true" hidden>{initials(name)}</span>
          <img key={avatarUrl} src={avatarUrl} alt="" className="absolute inset-0 size-full object-cover" onError={showFallback} />
        </> : <ProfileAvatarImage
          avatarKey={avatarKey}
          className={cn('absolute inset-0 size-full', playerPortrait ? 'object-cover' : 'object-contain')}
          fallback={<span className="absolute inset-0 flex items-center justify-center">{initials(name)}</span>}
        />}
      </div>
    </FramedAvatar>
  );
}
