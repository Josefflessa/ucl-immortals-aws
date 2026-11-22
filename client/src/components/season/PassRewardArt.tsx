// UCL Immortals — what a season pass reward looks like: a picture and a name for each kind.

import { ALBUM_TIER_META } from '@shared/game/album';
import { AVATAR_FRAME_BY_KEY } from '@shared/game/events';
import { NAME_STYLE_BY_KEY } from '@shared/game/nameStyles';
import { PITCH_SKIN_BY_KEY } from '@shared/game/pitchSkins';
import { GOAL_SKIN_BY_KEY } from '@shared/game/goalSkins';
import { CLASH_SKIN_BY_KEY } from '@shared/game/clashSkins';
import { ClashSkinThumb } from '../motion/ClashSkinPreview';
import { goalSkinStyleFor } from '../game/match/goalSkinStyles';
import { reactionLabel, type ReactionId } from '@shared/reactions';
import { getFrameAvatarBackgroundStyle } from '@shared/profileAppearance';
import type { PassReward } from '@shared/game/seasonPass';
import { getProfileCover } from '../../lib/profileCovers';
import { pitchThemeFor } from '../game/pitch/pitchThemes';
import { CoinAmount, ItemArt } from '../album/AlbumPieces';
import FramedAvatar from '../account/AvatarFrame';
import StyledName from '../account/StyledName';

export const COSMETIC_KIND_LABEL = {
  'name-style': 'Estilo de nome',
  'avatar-frame': 'Moldura',
  'profile-cover': 'Fundo de perfil',
  pitch: 'Gramado',
  'goal-skin': 'Tela de gol',
  'clash-skin': 'Abertura da partida',
  reaction: 'Reação',
} as const;

export function passRewardLabel(reward: PassReward): string {
  switch (reward.kind) {
    case 'coins': return `${reward.amount.toLocaleString('pt-BR')} moedas`;
    case 'pack': return `Pacote ${ALBUM_TIER_META[reward.tier].label}`;
    case 'envelope': return `Envelope ${ALBUM_TIER_META[reward.tier].label}`;
    case 'cosmetic': {
      const name = reward.cosmetic === 'name-style' ? NAME_STYLE_BY_KEY.get(reward.key)?.name
        : reward.cosmetic === 'avatar-frame' ? AVATAR_FRAME_BY_KEY.get(reward.key)?.name
          : reward.cosmetic === 'profile-cover' ? getProfileCover(reward.key).name
            : reward.cosmetic === 'goal-skin' ? GOAL_SKIN_BY_KEY.get(reward.key)?.name
              : reward.cosmetic === 'clash-skin' ? CLASH_SKIN_BY_KEY.get(reward.key)?.name
              : reward.cosmetic === 'reaction' ? reactionLabel(reward.key as ReactionId)
                : PITCH_SKIN_BY_KEY.get(reward.key)?.name;
      return `${COSMETIC_KIND_LABEL[reward.cosmetic]} ${name ?? ''}`.trim();
    }
  }
}

export function PassRewardArt({ reward, size = 52 }: { reward: PassReward; size?: number }) {
  if (reward.kind === 'coins') return <CoinAmount value={reward.amount} size={Math.round(size * 0.42)} className="text-sm" />;
  if (reward.kind === 'pack' || reward.kind === 'envelope') return <ItemArt itemKey={`${reward.kind}:${reward.tier}`} height={size} />;
  if (reward.cosmetic === 'name-style') {
    return <span className="max-w-full truncate text-sm"><StyledName name="Nome" styleKey={reward.key} size="sm" /></span>;
  }
  if (reward.cosmetic === 'avatar-frame') {
    return (
      <FramedAvatar frameKey={reward.key} className="block">
        <span className="block rounded-full" style={{ width: size * 0.72, height: size * 0.72, ...getFrameAvatarBackgroundStyle(reward.key) }} />
      </FramedAvatar>
    );
  }
  if (reward.cosmetic === 'profile-cover') {
    return <img src={getProfileCover(reward.key).src} alt="" draggable={false} className="rounded-md border border-white/10 object-cover" style={{ width: size * 1.3, height: size * 0.86 }} />;
  }
  if (reward.cosmetic === 'reaction') return <img src={`/reactions/${reward.key}.webp`} alt="" draggable={false} className="w-auto object-contain" style={{ height: size }} />;
  if (reward.cosmetic === 'clash-skin') return <ClashSkinThumb skinKey={reward.key} style={{ width: size * 0.78 }} />;
  if (reward.cosmetic === 'goal-skin') {
    const Scene = goalSkinStyleFor(reward.key)?.scene;
    return (
      <span className="relative block overflow-hidden rounded-md border border-white/15 bg-[#05050a]" style={{ width: size * 0.78, height: size * 1.04 }}>
        {Scene ? <Scene h={560} /> : null}
      </span>
    );
  }
  const theme = pitchThemeFor(reward.key);
  return (
    <span className="relative block overflow-hidden rounded-md border border-white/15" style={{ width: size * 1.2, height: size * 0.8, background: `linear-gradient(90deg, ${theme.grass[0]} 0 50%, ${theme.grass[1]} 50% 100%)` }} aria-hidden="true">
      <span className="absolute inset-[10%] rounded-[3px] border" style={{ borderColor: theme.line }} />
      <span className="absolute left-1/2 top-1/2 size-[28%] -translate-x-1/2 -translate-y-1/2 rounded-full border" style={{ borderColor: theme.line }} />
    </span>
  );
}
