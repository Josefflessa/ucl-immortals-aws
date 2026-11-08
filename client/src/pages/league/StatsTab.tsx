import { Goal, Send, Star, Hand, Swords, AlertTriangle, UsersRound } from 'lucide-react';
import Crest from '../../components/game/Crest';
import PlayerAvatar from '../../components/game/PlayerAvatar';
import { POS_PT } from '@shared/game/gameData';
import { Tab, TabList, Tabs } from '../../design-system';
import SpoilerLock from './SpoilerLock';
import type { LeagueHub } from './useLeagueHub';
import { CardIcon } from '../../components/game/StatusIcon';
import type { ReactNode } from 'react';
import PlayerSeasonStatsPanel from '../../components/game/PlayerSeasonStatsPanel';
import { useIsPhone } from '../../hooks/useIsPhone';
import { cn } from '../../lib/utils';

type StatsSubTab = LeagueHub['statsSubTab'];
type LeaderPlayer = LeagueHub['topScorers'][number];

// Phone categories: all seven visible at once (no sideways scroll), short names that fit a 4-column grid.
const PHONE_CATEGORIES: { id: StatsSubTab; label: string; Icon: typeof Goal }[] = [
  { id: 'squad', label: 'Meu elenco', Icon: UsersRound },
  { id: 'goals', label: 'Gols', Icon: Goal },
  { id: 'assists', label: 'Assist.', Icon: Send },
  { id: 'ratings', label: 'Nota', Icon: Star },
  { id: 'keepers', label: 'Goleiros', Icon: Hand },
  { id: 'tackles', label: 'Desarmes', Icon: Swords },
  { id: 'cards', label: 'Disciplina', Icon: AlertTriangle },
];

const PHONE_TITLES: Partial<Record<StatsSubTab, { title: string; unit: string }>> = {
  goals: { title: 'Artilharia', unit: 'gols' },
  assists: { title: 'Assistências', unit: 'assistências' },
  ratings: { title: 'Melhores notas', unit: 'nota média · mín. 3 jogos' },
  keepers: { title: 'Goleiros', unit: 'defesas' },
  tackles: { title: 'Desarmes', unit: 'desarmes' },
  cards: { title: 'Disciplina', unit: 'amarelos e vermelhos' },
};

/** The number (or cards) a category ranks by, and its unit. */
function leaderMetric(tab: StatsSubTab, player: LeaderPlayer): { value: ReactNode; label: string } {
  const { stats } = player;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  if (tab === 'goals') return { value: stats.goals, label: plural(stats.goals, 'gol', 'gols') };
  if (tab === 'assists') return { value: stats.assists, label: plural(stats.assists, 'assistência', 'assistências') };
  if (tab === 'ratings') return { value: stats.ratingAvg.toFixed(2), label: 'nota média' };
  if (tab === 'keepers') return { value: stats.saves, label: plural(stats.saves, 'defesa', 'defesas') };
  if (tab === 'tackles') return { value: stats.tackles, label: plural(stats.tackles, 'desarme', 'desarmes') };
  return {
    value: <span className="inline-flex items-center gap-1">{stats.yellowCards}<CardIcon color="yellow" />{stats.redCards > 0 && <>{' '}{stats.redCards}<CardIcon color="red" /></>}</span>,
    label: 'cartões',
  };
}

/** What orders a category (ties share a rank) and what the bar under a row measures. */
function rankKey(tab: StatsSubTab, p: LeaderPlayer): number {
  const { stats } = p;
  if (tab === 'goals') return stats.goals;
  if (tab === 'assists') return stats.assists;
  if (tab === 'ratings') return Math.round(stats.ratingAvg * 100);
  if (tab === 'keepers') return stats.saves;
  if (tab === 'tackles') return stats.tackles;
  return stats.redCards * 10 + stats.yellowCards;
}
/** A small gold crown that sits on the top edge of the card, fully inside the page (no cut-off at the border). */
function GoldCrown() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 26" width="34" height="25" className="absolute -top-3 left-1/2 -translate-x-1/2 drop-shadow-[0_2px_6px_rgba(201,168,76,0.55)]">
      <defs>
        <linearGradient id="crown-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F6DD8A" />
          <stop offset="0.55" stopColor="#D9B24C" />
          <stop offset="1" stopColor="#A9822B" />
        </linearGradient>
      </defs>
      <path d="M3 22 L1.5 7 L10 13.5 L18 3 L26 13.5 L34.5 7 L33 22 Z" fill="url(#crown-gold)" stroke="#7A5A1B" strokeWidth="1" strokeLinejoin="round" />
      <rect x="3" y="20" width="30" height="4" rx="1.5" fill="#C9A24A" stroke="#7A5A1B" strokeWidth="1" />
      <circle cx="1.5" cy="6.5" r="2" fill="#F6DD8A" stroke="#7A5A1B" strokeWidth="0.8" />
      <circle cx="18" cy="3" r="2.2" fill="#F6DD8A" stroke="#7A5A1B" strokeWidth="0.8" />
      <circle cx="34.5" cy="6.5" r="2" fill="#F6DD8A" stroke="#7A5A1B" strokeWidth="0.8" />
      <circle cx="18" cy="15" r="2" fill="#7A1B2B" />
    </svg>
  );
}
const MEDALS = ['var(--ui-brand)', '#D1D5DB', '#C2773A'];

