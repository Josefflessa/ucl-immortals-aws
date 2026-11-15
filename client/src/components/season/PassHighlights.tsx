// UCL Immortals — the exclusive cosmetics of a season pass, as a row that scrolls sideways, in level order.

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { passReward, PASS_TRACKS, type PassReward, type SeasonPass } from '@shared/game/seasonPass';
import type { SeasonPassState } from '../../lib/seasonPass';
import { cn } from '../../lib/utils';
import { PassRewardArt, passRewardLabel } from './PassRewardArt';
import './seasonPass.css';

export interface PassHighlight {
  track: 'free' | 'premium';
  level: number;
  reward: Extract<PassReward, { kind: 'cosmetic' }>;
}

/** Every cosmetic of the pass, lowest level first. */
export function passHighlights(pass: SeasonPass): PassHighlight[] {
  return PASS_TRACKS.flatMap(track => Array.from({ length: pass.levels }, (_, i) => ({ track, level: i + 1, reward: passReward(pass, track, i + 1) })))
    .filter((entry): entry is PassHighlight => entry.reward?.kind === 'cosmetic')
    .sort((a, b) => a.level - b.level || (a.track === 'free' ? -1 : 1));
}

export default function PassHighlights({ pass, state, onPreview }: { pass: SeasonPass; state: SeasonPassState; onPreview: (entry: { reward: PassHighlight['reward']; level: number; imortal: boolean }) => void }) {
  const claimed = new Set(state.claims.map(claim => `${claim.track}:${claim.level}`));
  // With a mouse there is no swipe and the scrollbar is hidden: two arrows scroll the row (they only show for a fine pointer).
  const row = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    const update = () => setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  const scrollRow = (direction: -1 | 1) => row.current?.scrollBy({ left: direction * Math.max(280, (row.current?.clientWidth ?? 0) * 0.8), behavior: 'smooth' });
  return (
    <div className="sp-highlights-wrap">
    <button type="button" className="sp-highlights__nav sp-highlights__nav--prev" aria-label="Ver anteriores" disabled={edges.start} onClick={() => scrollRow(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
    <button type="button" className="sp-highlights__nav sp-highlights__nav--next" aria-label="Ver seguintes" disabled={edges.end} onClick={() => scrollRow(1)}><ChevronRight size={20} aria-hidden="true" /></button>
    <ul ref={row} className="sp-highlights" aria-label="Cosméticos exclusivos da temporada">
      {passHighlights(pass).map(({ track, level, reward }) => {
        const owned = claimed.has(`${track}:${level}`);
        return (
          <li key={`${track}:${level}`} className={cn('sp-highlight', owned && 'sp-highlight--owned')}>
            <button type="button" className="sp-highlight__button" onClick={() => onPreview({ reward, level, imortal: track === 'premium' })} aria-label={`Ver ${passRewardLabel(reward)} em tela cheia`}>
              <span className="sp-highlight__art"><PassRewardArt reward={reward} size={76} /></span>
              <span className="sp-highlight__name">{passRewardLabel(reward)}</span>
              <span className="sp-highlight__meta">
                {owned ? <Check size={12} strokeWidth={3} className="text-[var(--ui-success)]" aria-label="Resgatado" /> : track === 'premium' ? <i className="sp-gem" role="img" aria-label="Trilha Premium" /> : null}
                <span>Nível <b>{level}</b></span>
              </span>
              <span className="sp-highlight__eye" aria-hidden="true"><Eye size={13} /></span>
            </button>
          </li>
        );
      })}
    </ul>
    </div>
  );
}
