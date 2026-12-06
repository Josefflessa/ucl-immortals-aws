import { memo, useMemo } from 'react';
import { Goal, Send, Star, Hand, Swords, AlertTriangle, UsersRound } from 'lucide-react';
import Crest from '../../components/game/Crest';
import PlayerAvatar from '../../components/game/PlayerAvatar';
import { POS_PT } from '@shared/game/gameData';
import type { PlayerSeasonStats } from '@shared/game/gameEngine';
import { Tab, TabList, Tabs } from '../../design-system';
import RoundInProgress from './RoundInProgress';
import type { LeagueHub } from './useLeagueHub';
import { CardIcon } from '../../components/game/StatusIcon';
import PlayerSeasonStatsPanel from '../../components/game/PlayerSeasonStatsPanel';
import { useHubLayout } from '../../hooks/useHubLayout';
import { cn } from '../../lib/utils';
import { MIN_MATCHES_FOR_RATING_LEADER } from '@shared/game/engine/tournament';
import { bestOfTeam, describeStats, splitPodium, visibleEntries, type LeaderCategory, type LeaderEntry } from './leaderboards';

type StatsSubTab = LeagueHub['statsSubTab'];
type LeaderPlayer = LeagueHub['leaderboards']['goals'][number]['player'];
type Entry = LeaderEntry<LeaderPlayer>;
type TeamLookup = (teamId: string) => { name: string; crestId?: string | null } | undefined;

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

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

const DESKTOP_CATEGORIES: { id: StatsSubTab; label: string; Icon: typeof Goal }[] = [
  { id: 'squad', label: 'MEU ELENCO', Icon: UsersRound },
  { id: 'goals', label: 'GOLS', Icon: Goal },
  { id: 'assists', label: 'ASSISTÊNCIAS', Icon: Send },
  { id: 'ratings', label: 'NOTA MÉDIA', Icon: Star },
  { id: 'keepers', label: 'GOLEIROS', Icon: Hand },
  { id: 'tackles', label: 'DESARMES', Icon: Swords },
  { id: 'cards', label: 'DISCIPLINA', Icon: AlertTriangle },
];

/** What each ranking is called, what its number means, the list's column title and what an empty ranking says. */
const CATEGORY_TEXT: Record<LeaderCategory, { title: string; unit: string; column: string; empty: string; desktopTitle: string }> = {
  goals: { title: 'Artilharia', unit: 'gols', column: 'Gols', empty: 'Ninguém marcou ainda.', desktopTitle: 'ARTILHARIA DO CAMPEONATO' },
  assists: { title: 'Assistências', unit: 'assistências', column: 'Assist.', empty: 'Ninguém deu assistência ainda.', desktopTitle: 'LÍDERES EM ASSISTÊNCIAS' },
  ratings: { title: 'Melhores notas', unit: `nota média · mín. ${MIN_MATCHES_FOR_RATING_LEADER} jogos`, column: 'Nota', empty: `Ninguém chegou a ${MIN_MATCHES_FOR_RATING_LEADER} jogos ainda.`, desktopTitle: `MELHORES NOTAS DA COMPETIÇÃO (MÍN. ${MIN_MATCHES_FOR_RATING_LEADER} JOGOS)` },
  keepers: { title: 'Goleiros', unit: 'defesas', column: 'Defesas', empty: 'Nenhum goleiro entrou em campo ainda.', desktopTitle: 'GOLEIROS COM MAIS DEFESAS REALIZADAS' },
  tackles: { title: 'Desarmes', unit: 'desarmes', column: 'Desarmes', empty: 'Ninguém desarmou ainda.', desktopTitle: 'LÍDERES EM DESARMES DO CAMPEONATO' },
  cards: { title: 'Disciplina', unit: 'amarelos e vermelhos', column: 'Cartões', empty: 'Nenhum cartão até agora.', desktopTitle: 'DISCIPLINA — MAIS CARTÕES DA COMPETIÇÃO' },
};

const isLeaderCategory = (tab: StatsSubTab): tab is LeaderCategory => tab !== 'squad';

