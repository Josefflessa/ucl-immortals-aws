import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import PlayerPortrait from '../game/PlayerPortrait';
import { profileCrestIdFromAvatarKey, profilePlayerIdFromAvatarKey, resolveProfileAvatarImage } from '../../lib/profileAvatars';
import { getCrest } from '@shared/game/crests';

export default function ProfileAvatarImage({
  avatarKey,
  alt = '',
  className,
  style,
  loading = 'lazy',
  fallback,
}: {
  avatarKey: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  loading?: 'eager' | 'lazy';
  fallback?: ReactNode;
}) {
  const playerId = profilePlayerIdFromAvatarKey(avatarKey);
  const crestId = profileCrestIdFromAvatarKey(avatarKey);
  const image = resolveProfileAvatarImage(avatarKey);
  const [failedImage, setFailedImage] = useState<string | null>(null);

  useEffect(() => setFailedImage(null), [image]);

  if (playerId) {
    return <PlayerPortrait playerId={playerId} alt={alt} lowRes loading={loading} className={className} style={style ?? { objectPosition: 'center top', scale: '0.96' }} fallback={fallback} />;
  }
  if (!image || failedImage === image) return <>{fallback ?? null}</>;

  const imageStyle = style ?? (crestId && getCrest(crestId)?.clipToCircle ? { borderRadius: '50%' } : undefined);
  return <img key={image} src={image} alt={alt} className={className} style={imageStyle} loading={loading} decoding="async" draggable={false} onError={() => setFailedImage(image)} />;
}
