// UCL Immortals — the offer of the Imortal track: the exclusive frame and cover of the season side by side, so the player
// sees what the track gives before buying it (the cover shows through the frame's opening).

import { passHighlights } from './PassHighlights';
import type { SeasonPass } from '@shared/game/seasonPass';
import { getProfileCover } from '../../lib/profileCovers';
import { FrameImage } from '../account/AvatarFrame';
import { CoinAmount } from '../album/AlbumPieces';
import { Button } from '../../design-system';

export default function ImortalOffer({ pass, seasonName, busy, onBuy }: { pass: SeasonPass; seasonName: string; busy: boolean; onBuy: () => void }) {
  const cosmetics = passHighlights(pass).filter(entry => entry.track === 'premium');
  const frame = [...cosmetics].reverse().find(entry => entry.reward.cosmetic === 'avatar-frame')?.reward.key;
  const cover = cosmetics.find(entry => entry.reward.cosmetic === 'profile-cover')?.reward.key;
  return (
    <section className="sp-offer" aria-label="Trilha Premium">
      <div className="sp-offer__text">
        <p className="sp-offer__kicker">Trilha Premium</p>
        <p className="sp-offer__title">{cosmetics.length} exclusivos de {seasonName}</p>
        <p className="sp-offer__sub">O que você já alcançou é liberado na hora.</p>
        <Button type="button" intent="primary" onClick={onBuy} disabled={busy} className="mt-3 min-h-10 w-full gap-2 px-4 sm:w-auto">
          Comprar <CoinAmount value={pass.premiumPrice} size={14} className="text-inherit" />
        </Button>
      </div>
      <div className="sp-offer__art" aria-hidden="true">
        {cover ? <img className="sp-offer__cover" src={getProfileCover(cover).src} alt="" draggable={false} /> : null}
        {frame ? <span className="sp-offer__frame"><FrameImage frameKey={frame} className="absolute inset-0 size-full" /></span> : null}
      </div>
    </section>
  );
}
