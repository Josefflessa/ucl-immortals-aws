import Crest from '../../components/game/Crest';
import { LiveDot } from './RoundInProgress';
import type { LeagueHub } from './useLeagueHub';

/** placement "aside": the desktop side column, visible whatever tab is open (league phase only). */
export default function StandingsTab({ hub, placement = 'tab' }: { hub: LeagueHub; placement?: 'tab' | 'aside' }) {
  const {
    state, showingLeagueClassification, isKnockout, liveTeamIds, hasGroupStage,
    playerGroupLabel, groupTables, playerGroup, playerTeam, allTeams, leagueStandings,
    isLeagueOnly, isGroupStage, directTeams, playoffTeams, qualifiedTeams, groupQualifiedIds,
    hasLeagueClassification,
  } = hub;
  const visible = placement === 'aside' ? hasLeagueClassification && !isKnockout : showingLeagueClassification;
  return (
    <div className={placement === 'tab' ? 'competition-live-reading competition-standings-table' : undefined}>
        {/* League/group classification remains available as a historical view during knockout. */}
        {visible && (
          <div
            className="rounded-xl overflow-clip"
            style={{ border: '1px solid var(--ui-surface-3)' }}
          >
            {hasGroupStage ? (
              <div className="space-y-3 p-3 sm:p-4">
                <div className="flex items-end justify-between gap-3 px-1">
                  <div>
                    <div className="text-caption font-black tracking-wide-caps" style={{ color: 'var(--ui-brand)', fontFamily: 'var(--font-game), sans-serif' }}>
                      CLASSIFICAÇÃO POR GRUPO
                    </div>
                    <div className="mt-1 text-xs" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                      Os {state.competitionFormat.qualifiedPerGroup} primeiros de cada grupo avançam.
                    </div>
                  </div>
                  {playerGroupLabel && (
                    <span className="shrink-0 rounded-full px-2.5 py-1 text-caption font-black tracking-caps" style={{ background: 'var(--ui-brand-soft)', color: 'var(--ui-brand-strong)', fontFamily: 'var(--font-game), sans-serif' }}>
                      SEU GRUPO: {playerGroupLabel}
                    </span>
                  )}
                </div>

                <div className={placement === 'aside' ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-3 lg:grid-cols-2'}>
                  {groupTables.map(group => {
                    const groupLabel = String.fromCharCode(65 + group.groupId);
                    return (
                      <div key={group.groupId} className="overflow-hidden rounded-xl" style={{ border: '1px solid var(--ui-surface-3)', background: 'var(--ui-bg-raised)' }}>
                        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4" style={{ borderColor: 'var(--ui-surface-3)', background: 'var(--ui-surface-1)' }}>
                          <span className="text-caption font-black tracking-wide-caps" style={{ color: group.groupId === playerGroup?.groupId ? 'var(--ui-brand-strong)' : 'var(--ui-text)', fontFamily: 'var(--font-game), sans-serif' }}>
                            GRUPO {groupLabel}
                          </span>
                          <span className="text-[12px] font-bold" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                            {state.competitionFormat.qualifiedPerGroup} avançam
                          </span>
                        </div>
                        <div className="competition-report-standing-grid grid gap-0 border-b px-3 py-2 sm:px-4" style={{ borderColor: 'var(--ui-surface-3)' }}>
                          {['#', 'Time', 'J', 'V', 'E', 'D', 'GP', 'GC', 'PTS'].map(h => (
                            <div key={`${group.groupId}-${h}`} className="text-center text-[12px] font-bold" style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                              {h}
                            </div>
                          ))}
                        </div>
                        {group.entries.map((entry, i) => {
                          const isPlayer = entry.teamId === playerTeam?.id;
                          const isQualified = i < state.competitionFormat.qualifiedPerGroup;
                          const entryTeam = allTeams.find(team => team.id === entry.teamId);
                          return (
                            <div
                              key={entry.teamId}
                              className="competition-report-standing-grid grid items-center gap-0 px-3 py-2 sm:px-4 sm:py-2.5"
                              style={{
                                background: isPlayer ? 'var(--ui-surface-2)' : i % 2 === 0 ? 'var(--ui-bg-raised)' : 'var(--ui-bg)',
                                borderBottom: '1px solid var(--ui-surface-3)',
                                borderLeft: isPlayer ? '3px solid var(--ui-brand)' : '3px solid transparent',
                              }}
                            >
                              <div className="text-center">
                                <span className="text-xs font-bold sm:text-sm" style={{ fontFamily: 'var(--font-display), sans-serif', color: i === 0 ? 'var(--ui-brand)' : isQualified ? 'var(--ui-success)' : 'var(--ui-danger)' }}>
                                  {i + 1}
                                </span>
                              </div>
                              <div className="flex min-w-0 items-center gap-1.5">
                                <div className="h-1 w-1 shrink-0 rounded-full sm:h-1.5 sm:w-1.5" style={{ background: isQualified ? 'var(--ui-success)' : 'var(--ui-danger)' }} />
                                <Crest crestId={entryTeam?.crestId} name={entryTeam?.name ?? entry.teamName} size={18} className="competition-report-crest" />
                                <span className="competition-report-team-name min-w-0 whitespace-normal break-words text-xs font-semibold leading-tight sm:text-sm" style={{ fontFamily: 'var(--font-game), sans-serif', color: isPlayer ? 'var(--ui-brand)' : 'var(--ui-text)', fontWeight: isPlayer ? 'bold' : 'normal' }}>
                                  {entryTeam?.name ?? entry.teamName}
                                </span>
                                {liveTeamIds.has(entry.teamId) ? <LiveDot /> : null}
                              </div>
                              {[entry.played, entry.won, entry.drawn, entry.lost, entry.goalsFor, entry.goalsAgainst].map((val, vi) => (
                                <div key={vi} className="text-center text-[12px] sm:text-xs xl:text-[13px]" style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                                  {val}
                                </div>
                              ))}
                              <div className="text-center text-xs font-black sm:text-sm" style={{ fontFamily: 'var(--font-display), sans-serif', color: 'var(--ui-brand)' }}>
                                {entry.points}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
            <>
            {/* What the colours mean, so the table can be read without knowing the format. */}
            {!isLeagueOnly && !isGroupStage && placement === 'tab' && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2.5 text-[12px] font-bold sm:px-4" style={{ background: 'var(--ui-bg-raised)', fontFamily: 'var(--font-game), sans-serif', color: 'var(--ui-text-muted)' }}>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--ui-success)' }} />{playoffTeams > 0 ? 'Direto' : 'Classificados'} (top {directTeams})</span>
                {playoffTeams > 0 && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--ui-info)' }} />Playoff ({directTeams + 1}º a {qualifiedTeams}º)</span>}
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--ui-danger)' }} />Eliminados</span>
              </div>
            )}
            {/* Table header: stays under the hub's top bar while the table scrolls. */}
            <div className="competition-report-standing-grid sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 grid gap-0 px-3 sm:px-4 py-2 lg:static"
              style={{
                background: 'var(--ui-surface-1)',
                borderBottom: '1px solid var(--ui-surface-3)',
              }}>
              {['#', 'Time', 'J', 'V', 'E', 'D', 'GP', 'GC', 'PTS'].map(h => (
                <div key={h} className="text-[12px] sm:text-xs xl:text-[13px] font-bold text-center"
                  style={{ color: 'var(--ui-text-faint)', fontFamily: 'var(--font-game), sans-serif' }}>
                  {h}
                </div>
              ))}
            </div>

            {leagueStandings.map((entry, i) => {
              const isPlayer = entry.teamId === playerTeam?.id;
              const entryTeam = allTeams.find(team => team.id === entry.teamId);
              const isDirectQual = !isLeagueOnly && !isGroupStage && i < directTeams;
              const isPlayoff = !isLeagueOnly && playoffTeams > 0 && i >= directTeams && i < qualifiedTeams;
              const isGroupQual = isGroupStage && groupQualifiedIds.has(entry.teamId);
              const isEliminated = !isLeagueOnly && (isGroupStage ? !isGroupQual : i >= qualifiedTeams);

              return (
                <div
                  key={entry.teamId}
                  className="competition-report-standing-grid grid gap-0 px-3 sm:px-4 py-2 sm:py-2.5 items-center"
                  style={{
                    background: isPlayer
                      ? 'var(--ui-surface-2)'
                      : i % 2 === 0 ? 'var(--ui-bg-raised)' : 'var(--ui-bg)',
                    // A stronger line where a zone ends: after the direct places and after the last qualified one.
                    borderBottom: !isLeagueOnly && !isGroupStage && (i === directTeams - 1 || (playoffTeams > 0 && i === qualifiedTeams - 1)) ? '2px solid var(--ui-line-strong)' : '1px solid var(--ui-surface-3)',
                    borderLeft: isPlayer ? '3px solid var(--ui-brand)' : '3px solid transparent',
                  }}
                >
                  <div className="text-center">
                    <span className="text-xs sm:text-sm font-bold"
                      style={{
                        fontFamily: 'var(--font-display), sans-serif',
                        color: i === 0 ? 'var(--ui-brand)' : isGroupQual || isDirectQual ? 'var(--ui-success)' : isPlayoff ? 'var(--ui-info)' : isEliminated ? 'var(--ui-danger)' : 'var(--ui-text-muted)',
                      }}>
                      {i + 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isDirectQual && <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--ui-success)' }} />}
                    {isGroupQual && <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--ui-success)' }} />}
                    {isPlayoff && <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--ui-info)' }} />}
                    {isEliminated && <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full flex-shrink-0" style={{ background: 'var(--ui-danger)' }} />}
                    <Crest crestId={entryTeam?.crestId} name={entryTeam?.name ?? entry.teamName} size={18} className="competition-report-crest" />
                    <span className="competition-report-team-name min-w-0 whitespace-normal break-words text-xs font-semibold leading-tight sm:text-sm"
                      style={{
                        fontFamily: 'var(--font-game), sans-serif',
                        color: isPlayer ? 'var(--ui-brand)' : 'var(--ui-text)',
                        fontWeight: isPlayer ? 'bold' : 'normal',
                      }}>
                      {entryTeam?.name ?? entry.teamName}
                    </span>
                    {liveTeamIds.has(entry.teamId) ? <LiveDot /> : null}
                  </div>
                  {[entry.played, entry.won, entry.drawn, entry.lost, entry.goalsFor, entry.goalsAgainst].map((val, vi) => (
                    <div key={vi} className="text-center text-[12px] sm:text-xs xl:text-[13px]"
                      style={{ color: 'var(--ui-text-muted)', fontFamily: 'var(--font-game), sans-serif' }}>
                      {val}
                    </div>
                  ))}
                  <div className="text-center text-xs sm:text-sm font-black"
                    style={{ fontFamily: 'var(--font-display), sans-serif', color: 'var(--ui-brand)' }}>
                    {entry.points}
                  </div>
                </div>
              );
            })}
            </>
            )}
          </div>
        )}
    </div>
  );
}
