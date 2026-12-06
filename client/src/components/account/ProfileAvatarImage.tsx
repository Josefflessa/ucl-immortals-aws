import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import PlayerPortrait from '../game/PlayerPortrait';
import { UNIQUE_STYLE } from '../game/PlayerCard';
import { avatarCropStyle, DEFAULT_CROP, measureSubjectBounds, peekSubjectBounds, type SubjectBounds } from '../../lib/uniqueAvatarCrop';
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

  // Única: enquadra pelo jogador, não pelo topo do render (que tem espaço vazio).
  const uniqueRender = playerId ? UNIQUE_STYLE[playerId]?.render : undefined;
  const [bounds, setBounds] = useState<SubjectBounds | null | undefined>(() => uniqueRender ? peekSubjectBounds(uniqueRender) : undefined);
  useEffect(() => {
    if (!uniqueRender) return setBounds(undefined);
    let live = true;
    void measureSubjectBounds(uniqueRender).then(b => live && setBounds(b));
    return () => { live = false; };
  }, [uniqueRender]);

  if (playerId) {
    const framing = bounds ? avatarCropStyle(bounds) : DEFAULT_CROP;
    return <PlayerPortrait playerId={playerId} alt={alt} lowRes loading={loading} className={className} style={style ?? framing} fallback={fallback} />;
  }
  if (!image || failedImage === image) return <>{fallback ?? null}</>;

  const imageStyle = style ?? (crestId && getCrest(crestId)?.clipToCircle ? { borderRadius: '50%' } : undefined);
  return <img key={image} src={image} alt={alt} className={className} style={imageStyle} loading={loading} decoding="async" draggable={false} onError={() => setFailedImage(image)} />;
}
