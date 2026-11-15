// UCL Immortals — the ranking's season bar (selector, banner, a way into the season screen) and the season selector.
// The prizes, the pass and the missions live on the season screen (pages/SeasonPage.tsx, components/season/).

import { CalendarDays, Gift } from 'lucide-react';
import { Button } from '../../design-system';
import SeasonBanner from '../season/SeasonBanner';
import { useGame } from '../../contexts/GameContext';
import SelectMenu, { type SelectMenuOption } from './SelectMenu';
import { browsableSeasons, seasonLabel } from '@shared/game/seasons';
import type { ScoreLeaderboardPosition } from '../../contexts/AccountContext';

export function SeasonSelect({ season, onChange }: { season: number; onChange: (season: number) => void }) {
  const options: SelectMenuOption<string>[] = browsableSeasons().map(value => ({
    value: String(value),
    text: seasonLabel(value),
    label: <><span className="grid size-6 place-items-center"><CalendarDays size={16} aria-hidden="true" /></span><span className="mr-auto">{seasonLabel(value)}</span></>,
  }));
  return <SelectMenu label="Temporada" value={String(season)} options={options} onChange={value => onChange(Number(value))} className="min-w-0 flex-1" buttonClassName="w-full" />;
}

export default function SeasonBar({ season, standing }: {
  season: number;
  standing: ScoreLeaderboardPosition | null;
}) {
  const { dispatch } = useGame();
  // The claim answer overrides the standing until the ranking is read again.
  const reward = standing?.reward ?? null;
  const openSeason = () => dispatch({ type: 'SET_PHASE', phase: 'season' });
  return (
    <div className="space-y-2">
      <div role="button" tabIndex={0} onClick={openSeason} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openSeason(); } }} aria-label="Abrir a tela da temporada" className="block w-full cursor-pointer rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-focus)]">
        <SeasonBanner season={season} />
      </div>
      {reward && reward.claimed_at === null ? (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--ui-brand)]/40 bg-[var(--ui-brand-soft)] px-3 py-2 text-sm text-[var(--ui-text)]">
          <Gift size={16} className="shrink-0 text-[var(--ui-brand-strong)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">Você terminou em <strong>{reward.position}º</strong>. Seus prêmios estão esperando.</span>
          <Button type="button" intent="primary" onClick={openSeason} className="min-h-9 shrink-0 px-3 text-xs">Resgatar</Button>
        </div>
      ) : null}
    </div>
  );
}
