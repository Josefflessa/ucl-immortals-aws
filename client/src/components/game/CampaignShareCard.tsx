import { forwardRef, type CSSProperties } from 'react';
import type { Formation, Player } from '@shared/game/gameData';
import { getChemistryLinks, type EffectiveStats } from '@shared/game/gameEngine';
import type { CompetitionFinishStage } from '@shared/game/competitionRanking';
import FormationField from './FormationField';
import Crest from './Crest';
import { ObjIcon } from '../../design-system';

export interface CampaignShareCardProps {
  isChampion: boolean;
  finishStage?: CompetitionFinishStage | null;
  teamName: string;
  crestId?: string | null;
  coachName?: string | null;
  coachPrime?: boolean;
  formation: Formation;
  starters: Player[];
  effectiveStats?: Record<string, EffectiveStats>;
  teamOverall: number | null;
  chemistry: number | null;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  modeLabel: string;
  topScorer?: { name: string; goals: number } | null;
  topRating?: { name: string; rating: number } | null;
  username?: string | null;
}

const CUT = { '--tl': '10px', '--tr': '10px', '--br': '10px', '--bl': '10px' } as CSSProperties;

const STAGE_LABEL: Record<CompetitionFinishStage, string> = {
  champion: 'CAMPEÃO',
  runnerUp: 'VICE-CAMPEÃO',
  semifinalist: 'SEMIFINALISTA',
  quarterfinalist: 'QUARTAS DE FINAL',
  roundOf16: 'OITAVAS DE FINAL',
  playoff: 'PLAYOFF',
  leaguePhase: 'FASE DE LIGA',
};

