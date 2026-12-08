// The round screen on a phone: your own match big (crests, names, score or the bet), and the other matches of
// the round as compact rows you can fold away. A row opens the bet slip before the match and the match details
// after it, so there is no "Apostar" button repeated on every card.
import { CircleCheck, CircleX, Target } from 'lucide-react';
import { buildLeagueMatchKey } from '@shared/game/bets';
import Crest from '../../components/game/Crest';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { Button } from '../../design-system';
import SpectateButton from '../../components/game/SpectateButton';
import { standingStatus } from './standingStatus';
import type { LeagueHub } from './useLeagueHub';
import { HubMissionsBanner, HubMissionsFooter } from './HubPhoneChrome';
import NoMatchCard from './NoMatchCard';
import { LiveEvents, LiveScore } from './liveRound';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };
type Fixture = LeagueHub['displayedRoundFixtures'][number];

/** Everything a fixture needs to be drawn, resolved once for the hero and the rows. */
function useFixtureView(hub: LeagueHub) {
  const { state, localTeamId, playerTeam, getTeamName, allTeams, isLeagueMatchRevealed, openMatchDetails, betFor, setBetSlip, leagueRound } = hub;
  return (fixture: Fixture) => {
    const homeName = getTeamName(fixture.homeTeamId);
    const awayName = getTeamName(fixture.awayTeamId);
    const isHuman = (id: string) => (state.mode === 'online' ? state.onlinePlayers.some(player => player.id === id) : id === playerTeam?.id);
    const colorOf = (id: string) => (id === localTeamId ? 'var(--ui-brand-strong)' : isHuman(id) ? 'var(--ui-info)' : 'var(--ui-text)');
    const matchKey = buildLeagueMatchKey(leagueRound, fixture.homeTeamId, fixture.awayTeamId);
    const liveResult = hub.live?.resultFor(fixture.homeTeamId, fixture.awayTeamId);
    const revealed = !liveResult && isLeagueMatchRevealed(fixture);
    const detailsResult = fixture.played && fixture.result && revealed && fixture.result.playerStats ? fixture.result : null;
    return {
      fixture,
      homeName,
      awayName,
      homeCrest: allTeams.find(team => team.id === fixture.homeTeamId)?.crestId,
      awayCrest: allTeams.find(team => team.id === fixture.awayTeamId)?.crestId,
      homeColor: colorOf(fixture.homeTeamId),
      awayColor: colorOf(fixture.awayTeamId),
      score: fixture.played && fixture.result && revealed ? fixture.result : null,
      liveResult,
      liveOrHidden: !revealed && fixture.played,
      bet: betFor(matchKey),
      openBet: () => setBetSlip({ matchKey, homeName, awayName, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId }),
      openDetails: detailsResult ? () => openMatchDetails({ ...detailsResult, round: fixture.round }, { isKnockout: false, isFinal: false }) : undefined,
    };
  };
}

/** What your bet on a match says, in one line. */
function betSummary(view: ReturnType<ReturnType<typeof useFixtureView>>, revealed: boolean): { text: string; won: boolean | null } | null {
  const { bet } = view;
  if (!bet) return null;
  if (!view.fixture.played) return { text: `Apostou ${bet.stake} pts`, won: null };
  if (!bet.revealed || !revealed) return { text: 'Aposta em andamento', won: null };
  const text = bet.tier === 'exact' ? `Placar exato (+${bet.payout})`
    : bet.tier === 'outcome' ? `Resultado certo (+${bet.payout})`
      : bet.tier === 'builder' ? `Aposta certa (+${bet.payout})`
        : `Aposta perdida (−${bet.stake})${(bet.protectionRefund ?? 0) > 0 ? ` · devolução +${bet.protectionRefund}` : ''}`;
  return { text, won: Boolean(bet.won) };
}

