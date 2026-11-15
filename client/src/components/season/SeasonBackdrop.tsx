// UCL Immortals — the backdrop of the season screens: the season's own art, big and dim, over its base colour, instead of
// the diamonds of the other account screens. It sits above AccountBackdrop (which stays under every signed-in page).

import type { CSSProperties } from 'react';
import { SEASON_THEMES } from '@shared/game/seasons';
import './seasonBackdrop.css';

export default function SeasonBackdrop({ season }: { season: number }) {
  const theme = SEASON_THEMES[season];
  if (!theme) return null;
  return (
    <div
      aria-hidden="true"
      className="season-backdrop"
      style={{ '--season-base': theme.backdropBase, '--season-art': `url("${theme.strip.src}")` } as CSSProperties}
    />
  );
}