const CampaignShareCard = forwardRef<HTMLDivElement, CampaignShareCardProps>(function CampaignShareCard(props, ref) {
  const {
    isChampion, finishStage, teamName, crestId, coachName, coachPrime, formation, starters,
    effectiveStats, teamOverall, chemistry, wins, draws, losses, goalsFor, goalsAgainst,
    modeLabel, topScorer, topRating, username,
  } = props;
  const chemLinks = getChemistryLinks(starters);
  const games = wins + draws + losses;
  const winRate = games > 0 ? `${Math.round(((wins * 3 + draws) / (games * 3)) * 100)}%` : '—';
  const stageText = isChampion ? 'CAMPEÃO' : (finishStage ? STAGE_LABEL[finishStage] : 'RESUMO DA CAMPANHA');

  const nameSize = teamName.length > 16 ? 'text-[30px]' : teamName.length > 12 ? 'text-[36px]' : 'text-[42px]';

  return (
    <div
      ref={ref}
      className="w-[740px] shrink-0 overflow-hidden border border-(--ui-line-strong) bg-(--ui-bg) text-(--ui-text)"
    >
      {/* Solid top bar: gold only for champions */}
      <div className="h-[3px] w-full" style={{ background: isChampion ? 'var(--ui-brand)' : 'var(--ui-line-strong)' }} />

      {/* 2-column broadcast poster: full-height tactical pitch on the left, editorial hero + stats on the right */}
      <div className="grid grid-cols-[320px_1fr]">
        {/* Left: real in-game tactical pitch */}
        <div className="flex items-center justify-center border-r border-(--ui-line-subtle) bg-(--ui-surface-inset) p-2.5">
          <FormationField
            formation={formation}
            players={starters}
            showAlbumLevel
            showChemLines
            chemLinks={chemLinks}
            effectiveStats={effectiveStats}
          />
        </div>

        {/* Right: masthead + club hero + stats + team highlights */}
        <div className="flex min-w-0 flex-col justify-between">
          <div>
            {/* Top masthead */}
            <div className="flex items-center justify-between border-b border-(--ui-line-subtle) bg-(--ui-bg-raised) px-5 py-2.5 text-[11px] font-black uppercase tracking-[0.18em]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
              <span className="flex items-center gap-2 text-(--ui-text)">
                <img src="/icons/logo_ucl.png" alt="" className="size-4 object-contain" />
                UCL IMMORTALS
              </span>
              <span className="text-(--ui-text-muted)">{modeLabel}</span>
            </div>

            {/* Editorial hero — never truncates the club name */}
            <div className="px-5 pt-5">
              <div className="flex items-start gap-3.5">
                <Crest crestId={crestId} name={teamName} size={68} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {isChampion ? <ObjIcon name="trofeu" size={18} /> : null}
                    <span
                      className="text-[11px] font-black uppercase tracking-[0.2em]"
                      style={{ color: isChampion ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}
                    >
                      {stageText}
                    </span>
                  </div>
                  <h2 className={`mt-1 break-words font-display uppercase leading-[0.95] tracking-[0.02em] text-(--ui-text) ${nameSize}`}>
                    {teamName}
                  </h2>
                  <p className="mt-1.5 text-[12.5px] font-semibold leading-snug text-(--ui-text-muted)">
                    {formation.name}
                    {coachName ? ` · Téc. ${coachName}${coachPrime ? ' Prime' : ''}` : ''}
                  </p>
                </div>
              </div>

              <i className="ui-rule mt-4" aria-hidden="true" />
            </div>

            {/* Overall + 2x2 broadcast stats plaque */}
            <div className="px-5 pt-4">
              <div className="grid grid-cols-[104px_1fr] gap-2.5">
                {teamOverall != null ? (
                  <div className={`ui-plaque flex flex-col items-center justify-center px-3 py-3 text-center ${isChampion ? 'ui-plaque--gold' : ''}`} style={CUT}>
                    <div className="text-[10px] font-black uppercase tracking-[0.18em] text-(--ui-text-muted)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                      GERAL
                    </div>
                    <div className="mt-1 font-display text-[44px] leading-none tabular-nums" style={{ color: isChampion ? 'var(--ui-brand-strong)' : 'var(--ui-text)' }}>
                      {teamOverall}
                    </div>
                  </div>
                ) : null}

                <div className="ui-plaque grid grid-cols-2 divide-x divide-y divide-(--ui-line-subtle)" style={CUT}>
                  {[
                    { label: 'QUÍMICA', value: chemistry ?? '—', color: 'var(--ui-success)' },
                    { label: 'CAMPANHA', value: `${wins}V ${draws}E ${losses}D`, color: 'var(--ui-text)' },
                    { label: 'GOLS', value: `${goalsFor}–${goalsAgainst}`, color: 'var(--ui-text)' },
                    { label: 'APROV.', value: winRate, color: isChampion ? 'var(--ui-brand-strong)' : 'var(--ui-text)' },
                  ].map(item => (
                    <div key={item.label} className="px-2.5 py-2.5 text-center">
                      <div className="text-[10px] font-black uppercase tracking-[0.16em] text-(--ui-text-muted)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                        {item.label}
                      </div>
                      <div className="mt-1 font-display text-[24px] leading-none tabular-nums" style={{ color: item.color }}>
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Team highlights (always from the player's own squad) */}
            {topScorer || topRating ? (
              <div className="px-5 pt-4">
                <div className="divide-y divide-(--ui-line-subtle) border border-(--ui-line-subtle) bg-(--ui-surface-1)">
                  {topScorer ? (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]">
                      <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-(--ui-brand)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                        ARTILHEIRO DO TIME
                      </span>
                      <span className="text-right font-bold text-(--ui-text)">
                        {topScorer.name} <span className="font-semibold text-(--ui-text-muted)">({topScorer.goals} {topScorer.goals === 1 ? 'gol' : 'gols'})</span>
                      </span>
                    </div>
                  ) : null}
                  {topRating ? (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]">
                      <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-(--ui-success)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                        CRAQUE DO TIME
                      </span>
                      <span className="text-right font-bold text-(--ui-text)">
                        {topRating.name} <span className="font-semibold text-(--ui-text-muted)">({topRating.rating.toFixed(1)})</span>
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Signature footer */}
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-(--ui-line-subtle) bg-(--ui-surface-inset) px-5 py-2.5 text-[12px]">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-(--ui-text-faint)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
              uclimmortals.com
            </span>
            {username ? (
              <span className="font-bold text-(--ui-text-muted)">@{username}</span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
});

export default CampaignShareCard;
