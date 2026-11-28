// UCL Immortals — full screen preview of a cosmetic reward of the season pass, shown the way it will look
// on the player's own account: a frame around their avatar, a cover as the profile header, a name style on
// their name, a pitch as the live field. It only shows. Collecting stays on the pass.

import type { ReactNode } from 'react';
import { useAccount } from '../../contexts/AccountContext';
import type { PassReward } from '@shared/game/seasonPass';
import { getProfileCover } from '../../lib/profileCovers';
import { pitchThemeFor } from '../game/pitch/pitchThemes';
import { PitchPreview } from '../game/pitch/LivePitch';
import AccountAvatar from '../account/AccountAvatar';
import StyledName from '../account/StyledName';
import { GameModal } from '../../design-system';
import { GoalSkinShowcase } from '../motion/GoalSkins';
import { ClashSkinShowcase } from '../motion/ClashSkinPreview';
import { COSMETIC_KIND_LABEL, passRewardLabel } from './PassRewardArt';

// The kind goes in the subtitle, so the title carries only the item's own name.
const rewardName = (reward: Cosmetic) => passRewardLabel(reward).slice(COSMETIC_KIND_LABEL[reward.cosmetic].length).trim();

type Cosmetic = Extract<PassReward, { kind: 'cosmetic' }>;

export default function PassRewardPreview({ reward, level, imortal, subtitle, onClose }: {
  reward: Cosmetic | null;
  /** Passe: nível e trilha formam o subtítulo. */
  level?: number;
  imortal?: boolean;
  /** Fora do passe (eventos): subtítulo próprio, no lugar de nível e trilha. */
  subtitle?: ReactNode;
  onClose: () => void;
}) {
  const { account } = useAccount();
  const name = account?.displayName || account?.username || 'Seu nome';
  const avatar = (frameKey: string | null | undefined, className: string) => (
    <AccountAvatar name={name} avatarKey={account?.avatarKey ?? ''} avatarUrl={account?.avatarUrl} backgroundKey={account?.avatarBackgroundKey ?? 'graphite'} frameKey={frameKey} sizeClassName={className} />
  );
  return (
    <GameModal
      open={reward !== null}
      onOpenChange={open => { if (!open) onClose(); }}
      size="full"
      className="clash-choice-preview"
      title={reward ? rewardName(reward).toUpperCase() : ''}
      subtitle={reward ? (subtitle ?? <span>{COSMETIC_KIND_LABEL[reward.cosmetic]} · {imortal ? 'Trilha Premium' : 'Trilha gratuita'} · nível {level}</span>) : undefined}
      closeLabel="Fechar visualização"
    >
      {reward ? (
        <div className="mx-auto grid min-h-[calc(100dvh-170px)] w-full max-w-[720px] content-center place-items-center gap-6 pb-10 pt-6">
          {reward.cosmetic === 'avatar-frame' ? <div className="py-6">{avatar(reward.key, 'size-56')}</div> : null}

          {reward.cosmetic === 'profile-cover' ? (
            <div className="w-full overflow-hidden rounded-2xl border border-[var(--ui-line-subtle)]">
              <div className="relative aspect-[3/2] w-full">
                <img src={getProfileCover(reward.key).src} alt={getProfileCover(reward.key).name} className="absolute inset-0 size-full object-cover" draggable={false} />
              </div>
            </div>
          ) : null}

          {reward.cosmetic === 'name-style' ? (
            <div className="grid w-full place-items-center gap-5 rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-4 py-14">
              <span className="max-w-full truncate text-5xl"><StyledName name={name} styleKey={reward.key} /></span>
              <span className="max-w-full truncate text-xl"><StyledName name={name} styleKey={reward.key} size="sm" /></span>
            </div>
          ) : null}

          {reward.cosmetic === 'goal-skin' ? <GoalSkinShowcase skinKey={reward.key} /> : null}

          {reward.cosmetic === 'clash-skin' ? <ClashSkinShowcase skinKey={reward.key} allowUpscale maxViewportHeightRatio={0.78} /> : null}

          {reward.cosmetic === 'reaction' ? (
            <div className="grid w-full place-items-center gap-5 rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] px-4 py-12">
              <img src={`/reactions/${reward.key}.webp`} alt={rewardName(reward)} draggable={false} className="h-auto w-full max-w-[340px] object-contain" />
            </div>
          ) : null}

          {reward.cosmetic === 'pitch' ? (
            <div className="w-full">
              <PitchPreview theme={pitchThemeFor(reward.key)} animated />
            </div>
          ) : null}
        </div>
      ) : null}
    </GameModal>
  );
}