/** The number a ranking is about, always in the same shape for every row of a category (cards: both counters). */
function MetricValue({ category, stats }: { category: LeaderCategory; stats: PlayerSeasonStats }) {
  if (category === 'cards') {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        <span className="inline-flex items-center gap-1">{stats.yellowCards}<CardIcon color="yellow" /></span>
        <span className="inline-flex items-center gap-1">{stats.redCards}<CardIcon color="red" /></span>
      </span>
    );
  }
  if (category === 'ratings') return <>{stats.ratingAvg.toFixed(2)}</>;
  if (category === 'keepers') return <>{stats.saves}</>;
  if (category === 'tackles') return <>{stats.tackles}</>;
  if (category === 'assists') return <>{stats.assists}</>;
  return <>{stats.goals}</>;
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

// A stepped podium: always the first three of the order, 2nd on the left, 1st in the middle, 3rd on the right. The three
// columns are one grid row that grows with the tallest content, so nothing can overflow; the step comes from a top
// offset per position and the bottoms line up. 1st is therefore never
// shorter than 2nd, nor 2nd than 3rd, and the portrait and the position badge sit at the same place in every card.
const STEP_OFFSET = [0, 24, 48];
const TIERS = [
  { avatar: 72, name: 'text-[16px]', num: 'text-4xl', numCards: 'text-2xl' },
  { avatar: 60, name: 'text-[14px]', num: 'text-3xl', numCards: 'text-xl' },
  { avatar: 52, name: 'text-[13px]', num: 'text-2xl', numCards: 'text-lg' },
];

function ClubLine({ player, teamOf, size, center }: { player: LeaderPlayer; teamOf: TeamLookup; size: number; center: boolean }) {
  const team = teamOf(player.teamId);
  const name = team?.name ?? (player as { teamName?: string }).teamName ?? '';
  return (
    <span className={cn('flex min-w-0 gap-1', center ? 'flex-col items-center text-center' : 'items-center')}>
      <Crest crestId={team?.crestId} name={name} size={size} />
      <span className={cn('min-w-0 font-semibold leading-tight text-[var(--ui-text-muted)] [overflow-wrap:anywhere]', center ? 'text-[13px]' : 'text-[12px]')} style={GAME}>{name}</span>
    </span>
  );
}

function PodiumCard({ entry, category, teamOf, mine }: { entry: Entry; category: LeaderCategory; teamOf: TeamLookup; mine: boolean }) {
  const step = Math.min(2, entry.rank - 1);
  const tier = TIERS[step];
  const first = entry.rank === 1;
  const medal = MEDALS[step];
  const { player, stats } = entry;
  return (
    <div
      className="relative flex min-w-0 flex-col items-center rounded-2xl border px-2 pb-3 pt-9 text-center"
      style={{
        marginTop: STEP_OFFSET[step],
        background: first ? 'radial-gradient(120% 90% at 50% 0%, rgba(201,168,76,.18), transparent 70%), var(--ui-surface-1)' : 'var(--ui-surface-1)',
        borderColor: mine ? 'var(--ui-brand)' : first ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)',
        boxShadow: mine ? '0 0 0 1px var(--ui-brand) inset' : undefined,
      }}
      aria-label={`${entry.rank}º lugar: ${player.shortName}, ${teamOf(player.teamId)?.name ?? ''}, ${describeStats(category, stats)}`}
    >
      {first && <GoldCrown />}
      <span data-podium="badge" className="absolute left-2 top-2 grid size-6 place-items-center rounded-full font-display text-sm leading-none text-[#0B0B14]" style={{ background: medal }}>{entry.rank}</span>
      <div data-podium="photo" className="shrink-0"><PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={tier.avatar} /></div>
      {/* Name and club take what is left between the portrait and the number, centred in it. */}
      <div data-podium="text" className="flex min-h-0 w-full min-w-0 flex-1 flex-col items-center justify-center gap-1.5 py-2">
        <div className={cn('font-black leading-tight text-white [overflow-wrap:anywhere]', tier.name)} style={GAME}>{player.shortName}</div>
        <ClubLine player={player} teamOf={teamOf} size={24} center />
      </div>
      {/* The number comes last, in the normal flow with its own room above: it never touches the text. */}
      <div data-podium="number" className={cn('shrink-0 pt-2 font-display font-black leading-none text-[var(--ui-brand)]', category === 'cards' ? tier.numCards : tier.num)}>
        <MetricValue category={category} stats={stats} />
        {category === 'ratings' && <div className="mt-1 text-[11px] xl:text-sm font-semibold text-[var(--ui-text-muted)]" style={GAME}>{stats.played} {stats.played === 1 ? 'jogo' : 'jogos'}</div>}
      </div>
    </div>
  );
}

