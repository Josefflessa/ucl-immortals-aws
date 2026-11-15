// UCL Immortals — the season banner: the season's own abstract art across the whole strip, its lettering
// ("Temporada N" as an image drawn for that season) and how long it lasts. Shared by the season screen,
// the missions screen and the ranking. The home strip has its own compact layout with the same theme data.

import type { ReactNode } from 'react';
import { currentSeason, seasonBounds, seasonLabel, SEASON_THEMES } from '@shared/game/seasons';
import { cn } from '../../lib/utils';
import './seasonBanner.css';

const DAY_MS = 86_400_000;

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
}

/** "Restam 12 dias" while it runs, the closing date once it is over. */
export function seasonTimeLabel(season: number, now = Date.now()): string {
  const bounds = seasonBounds(season);
  if (season < currentSeason(now)) return `Encerrada em ${formatDay(bounds.end - 1)}`;
  const ms = Math.max(0, bounds.end - now);
  if (ms >= DAY_MS) {
    const days = Math.ceil(ms / DAY_MS);
    return `Restam ${days} ${days === 1 ? 'dia' : 'dias'}`;
  }
  const hours = Math.max(1, Math.ceil(ms / 3_600_000));
  return `Restam ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
}

export default function SeasonBanner({ season, children, className }: { season: number; children?: ReactNode; className?: string }) {
  const theme = SEASON_THEMES[season];
  const bounds = seasonBounds(season);
  const range = season === 0 ? `Até ${formatDay(bounds.end - 1)}` : `${formatDay(bounds.start)} a ${formatDay(bounds.end - 1)}`;
  return (
    <section
      className={cn('season-banner', className)}
      aria-label={seasonLabel(season)}
      style={theme ? { '--season-art': `url("${theme.strip.src}")` } as React.CSSProperties : undefined}
    >
      <span className="season-banner__art" aria-hidden="true" />
      <div className="season-banner__body">
        {theme
          ? <img className="season-banner__wordmark" src={theme.wordmark.src} width={theme.wordmark.width} height={theme.wordmark.height} alt={seasonLabel(season)} draggable={false} />
          : <h2 className="font-display text-3xl leading-none text-[var(--ui-text)]">{seasonLabel(season)}</h2>}
        <p className="season-banner__meta">
          <span>{seasonTimeLabel(season)}</span>
          <span className="season-banner__dates">{range}</span>
        </p>
      </div>
      {children ? <div className="season-banner__aside">{children}</div> : null}
    </section>
  );
}