/**
 * Phone ranking: a podium (1st centred and larger, 2nd and 3rd beside it), then rows. Every level has the same anatomy (portrait, name, club crest and name, number).
 * Ties share a rank. Names wrap, never cut. The metric's unit is said once, in the section header.
 */
function PhoneLeaders({ tab, list, hub }: { tab: StatsSubTab; list: LeaderPlayer[]; hub: LeagueHub }) {
  const { playerTeam, allTeams } = hub;
  const teamOf = (player: LeaderPlayer) => allTeams.find(team => team.id === player.teamId);
  const ranks = list.map((player, i) => {
    let r = i + 1;
    while (r > 1 && rankKey(tab, list[r - 2]) === rankKey(tab, player)) r--;
    return r;
  });
  const shown = list.slice(0, 15);
  const leader = list[0];
  const myIndex = list.findIndex(player => player.teamId === playerTeam?.id);
  const pinned = myIndex >= 15 ? myIndex : -1;
  const club = (player: LeaderPlayer, size: number, center: boolean) => {
    const team = teamOf(player);
    return (
      <span className={cn('flex min-w-0 gap-1', center ? 'flex-col items-center gap-1 text-center' : 'items-center')}>
        <Crest crestId={team?.crestId} name={team?.name ?? player.teamName} size={size} />
        <span className={cn('min-w-0 font-semibold leading-tight text-[var(--ui-text-muted)] [overflow-wrap:anywhere]', center ? 'text-[13px]' : 'text-[12px]')} style={{ fontFamily: 'var(--font-game), sans-serif' }}>{team?.name ?? player.teamName}</span>
      </span>
    );
  };

  // A stepped podium: 1st is the biggest, 2nd smaller, 3rd smaller still. The heights are fixed per step (not by the
  // length of a name) so the steps always read the same.
  const TIERS = [
    { grow: 'flex-[1.3] pt-7 h-[264px]', avatar: 72, name: 'text-[16px]', num: 'text-4xl', numCards: 'text-2xl' },
    { grow: 'flex-[1.1] pt-5 h-[238px]', avatar: 60, name: 'text-[14px]', num: 'text-3xl', numCards: 'text-xl' },
    { grow: 'flex-1 pt-4 h-[212px]', avatar: 52, name: 'text-[13px]', num: 'text-2xl', numCards: 'text-lg' },
  ];
  const podiumCard = (index: number) => {
    // The step follows the RANK, not the position: tied players share a rank and so the same size.
    const tier = TIERS[Math.min(2, ranks[index] - 1)];
    const first = ranks[index] === 1;
    const player = shown[index];
    if (!player) return null;
    const mine = player.teamId === playerTeam?.id;
    const medal = MEDALS[Math.min(2, ranks[index] - 1)] ?? MEDALS[2];
    const metric = leaderMetric(tab, player);
    return (
      <div
        key={player.id}
        className={cn('relative flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border px-2 pb-3 text-center', tier.grow)}
        style={{
          background: first ? 'radial-gradient(120% 90% at 50% 0%, rgba(201,168,76,.18), transparent 70%), var(--ui-surface-1)' : 'var(--ui-surface-1)',
          borderColor: mine ? 'var(--ui-brand)' : first ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)',
          boxShadow: mine ? '0 0 0 1px var(--ui-brand) inset' : undefined,
        }}
        aria-label={`${ranks[index]}º lugar: ${player.shortName}, ${teamOf(player)?.name ?? player.teamName}`}
      >
        {ranks[index] === 1 && <GoldCrown />}
        <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full font-display text-sm leading-none text-[#0B0B14]" style={{ background: medal }}>{ranks[index]}</span>
        <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={tier.avatar} />
        {/* Name and club share the space left between the portrait and the number, centred in it. */}
        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col items-center justify-center gap-1.5">
          <div className={cn('font-black leading-tight text-white [overflow-wrap:anywhere]', tier.name)} style={{ fontFamily: 'var(--font-game), sans-serif' }}>{player.shortName}</div>
          {club(player, 24, true)}
        </div>
        <div className={cn('font-display font-black leading-none text-[var(--ui-brand)]', tab === 'cards' ? tier.numCards : tier.num)}>{metric.value}</div>
      </div>
    );
  };

  const row = (player: LeaderPlayer, rank: number, key: string, tag?: string) => {
    const mine = player.teamId === playerTeam?.id;
    const metric = leaderMetric(tab, player);
    return (
      <li
        key={key}
        className="flex min-h-14 items-center gap-2.5 border-b border-[var(--ui-line-subtle)] px-3 py-2 last:border-b-0"
        style={{ background: mine ? 'var(--ui-surface-2)' : undefined, boxShadow: mine ? 'inset 3px 0 0 var(--ui-brand)' : undefined }}
      >
        <span className="w-7 shrink-0 text-center font-display text-base text-[var(--ui-text-faint)]">{tag ?? rank}</span>
        <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={38} />
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-black leading-tight text-white [overflow-wrap:anywhere]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
            {player.shortName} <span className="ml-1 whitespace-nowrap text-[11px] font-bold text-[var(--ui-text-faint)]">{POS_PT[player.position] ?? player.position}</span>
          </div>
          <div className="mt-0.5">{club(player, 14, false)}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-xl font-black leading-none text-[var(--ui-brand)]">{metric.value}</div>
          {tab === 'ratings' && <div className="mt-1 text-[11px] font-semibold text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>{player.stats.played} jogos</div>}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-end gap-2">
        {podiumCard(1)}
        {podiumCard(0)}
        {podiumCard(2)}
      </div>
      {shown.length > 3 && (
        <ol className="overflow-hidden rounded-2xl border border-[var(--ui-line-subtle)]" style={{ background: 'var(--ui-surface-1)' }}>
          {shown.slice(3).map((player, i) => row(player, ranks[i + 3], player.id))}
        </ol>
      )}
      {pinned >= 0 && (
        <ol className="overflow-hidden rounded-2xl border border-[var(--ui-brand-line)]" style={{ background: 'var(--ui-surface-1)' }} aria-label="Seu melhor">
          {row(list[pinned], ranks[pinned], `mine-${list[pinned].id}`, `${ranks[pinned]}º`)}
        </ol>
      )}
    </div>
  );
}

export default function StatsTab({ hub }: { hub: LeagueHub }) {
  const {
    activeTab, spoilerLock, spoilerWaiting, statsSubTab, setStatsSubTab, playerTeam, allTeams,
    topScorers, topAssists, topRatings, topKeepers, topTacklers, topCards, myPlayerStats,
  } = hub;
  const isPhone = useIsPhone();
  const phoneList = statsSubTab === 'goals' ? topScorers : statsSubTab === 'assists' ? topAssists : statsSubTab === 'ratings' ? topRatings : statsSubTab === 'keepers' ? topKeepers : statsSubTab === 'cards' ? topCards : topTacklers;
  return (
    <div className="competition-live-reading">
        {/* Estatísticas da Temporada */}
        {activeTab === 'scorers' && spoilerLock && (
          <SpoilerLock waiting={spoilerWaiting} label="ESTATÍSTICAS OCULTAS" />
        )}
        {activeTab === 'scorers' && !spoilerLock && isPhone && (
          <div className="space-y-4">
            <div role="group" aria-label="Categoria das estatísticas" className="grid grid-cols-12 gap-2">
              {PHONE_CATEGORIES.map(({ id, label, Icon }, index) => {
                const active = statsSubTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatsSubTab(id)}
                    className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-center text-[11px] font-bold leading-none transition-colors ${index < 4 ? 'col-span-3' : 'col-span-4'}`}
                    style={{
                      fontFamily: 'var(--font-game), sans-serif',
                      background: active ? 'var(--ui-brand-soft)' : 'var(--ui-surface-1)',
                      borderColor: active ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)',
                      color: active ? 'var(--ui-brand-strong)' : 'var(--ui-text-muted)',
                    }}
                  >
                    <Icon size={18} aria-hidden="true" />{label}
                  </button>
                );
              })}
            </div>

            {statsSubTab === 'squad' ? (
              <PlayerSeasonStatsPanel
                compact
                rows={myPlayerStats}
                title="ESTATÍSTICAS DO MEU ELENCO"
                emptyMessage="Seu elenco ainda não tem estatísticas. Elas aparecem depois das primeiras partidas."
              />
            ) : (
              <section aria-label={PHONE_TITLES[statsSubTab]?.title}>
                <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                  <h2 className="text-base font-black text-white">{PHONE_TITLES[statsSubTab]?.title}</h2>
                  <span className="text-[12px] font-semibold text-[var(--ui-text-muted)]">{PHONE_TITLES[statsSubTab]?.unit}</span>
                </div>
                {phoneList.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--ui-line-subtle)] px-5 py-10 text-center text-sm text-[var(--ui-text-muted)]" style={{ background: 'var(--ui-surface-1)', fontFamily: 'var(--font-game), sans-serif' }}>
                    Ninguém aparece aqui ainda. Jogue a primeira rodada para abrir o ranking.
                  </div>
                ) : (
                  <PhoneLeaders tab={statsSubTab} list={phoneList} hub={hub} />
                )}
              </section>
            )}
          </div>
        )}
        {activeTab === 'scorers' && !spoilerLock && !isPhone && (
          <div className="space-y-4">
            {/* Sub-tabs share the same editorial navigation grammar as the hub tabs. */}
            <Tabs
              value={statsSubTab}
              onValueChange={(value) => setStatsSubTab(value as typeof statsSubTab)}
            >
              <TabList>
              {[
                { id: 'squad', label: 'MEU ELENCO', Icon: UsersRound },
                { id: 'goals', label: 'GOLS', Icon: Goal },
                { id: 'assists', label: 'ASSISTÊNCIAS', Icon: Send },
                { id: 'ratings', label: 'NOTA MÉDIA', Icon: Star },
                { id: 'keepers', label: 'GOLEIROS', Icon: Hand },
                { id: 'tackles', label: 'DESARMES', Icon: Swords },
                { id: 'cards', label: 'DISCIPLINA', Icon: AlertTriangle },
              ].map(({ id, label, Icon }) => {
                return (
                  <Tab
                    key={id}
                    value={id}
                  >
                    <span className="inline-flex items-center gap-2"><Icon size={15} /> {label}</span>
                  </Tab>
                );
              })}
              </TabList>
            </Tabs>

            {statsSubTab === 'squad' ? (
              <PlayerSeasonStatsPanel
                rows={myPlayerStats}
                title="ESTATÍSTICAS DO MEU ELENCO"
                emptyMessage="Seu elenco ainda não tem estatísticas registradas. Elas aparecem depois das primeiras partidas."
              />
            ) : (
            <div key={statsSubTab} className="rounded-xl overflow-hidden border border-[var(--ui-surface-3)]" style={{ background: 'var(--ui-surface-1)' }}>
              {/* Header label */}
              <div className="px-5 py-4 border-b border-[var(--ui-surface-3)] bg-[var(--ui-bg-raised)] flex justify-between items-center">
                <span className="ui-section-label">
                  {statsSubTab === 'goals' && 'ARTILHARIA DO CAMPEONATO'}
                  {statsSubTab === 'assists' && 'LÍDERES EM ASSISTÊNCIAS'}
                  {statsSubTab === 'ratings' && 'MELHORES NOTAS DA COMPETIÇÃO (MÍN. 3 JOGOS)'}
                  {statsSubTab === 'keepers' && 'GOLEIROS COM MAIS DEFESAS REALIZADAS'}
                  {statsSubTab === 'tackles' && 'LÍDERES EM DESARMES DO CAMPEONATO'}
                  {statsSubTab === 'cards' && 'DISCIPLINA — MAIS CARTÕES DA COMPETIÇÃO'}
                </span>
              </div>

              {(() => {
                const getActiveList = () => {
                  if (statsSubTab === 'goals') return topScorers;
                  if (statsSubTab === 'assists') return topAssists;
                  if (statsSubTab === 'ratings') return topRatings;
                  if (statsSubTab === 'keepers') return topKeepers;
                  if (statsSubTab === 'cards') return topCards;
                  return topTacklers;
                };

                const currentList = getActiveList();

                if (currentList.length === 0) {
                  return (
                    <div className="py-12 px-5 text-center text-sm text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                      Nenhum registro encontrado para esta categoria ainda. Avance rodadas para computar estatísticas!
                    </div>
                  );
                }

                return (
                  <div className="divide-y divide-[var(--ui-surface-3)] lg:columns-2 lg:gap-0">
                    {/* Desktop: two columns, read top to bottom (1–8 left, 9–15 right). */}
                    {currentList.slice(0, 15).map((player, i) => {
                      const isPlayerTeam = player.teamId === playerTeam?.id;
                      const displayTeamName = allTeams.find(team => team.id === player.teamId)?.name ?? player.teamName;

                      // Resolve metric values
                      let metricVal: ReactNode = 0;
                      let metricLabel = "";

                      if (statsSubTab === 'goals') {
                        metricVal = player.stats.goals;
                        metricLabel = metricVal === 1 ? 'gol' : 'gols';
                      } else if (statsSubTab === 'assists') {
                        metricVal = player.stats.assists;
                        metricLabel = metricVal === 1 ? 'assistência' : 'assistências';
                      } else if (statsSubTab === 'ratings') {
                        metricVal = player.stats.ratingAvg.toFixed(2);
                        metricLabel = 'nota média';
                      } else if (statsSubTab === 'keepers') {
                        metricVal = player.stats.saves;
                        metricLabel = metricVal === 1 ? 'defesa' : 'defesas';
                      } else if (statsSubTab === 'tackles') {
                        metricVal = player.stats.tackles;
                        metricLabel = metricVal === 1 ? 'desarme' : 'desarmes';
                      } else if (statsSubTab === 'cards') {
                        metricVal = <span className="inline-flex items-center gap-1">{player.stats.yellowCards}<CardIcon color="yellow" />{player.stats.redCards > 0 && <>{' '}{player.stats.redCards}<CardIcon color="red" /></>}</span>;
                        metricLabel = 'cartões';
                      }

                      return (
                        <div
                          key={`${statsSubTab}-${player.id}`}
                          className="flex items-center gap-2 px-3 py-3 break-inside-avoid sm:gap-4 sm:px-5 sm:py-4"
                          style={{
                            background: isPlayerTeam ? 'var(--ui-surface-2)' : i % 2 === 0 ? 'var(--ui-bg-raised)' : 'var(--ui-bg)',
                          }}
                        >
                          {/* Rank number */}
                          <span className="w-7 text-center font-black text-base" style={{
                            fontFamily: 'var(--font-display), sans-serif',
                            color: i === 0 ? 'var(--ui-brand)' : i === 1 ? '#D1D5DB' : i === 2 ? '#B45309' : 'var(--ui-text-faint)',
                          }}>
                            {i + 1}
                          </span>

                          {/* Player face avatar (robust fallback) */}
                          <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={40} />

                          {/* Player details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="min-w-0 whitespace-normal break-words text-body font-black leading-tight text-white" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                                {player.shortName}
                              </span>
                              <span className="inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-black text-white" style={{ background: '#222' }}>
                                {POS_PT[player.position] ?? player.position}
                              </span>
                            </div>
                            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-label font-semibold text-[var(--ui-text-muted)]" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                              {displayTeamName && <>
                                <span className="min-w-0 whitespace-normal break-words leading-tight">{displayTeamName}</span>
                                <span className="shrink-0" aria-hidden="true">·</span>
                              </>}
                              <span className="shrink-0 text-[var(--ui-text-muted)]">{player.stats.played} {player.stats.played === 1 ? 'jogo' : 'jogos'}</span>
                            </div>
                          </div>

                          {/* Metric value box */}
                          <div className="text-right flex-shrink-0">
                            <div className="text-xl font-black" style={{
                              fontFamily: 'var(--font-display), sans-serif',
                              color: 'var(--ui-brand)'
                            }}>
                              {metricVal}
                            </div>
                            <div className="max-w-[88px] whitespace-normal break-words text-caption font-black uppercase leading-tight tracking-wide-caps text-[var(--ui-text-muted)] sm:max-w-none" style={{ fontFamily: 'var(--font-game), sans-serif' }}>
                              {metricLabel}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
            )}
          </div>
        )}
    </div>
  );
}