function LeaderRow({ entry, category, teamOf, mine }: { entry: Entry; category: LeaderCategory; teamOf: TeamLookup; mine: boolean }) {
  const { player, stats } = entry;
  return (
    <li
      className="flex min-h-14 items-center gap-2.5 border-b border-[var(--ui-line-subtle)] px-3 py-2 last:border-b-0"
      style={{ background: mine ? 'var(--ui-surface-2)' : undefined, boxShadow: mine ? 'inset 3px 0 0 var(--ui-brand)' : undefined }}
      aria-label={`${entry.rank}º lugar, ${player.shortName}, ${teamOf(player.teamId)?.name ?? ''}, ${describeStats(category, stats)}`}
    >
      <span className="min-w-9 shrink-0 text-center font-display text-base tabular-nums text-[var(--ui-text-faint)]" aria-hidden="true">{entry.rank}º</span>
      <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={38} />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-black leading-tight text-white [overflow-wrap:anywhere]" style={GAME}>
          {player.shortName} <span className="ml-1 whitespace-nowrap text-[11px] xl:text-xs font-bold text-[var(--ui-text-faint)]">{POS_PT[player.position] ?? player.position}</span>
        </div>
        <div className="mt-0.5"><ClubLine player={player} teamOf={teamOf} size={14} center={false} /></div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-display text-xl font-black leading-none tabular-nums text-[var(--ui-brand)]"><MetricValue category={category} stats={stats} /></div>
        {category === 'ratings' && <div className="mt-1 text-[11px] xl:text-sm font-semibold text-[var(--ui-text-muted)]" style={GAME}>{stats.played} {stats.played === 1 ? 'jogo' : 'jogos'}</div>}
      </div>
    </li>
  );
}

/**
 * Phone ranking: a podium with the first three (2nd, 1st, 3rd from left to right), then the list with a small header,
 * then your best player if he is not on the screen. Positions are unique: ties are broken by the category's criteria.
 */
const PhoneLeaders = memo(function PhoneLeaders({ category, entries, myTeamId, teamOf }: { category: LeaderCategory; entries: Entry[]; myTeamId: string | undefined; teamOf: TeamLookup }) {
  const shown = useMemo(() => visibleEntries(entries), [entries]);
  const { podium, rest } = useMemo(() => splitPodium(shown), [shown]);
  const best = useMemo(() => bestOfTeam(entries, shown, myTeamId), [entries, shown, myTeamId]);
  // Left to right: 2nd, 1st, 3rd. With fewer than three players the missing places stay empty and the 1st stays in the middle.
  const slots: (Entry | undefined)[] = [podium[1], podium[0], podium[2]];
  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-3 items-stretch gap-2 pt-3">
        {slots.map((entry, index) => entry
          ? <PodiumCard key={entry.key} entry={entry} category={category} teamOf={teamOf} mine={entry.player.teamId === myTeamId} />
          : <div key={`empty-${index}`} aria-hidden="true" />)}
      </div>
      {rest.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-[var(--ui-line-subtle)]" style={{ background: 'var(--ui-surface-1)' }}>
          <div className="flex items-center gap-2.5 border-b border-[var(--ui-line-subtle)] px-3 py-1.5 text-[11px] xl:text-xs font-bold text-[var(--ui-text-faint)]" style={GAME} aria-hidden="true">
            <span className="min-w-9 text-center">Pos.</span>
            <span className="flex-1">Jogador</span>
            <span>{CATEGORY_TEXT[category].column}</span>
          </div>
          <ol>{rest.map(entry => <LeaderRow key={entry.key} entry={entry} category={category} teamOf={teamOf} mine={entry.player.teamId === myTeamId} />)}</ol>
        </div>
      )}
      {best && !best.inList && (
        <ol className="overflow-hidden rounded-2xl border border-[var(--ui-brand-line)]" style={{ background: 'var(--ui-surface-1)' }} aria-label="Seu melhor jogador">
          <LeaderRow entry={best.entry} category={category} teamOf={teamOf} mine />
        </ol>
      )}
    </div>
  );
});

