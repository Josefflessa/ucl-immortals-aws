// UCL Immortals — the two tracks of the season pass along one spine of levels: the free track on the left, the
// Imortal track on the right. A reward is collected with a tap once its level is reached (the Imortal one also
// needs the track). Exclusive cosmetics get taller tiles, so the rows that matter stand out from the coin rows.

import { memo } from 'react';
import { Check, Eye, Lock } from 'lucide-react';
import { passReward, type PassReward, type PassTrack, type SeasonPass } from '@shared/game/seasonPass';
import type { SeasonPassState } from '../../lib/seasonPass';
import { cn } from '../../lib/utils';
import { PassRewardArt, passRewardLabel } from './PassRewardArt';
import './seasonPass.css';

type CellStatus = 'claimed' | 'claimable' | 'locked' | 'needs-track';

const TRACK_LABEL: Record<PassTrack, string> = { free: 'Gratuita', premium: 'Premium' };
const SIDES: readonly PassTrack[] = ['free', 'premium'];

function tileKind(reward: PassReward): 'coins' | 'item' | 'cosmetic' {
  return reward.kind === 'coins' ? 'coins' : reward.kind === 'cosmetic' ? 'cosmetic' : 'item';
}

export interface PassPreviewTarget { reward: Extract<PassReward, { kind: 'cosmetic' }>; level: number; imortal: boolean }

const RewardCell = memo(function RewardCell({ pass, track, level, status, busy, onClaim, onPreview }: {
  pass: SeasonPass;
  track: PassTrack;
  level: number;
  status: CellStatus;
  busy: boolean;
  onClaim: (track: PassTrack, level: number) => void;
  onPreview: (entry: PassPreviewTarget) => void;
}) {
  const reward = passReward(pass, track, level)!;
  const label = passRewardLabel(reward);
  const kind = tileKind(reward);
  const claimable = status === 'claimable';
  return (
    <div className="sp-cellwrap">
    <button
      type="button"
      className={cn('sp-cell', `sp-cell--${kind}`, `sp-cell--${status}`, track === 'premium' && 'sp-cell--imortal')}
      disabled={!claimable || busy}
      onClick={() => onClaim(track, level)}
      aria-label={`Nível ${level}, trilha ${TRACK_LABEL[track]}: ${label}${status === 'claimed' ? ', resgatado' : claimable ? ', toque para resgatar' : status === 'needs-track' ? ', exige a trilha Premium' : ', bloqueado'}`}
    >
      {kind === 'cosmetic' ? <span className="sp-cell__tag">Exclusivo</span> : null}
      <span className="sp-cell__art"><PassRewardArt reward={reward} size={kind === 'cosmetic' ? 66 : 46} /></span>
      {kind === 'coins' ? null : <span className="sp-cell__label">{label}</span>}
      {claimable ? <span className="sp-cell__cta">Resgatar</span> : null}
      {status === 'claimed' ? <span className="sp-cell__badge sp-cell__badge--done"><Check size={12} strokeWidth={3} aria-hidden="true" /></span> : null}
      {status === 'needs-track' || status === 'locked' ? <span className="sp-cell__badge"><Lock size={11} aria-hidden="true" /></span> : null}
    </button>
    {reward.kind === 'cosmetic' ? (
      <button type="button" className="sp-cell__eye" onClick={() => onPreview({ reward, level, imortal: track === 'premium' })} aria-label={`Ver ${label} em tela cheia`}>
        <Eye size={14} aria-hidden="true" />
      </button>
    ) : null}
    </div>
  );
});

export default function SeasonPassTrack({ pass, state, busy, onClaim, onPreview }: {
  pass: SeasonPass;
  state: SeasonPassState;
  busy: boolean;
  onClaim: (track: PassTrack, level: number) => void;
  onPreview: (entry: PassPreviewTarget) => void;
}) {
  const claimed = new Set(state.claims.map(claim => `${claim.track}:${claim.level}`));
  const statusOf = (track: PassTrack, level: number): CellStatus => {
    if (claimed.has(`${track}:${level}`)) return 'claimed';
    if (level > state.level) return 'locked';
    if (track === 'premium' && !state.premium) return 'needs-track';
    return 'claimable';
  };
  const levels = Array.from({ length: pass.levels }, (_, i) => i + 1);
  return (
    <div className="sp">
      <div className="sp-head" role="presentation">
        <span className="sp-head__side">Gratuita<small>Ativa</small></span>
        <span className="sp-head__mid" aria-hidden="true">Nível</span>
        <span className="sp-head__side sp-head__side--imortal"><i className="sp-gem" aria-hidden="true" />Premium<small>{state.premium ? 'Ativa' : 'Bloqueada'}</small></span>
      </div>
      <ol className="sp-rows">
        {levels.map(level => {
          const rewards = SIDES.map(track => passReward(pass, track, level)!);
          const featured = rewards.some(reward => reward.kind === 'cosmetic');
          const reached = level <= state.level;
          return (
            <li
              key={level}
              id={`pass-level-${level}`}
              className={cn('sp-row', featured ? 'sp-row--feature' : rewards.some(reward => reward.kind !== 'coins') ? 'sp-row--item' : 'sp-row--plain', reached && 'sp-row--reached', level > pass.mainLevels && 'sp-row--bonus')}
            >
              {level === pass.mainLevels + 1 ? <p className="sp-divider">Níveis bônus</p> : null}
              <div className="sp-line">
                <RewardCell pass={pass} track="free" level={level} status={statusOf('free', level)} busy={busy} onClaim={onClaim} onPreview={onPreview} />
                <span className={cn('sp-node', reached && 'sp-node--reached', level === state.level && 'sp-node--current')} aria-label={`Nível ${level}`}>{level}</span>
                <RewardCell pass={pass} track="premium" level={level} status={statusOf('premium', level)} busy={busy} onClaim={onClaim} onPreview={onPreview} />
              </div>
              {level === state.level && level < pass.levels ? <p className="sp-here" role="status"><span>Você está aqui</span></p> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
