import { forwardRef, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Formation, Player } from '@shared/game/gameData';
import { getChemistryLinks, type EffectiveStats } from '@shared/game/gameEngine';
import type { CompetitionFinishStage } from '@shared/game/competitionRanking';
import FormationField from './FormationField';
import Crest from './Crest';
import PlayerAvatar from './PlayerAvatar';
import { ObjIcon } from '../../design-system';

export interface CampaignShareHighlight {
  label: string;
  playerId: string;
  playerName: string;
  photoUrl?: string;
  rarity?: string;
  value: string;
  accent?: string;
}

export interface CampaignShareCardProps {
  isChampion: boolean;
  finishStage?: CompetitionFinishStage | null;
  teamName: string;
  crestId?: string | null;
  coachName?: string | null;
  coachPhotoUrl?: string | null;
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
  highlights?: CampaignShareHighlight[];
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
    isChampion, finishStage, teamName, crestId, coachName, coachPhotoUrl, coachPrime, formation, starters,
    effectiveStats, teamOverall, chemistry, wins, draws, losses, goalsFor, goalsAgainst,
    modeLabel, highlights = [], username,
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
            showChemLines={chemistry !== null}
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
                  <p className="mt-1 text-[12px] font-bold uppercase tracking-[0.12em] text-(--ui-text-muted)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                    FORMAÇÃO {formation.name}
                  </p>
                </div>
              </div>

              <i className="ui-rule mt-4" aria-hidden="true" />
            </div>

            {/* Coach strip */}
            {coachName ? (
              <div className="px-5 pt-3.5">
                <div className="flex items-center gap-3 border border-(--ui-line-subtle) bg-(--ui-surface-1) px-3.5 py-2.5">
                  {coachPhotoUrl ? (
                    <img
                      src={coachPhotoUrl}
                      alt=""
                      className="size-11 shrink-0 rounded-full object-cover object-top"
                      style={{ border: `2px solid ${coachPrime ? 'var(--ui-brand)' : 'var(--ui-line-strong)'}` }}
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="text-[9.5px] font-black uppercase tracking-[0.16em] text-(--ui-text-faint)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                      TÉCNICO
                    </div>
                    <div className="mt-0.5 break-words text-[15px] font-bold leading-tight text-(--ui-text)">
                      {coachName}
                    </div>
                  </div>
                  {coachPrime ? (
                    <span className="shrink-0 border border-(--ui-brand) bg-(--ui-brand-soft) px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-(--ui-brand-strong)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                      PRIME
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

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
                    ...(chemistry !== null ? [{ label: 'QUÍMICA', value: chemistry, color: 'var(--ui-success)' }] : []),
                    {
                      label: 'CAMPANHA',
                      value: (
                        <span className="inline-flex items-center gap-1.5">
                          <span style={{ color: 'var(--ui-success)' }}>{wins}V</span>
                          <span style={{ color: 'var(--ui-warning)' }}>{draws}E</span>
                          <span style={{ color: 'var(--ui-danger)' }}>{losses}D</span>
                        </span>
                      ),
                      color: 'var(--ui-text)',
                    },
                    { label: 'GOLS', value: `${goalsFor}–${goalsAgainst}`, color: 'var(--ui-text)' },
                    { label: 'APROV.', value: winRate, color: isChampion ? 'var(--ui-brand-strong)' : 'var(--ui-text)' },
                  ].map((item, index, all) => (
                    <div key={item.label} className={`px-2.5 py-2.5 text-center ${index === all.length - 1 && all.length % 2 ? 'col-span-2' : ''}`}>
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
            {highlights.length > 0 ? (
              <div className="px-5 pb-5 pt-4">
                <div className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-(--ui-text-faint)" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  DESTAQUES DO ELENCO
                </div>
                <div className={highlights.length === 1 ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2'}>
                  {highlights.slice(0, 4).map(item => (
                    <div key={item.label} className="flex items-center gap-2.5 border border-(--ui-line-subtle) bg-(--ui-surface-1) px-3 py-2">
                      <PlayerAvatar playerId={item.playerId} photoUrl={item.photoUrl} rarity={item.rarity} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[9.5px] font-black uppercase tracking-[0.14em]" style={{ color: item.accent ?? 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}>
                          {item.label}
                        </div>
                        <div className="break-words text-[12.5px] font-bold leading-tight text-(--ui-text)">
                          {item.playerName}
                        </div>
                      </div>
                      <span className="shrink-0 font-display text-[22px] leading-none tabular-nums" style={{ color: item.accent ?? 'var(--ui-text)' }}>
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Signature footer */}
          {username ? (
            <div className="flex items-center justify-end border-t border-(--ui-line-subtle) bg-(--ui-surface-inset) px-5 py-2.5 text-[12px]">
              <span className="font-bold text-(--ui-text-muted)">@{username}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
});

export const SHARE_CARD_WIDTH = 740;

/** Scales the 740px poster proportionally to fit any modal width/height with zero scrollbars while keeping full-res capture on the inner ref. */
export function ScaledSharePreview({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 1, height: 550 });

  useLayoutEffect(() => {
    const measure = () => {
      const hostW = hostRef.current?.clientWidth ?? SHARE_CARD_WIDTH;
      const cardH = innerRef.current?.offsetHeight || 550;
      const maxH = Math.max(280, window.innerHeight - 210);
      const scale = Math.min(1, hostW / SHARE_CARD_WIDTH, maxH / cardH);
      setBox({ scale, height: cardH });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && hostRef.current) ro.observe(hostRef.current);
    if (ro && innerRef.current) ro.observe(innerRef.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  return (
    <div ref={hostRef} className="flex w-full justify-center overflow-hidden">
      <div style={{ width: SHARE_CARD_WIDTH * box.scale, height: box.height * box.scale, position: 'relative' }}>
        <div ref={innerRef} style={{ width: SHARE_CARD_WIDTH, transform: `scale(${box.scale})`, transformOrigin: 'top left' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export default CampaignShareCard;