export default function StatsTab({ hub }: { hub: LeagueHub }) {
  const {
    activeTab, roundInProgress, waitingNames, statsSubTab, setStatsSubTab, playerTeam, allTeams, leaderboards, myPlayerStats,
  } = hub;
  const phoneLayout = useHubLayout();
  const teamsById = useMemo(() => new Map(allTeams.map(team => [team.id, team])), [allTeams]);
  const teamOf: TeamLookup = useMemo(() => (teamId: string) => teamsById.get(teamId), [teamsById]);
  const category = isLeaderCategory(statsSubTab) ? statsSubTab : null;
  const entries = category ? leaderboards[category] : [];
  const text = category ? CATEGORY_TEXT[category] : null;
  const desktopShown = useMemo(() => visibleEntries(entries), [entries]);
  return (
    <div className="competition-live-reading">
        {/* Estatísticas da Temporada */}
        {activeTab === 'scorers' && roundInProgress && (
          <RoundInProgress names={waitingNames} className="mb-3" />
        )}
        {activeTab === 'scorers' && phoneLayout && (
          <div className="space-y-4 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)] xl:items-start xl:gap-6 xl:space-y-0">
            {/* Desktop: the seven categories as a column on the left, the ranking on the right (capped, so it stays readable). */}
            <div role="group" aria-label="Categoria das estatísticas" className="grid grid-cols-12 gap-2 xl:sticky xl:top-20 xl:flex xl:flex-col">
              {PHONE_CATEGORIES.map(({ id, label, Icon }, index) => {
                const active = statsSubTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatsSubTab(id)}
                    className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-center text-[11px] xl:text-sm font-bold leading-none transition-colors hover:border-[var(--ui-brand-line)] focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)] xl:flex-row xl:justify-start xl:gap-3 xl:px-4 xl:text-left xl:text-sm ${index < 4 ? 'col-span-3' : 'col-span-4'}`}
                    style={{
                      ...GAME,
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

            <div className="min-w-0 space-y-4 xl:max-w-4xl">
            {!category || !text ? (
              <PlayerSeasonStatsPanel
                compact
                rows={myPlayerStats}
                title="ESTATÍSTICAS DO MEU ELENCO"
                emptyMessage="Seu elenco ainda não tem estatísticas. Elas aparecem depois das primeiras partidas."
              />
            ) : (
              <section aria-label={text.title}>
                <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1" style={GAME}>
                  <h2 className="text-base font-black text-white">{text.title}</h2>
                  <span className="text-[12px] font-semibold text-[var(--ui-text-muted)]">{text.unit}</span>
                </div>
                {entries.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--ui-line-subtle)] px-5 py-10 text-center text-sm text-[var(--ui-text-muted)]" style={{ background: 'var(--ui-surface-1)', ...GAME }}>
                    {text.empty}
                  </div>
                ) : (
                  <PhoneLeaders category={category} entries={entries} myTeamId={playerTeam?.id} teamOf={teamOf} />
                )}
              </section>
            )}
            </div>
          </div>
        )}
        {activeTab === 'scorers' && !phoneLayout && (
          <div className="space-y-4">
            {/* Sub-tabs share the same editorial navigation grammar as the hub tabs. */}
            <Tabs
              value={statsSubTab}
              onValueChange={(value) => setStatsSubTab(value as typeof statsSubTab)}
            >
              <TabList>
              {DESKTOP_CATEGORIES.map(({ id, label, Icon }) => (
                <Tab key={id} value={id}>
                  <span className="inline-flex items-center gap-2"><Icon size={15} /> {label}</span>
                </Tab>
              ))}
              </TabList>
            </Tabs>

            {!category || !text ? (
              <PlayerSeasonStatsPanel
                rows={myPlayerStats}
                title="ESTATÍSTICAS DO MEU ELENCO"
                emptyMessage="Seu elenco ainda não tem estatísticas registradas. Elas aparecem depois das primeiras partidas."
              />
            ) : (
            <div key={statsSubTab} className="rounded-xl overflow-hidden border border-[var(--ui-surface-3)]" style={{ background: 'var(--ui-surface-1)' }}>
              {/* Header label */}
              <div className="px-5 py-4 border-b border-[var(--ui-surface-3)] bg-[var(--ui-bg-raised)] flex justify-between items-center">
                <span className="ui-section-label">{text.desktopTitle}</span>
              </div>

              {entries.length === 0 ? (
                <div className="py-12 px-5 text-center text-sm text-[var(--ui-text-muted)]" style={GAME}>
                  {text.empty}
                </div>
              ) : (
                <div className="divide-y divide-[var(--ui-surface-3)] lg:columns-2 lg:gap-0">
                  {/* Desktop: two columns, read top to bottom (1–8 left, 9–15 right). */}
                  {desktopShown.map((entry, i) => {
                    const { player, stats } = entry;
                    const isPlayerTeam = player.teamId === playerTeam?.id;
                    const displayTeamName = teamOf(player.teamId)?.name ?? '';
                    return (
                      <div
                        key={entry.key}
                        className="flex items-center gap-2 px-3 py-3 break-inside-avoid sm:gap-4 sm:px-5 sm:py-4"
                        aria-label={`${entry.rank}º lugar, ${player.shortName}, ${displayTeamName}, ${describeStats(category, stats)}`}
                        style={{
                          background: isPlayerTeam ? 'var(--ui-surface-2)' : i % 2 === 0 ? 'var(--ui-bg-raised)' : 'var(--ui-bg)',
                        }}
                      >
                        {/* Rank number: tied players share it */}
                        <span className="min-w-9 text-center font-black text-base tabular-nums" style={{
                          fontFamily: 'var(--font-display), sans-serif',
                          color: entry.rank === 1 ? 'var(--ui-brand)' : entry.rank === 2 ? '#D1D5DB' : entry.rank === 3 ? '#B45309' : 'var(--ui-text-faint)',
                        }}>
                          {entry.rank}º
                        </span>

                        {/* Player face avatar (robust fallback) */}
                        <PlayerAvatar playerId={player.id} photoUrl={player.photoUrl} rarity={player.rarity} size={40} />

                        {/* Player details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="min-w-0 whitespace-normal break-words text-body font-black leading-tight text-white" style={GAME}>
                              {player.shortName}
                            </span>
                            <span className="inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-black text-white" style={{ background: '#222' }}>
                              {POS_PT[player.position] ?? player.position}
                            </span>
                          </div>
                          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-label font-semibold text-[var(--ui-text-muted)]" style={GAME}>
                            {displayTeamName && <>
                              <span className="min-w-0 whitespace-normal break-words leading-tight">{displayTeamName}</span>
                              <span className="shrink-0" aria-hidden="true">·</span>
                            </>}
                            <span className="shrink-0 text-[var(--ui-text-muted)]">{stats.played} {stats.played === 1 ? 'jogo' : 'jogos'}</span>
                          </div>
                        </div>

                        {/* Metric value box */}
                        <div className="text-right flex-shrink-0">
                          <div className="text-xl font-black tabular-nums" style={{
                            fontFamily: 'var(--font-display), sans-serif',
                            color: 'var(--ui-brand)'
                          }}>
                            <MetricValue category={category} stats={stats} />
                          </div>
                          <div className="max-w-[88px] whitespace-normal break-words text-caption font-black uppercase leading-tight tracking-wide-caps text-[var(--ui-text-muted)] sm:max-w-none" style={GAME}>
                            {text.column === 'Nota' ? 'nota média' : text.unit.split(' · ')[0]}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}
          </div>
        )}
    </div>
  );
}