export function RoundHero({ hub, onWatch }: { hub: LeagueHub; /** Rodada ao vivo: rever o seu jogo depois que acabou. */ onWatch?: () => void }) {
  const { displayedRoundFixtures, localTeamId, leagueRound } = hub;
  const view = useFixtureView(hub);
  const wideCrest = useMediaQuery('(min-width: 1280px)');
  const mine = displayedRoundFixtures.find(fixture => fixture.homeTeamId === localTeamId || fixture.awayTeamId === localTeamId);

  if (!mine) {
    return (
      <>
      <NoMatchCard title="Seu clube folga nesta rodada" text="Os jogos aparecem logo abaixo, cada resultado assim que termina." />
      {/* No match of your own to attach to: the strip stands alone under the card. */}
      {hub.missionsOpen && !hub.live && <div className="mt-3"><HubMissionsBanner hub={hub} /></div>}
      </>
    );
  }

  const v = view(mine);
  const bet = betSummary(v, true);
  const decided = Boolean(v.score);

  const side = (name: string, crest: string | null | undefined, color: string) => (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Crest crestId={crest} name={name} size={wideCrest ? 96 : 64} />
      <span className="max-w-full text-[15px] xl:text-xl font-black leading-tight [overflow-wrap:anywhere]" style={{ ...GAME, color }}>{name}</span>
    </div>
  );

  return (
    <section aria-label="Seu jogo" className="rounded-2xl border border-[var(--ui-brand-line)] bg-[var(--ui-surface-1)] p-4 xl:p-6 [background-image:radial-gradient(110%_80%_at_50%_0%,rgba(201,168,76,.14)_0%,transparent_65%)]">
      <div className="flex items-center" style={GAME}>
        <span className="text-[11px] xl:text-sm font-bold uppercase tracking-[0.14em] text-[var(--ui-text-faint)]">{decided ? 'Seu jogo · encerrado' : `Seu jogo · rodada ${leagueRound}`}</span>
      </div>

      <div className="mt-4 xl:mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2 xl:gap-4">
        {side(v.homeName, v.homeCrest, v.homeColor)}
        <div className="w-[76px] xl:w-[140px] text-center">
          {hub.live && v.liveResult ? (
            <div className="flex flex-col items-center"><LiveScore result={v.liveResult} live={hub.live} hero /></div>
          ) : v.score ? (
            <div className="font-display text-[40px] xl:text-[64px] leading-none tabular-nums text-[var(--ui-text)]">{v.score.homeGoals}<span className="px-1 text-[var(--ui-text-faint)]">–</span>{v.score.awayGoals}</div>
          ) : v.liveOrHidden ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ui-brand)]" style={GAME}><span className="size-2 rounded-full bg-red-600" />AO VIVO</span>
          ) : (
            <span className="font-display text-3xl xl:text-5xl leading-none text-[var(--ui-text-faint)]">×</span>
          )}
        </div>
        {side(v.awayName, v.awayCrest, v.awayColor)}
      </div>

      <div className="mt-4 xl:mt-6 flex flex-col items-center gap-2">
        {hub.live && v.liveResult ? <LiveEvents result={v.liveResult} live={hub.live} /> : !mine.played ? (hub.areas.bets &&
          <Button intent={v.bet ? 'secondary' : 'ghost'} size="small" onClick={v.openBet} className="min-h-11 border border-[var(--ui-brand-line)] px-4 text-[var(--ui-brand-strong)] xl:min-h-12 xl:px-6 xl:text-base">
            <Target size={16} aria-hidden="true" />{v.bet ? `Apostou ${v.bet.stake} pts · ver bilhete` : 'Apostar neste jogo'}
          </Button>
        ) : bet ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] xl:text-base font-black" style={{ ...GAME, color: bet.won === null ? 'var(--ui-brand)' : bet.won ? 'var(--ui-success)' : 'var(--ui-danger)' }}>
            {bet.won === null ? <Target size={15} aria-hidden="true" /> : bet.won ? <CircleCheck size={15} aria-hidden="true" /> : <CircleX size={15} aria-hidden="true" />}{bet.text}
          </span>
        ) : null}
        {onWatch && !hub.live && mine.played && v.score ? <SpectateButton label="ASSISTIR JOGO" onClick={onWatch} /> : null}
        {v.openDetails ? <Button intent="ghost" size="small" onClick={v.openDetails} className="min-h-11">Ver detalhes da partida</Button> : null}
      </div>
      {/* The missions, as the foot of this card: always visible, and part of the match you are about to play. */}
      {hub.missionsOpen && !hub.live && <div className="-mx-4 -mb-4 mt-4 xl:-mx-6 xl:-mb-6 xl:mt-6 overflow-hidden rounded-b-2xl"><HubMissionsFooter hub={hub} /></div>}
    </section>
  );
}

/** Your place in the table in a line: points and record, and what that means for qualification. */
export function StandingStrip({ hub }: { hub: LeagueHub }) {
  const { isKnockout, playerStanding, playerPosition, isLeagueOnly, isGroupStage, groupQualified, directQual, playoffQual, playerGroupLabel, directTeams, qualifiedTeams, setActiveTab } = hub;
  if (isKnockout || !playerStanding) return null;
  const status = standingStatus({ isLeagueOnly, isGroupStage, groupQualified, directQual, playoffQual, playerGroupLabel, directTeams, qualifiedTeams });
  const color = `var(--ui-${status.tone})`;
  return (
    <button
      type="button"
      onClick={() => setActiveTab('standings')}
      aria-label={`${playerPosition}º lugar, ${playerStanding.points} pontos. ${status.text}. Abrir a classificação`}
      className="flex w-full flex-col gap-2 rounded-2xl border px-4 py-3 text-left transition-colors active:brightness-125"
      style={{ ...GAME, borderColor: `var(--ui-${status.tone}-line)`, background: `linear-gradient(120deg, var(--ui-${status.tone}-soft), var(--ui-surface-1) 70%)` }}
    >
      <span className="flex items-center gap-3">
        <span className="font-display text-3xl leading-none" style={{ color }}>{playerPosition}º</span>
        <span className="ml-auto grid grid-cols-4 gap-4 text-center">
          {[['PTS', playerStanding.points], ['V', playerStanding.won], ['E', playerStanding.drawn], ['D', playerStanding.lost]].map(([label, value]) => (
            <span key={label}>
              <span className="block font-display text-xl leading-none tabular-nums text-[var(--ui-brand)]">{value}</span>
              <span className="mt-0.5 block text-[10px] font-bold tracking-[0.12em] text-[var(--ui-text-muted)]">{label}</span>
            </span>
          ))}
        </span>
      </span>
      <span className="flex items-center gap-1.5 border-t border-[var(--ui-line-subtle)] pt-2 text-[13px] font-semibold" style={{ color }}>
        {status.tone === 'danger' ? <CircleX size={15} aria-hidden="true" /> : <CircleCheck size={15} aria-hidden="true" />}{status.text}
      </span>
    </button>
  );
}
