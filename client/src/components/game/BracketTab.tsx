/**
 * BracketTab — full knockout bracket (Playoffs → Oitavas → Quartas → Semis → Final).
 *
 * One column per round, joined by connector lines, so it reads as a tree. Decided rounds show the
 * aggregate and who advanced; the ACTIVE round shows only the matchup (scores hidden to avoid spoilers
 * until it is resolved and everyone has watched, and the connectors keep dashed until then); future
 * rounds show "A definir" slots. The player's own path is gold from card to card, up to the trophy.
 *
 * Phone: the phase header stays under the hub's top bar while the page scrolls and is a shortcut to each
 * column; the tree scrolls sideways with a snap per phase, opens on the round being played, and a fade on
 * the right edge says there is more. A tap on a tie opens its legs and who the winner meets next.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Lock, Trophy, Users } from 'lucide-react';
import { useGame } from '../../contexts/GameContext';
import { useTeams } from '../../hooks/useTeams';
import { getActiveKnockoutMatches, knockoutRoundLabel } from '@shared/game/gameEngine';
import { GameModal } from '../../design-system';
import { cn } from '../../lib/utils';
import Crest from './Crest';

type Leg = { homeGoals: number; awayGoals: number };
type Tie = {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  played?: boolean;
  isSingleLeg?: boolean;
  leg1?: Leg | null;
  leg2?: Leg | null;
  result?: (Leg & { winner?: string; penaltyWinner?: string; homePenalties?: number; awayPenalties?: number }) | null;
};
type Status = 'done' | 'active' | 'future';

const ROUND_ORDER = ['playoffs', 'round16', 'quarters', 'semis', 'final'] as const;
const GAME = { fontFamily: 'var(--font-game), sans-serif' };
const COLUMN_WIDTH = 172;
const COLUMN_GAP = 24;
const GOLD = 'var(--ui-brand)';
const LINE = 'var(--ui-line-strong)';

export default function BracketTab({ reviewMode = false }: { reviewMode?: boolean } = {}) {
  const { state } = useGame();
  const { knockoutBracket } = state;
  const { localTeamId, allTeams, getTeamName: resolveTeamName } = useTeams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRowRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ more: false });
  // The hub's top bar can be taller than its minimum: the phase header sticks right under it, wherever it ends.
  const [stickyTop, setStickyTop] = useState<number | null>(null);
  const [openTie, setOpenTie] = useState<{ tie: Tie; key: string; index: number } | null>(null);
  const currentRoundKey = knockoutBracket?.currentRound ?? '';

  const syncScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (headerRowRef.current) headerRowRef.current.style.transform = `translateX(${-el.scrollLeft}px)`;
    setEdge({ more: el.scrollLeft + el.clientWidth < el.scrollWidth - 6 });
  };
  const scrollToRound = (key: string, smooth: boolean) => {
    const el = scrollRef.current;
    const column = el?.querySelector<HTMLElement>(`[data-round="${key}"]`);
    if (!el || !column) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: Math.max(0, column.offsetLeft - 16), behavior: smooth && !reduce ? 'smooth' : 'auto' });
  };
  useEffect(() => {
    const measure = () => {
      const bar = document.querySelector('header.sticky');
      setStickyTop(bar ? Math.ceil(bar.getBoundingClientRect().height) : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  // Opens on the round being played (the review of a finished competition starts at the first round).
  useEffect(() => {
    if (!reviewMode && currentRoundKey) scrollToRound(currentRoundKey, false);
    syncScroll();
    // Then bring your own tie of that round into view. After the hub has scrolled the new screen to the top.
    const timer = window.setTimeout(() => {
      const mine = scrollRef.current?.querySelector<HTMLElement>(`[data-round="${currentRoundKey}"] [data-mine="true"]`);
      if (!mine || reviewMode || !window.matchMedia('(max-width: 1023px)').matches) return;
      const top = mine.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2 + mine.offsetHeight / 2;
      window.scrollTo({ top: Math.max(0, top) });
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRoundKey, reviewMode]);

  if (!knockoutBracket) return null;
  const kb = knockoutBracket as any;
  const firstRoundSize = typeof kb.firstRoundSize === 'number' ? kb.firstRoundSize : 16;
  // A 16-team qualification line skips the playoff entirely. Hide that column
  // so the active marker and bracket hierarchy start at the Round of 16.
  const roundOrder: string[] = firstRoundSize < 16
    ? (firstRoundSize === 4 ? ['round16', 'final'] : ['round16', 'quarters', 'final'])
    : (kb.playoffs?.length ? [...ROUND_ORDER] : ROUND_ORDER.filter(key => key !== 'playoffs'));
  const getTeamName = (teamId: string) => resolveTeamName(teamId, '');
  const crestOf = (teamId: string) => allTeams.find(team => team.id === teamId)?.crestId;

  const isMe = (teamId: string) =>
    !!teamId && (teamId === localTeamId ||
      (state.mode === 'online' && state.onlinePlayers.some(p => p.id === teamId && p.socketId === state.socketId)));
  const isHuman = (teamId: string) => state.mode === 'online' && !!teamId && state.onlinePlayers.some(p => p.id === teamId);

  const curIdx = roundOrder.indexOf(knockoutBracket.currentRound as any);
  const activeTies = getActiveKnockoutMatches(knockoutBracket) as Tie[];
  const activeTeamIds = new Set(activeTies.flatMap(tie => [tie.homeTeamId, tie.awayTeamId]));
  const activeHumanPlayers = state.mode === 'online'
    ? state.onlinePlayers.filter(player => player.connected && activeTeamIds.has(player.id))
    : [];
  const allActivePlayersWatched = activeHumanPlayers.length === 0
    || activeHumanPlayers.every(player => state.onlineWatchedPlayers.includes(player.id));

  const tiesFor = (key: string): Tie[] => {
    if (key === 'quarters') return kb.quarterFinals || [];
    if (key === 'semis') return kb.semiFinals || [];
    if (key === 'final') return kb.final ? [kb.final] : [];
    return kb[key] || [];
  };

  const slotsFor = (key: string): number => {
    const real = tiesFor(key);
    if (real.length > 0) return real.length;
    if (firstRoundSize < 16) {
      const compactSlots: Record<string, number> = {
        round16: Math.max(1, firstRoundSize / 2),
        quarters: Math.max(1, firstRoundSize / 4),
        semis: Math.max(1, firstRoundSize / 8),
        final: 1,
      };
      return compactSlots[key] ?? 1;
    }
    return ({ playoffs: 8, round16: 8, quarters: 4, semis: 2, final: 1 } as Record<string, number>)[key] ?? 1;
  };

  const statusOf = (key: string, ri: number): Status => {
    const real = tiesFor(key);
    const roundComplete = real.length > 0 && real.every(tie => tie.played && tie.result);
    return reviewMode && roundComplete ? 'done' : ri < curIdx ? 'done' : ri === curIdx ? 'active' : 'future';
  };

  /** What a tie may show right now. The scores (and so the winner) stay hidden until they have been watched. */
  const viewOf = (tie: Tie | null, status: Status) => {
    const hasTeams = !!tie && (!!tie.homeTeamId || !!tie.awayTeamId);
    const decided = !!tie?.played && !!tie.result;
    const mine = isMe(tie?.homeTeamId || '') || isMe(tie?.awayTeamId || '');
    const activeTieWatched = state.mode === 'online'
      ? allActivePlayersWatched
      : !mine || (tie?.isSingleLeg === true
        ? state.watchedKnockoutMatches.includes(tie.id)
        : !!tie && state.watchedKnockoutMatches.includes(`${tie.id}_l1`) && state.watchedKnockoutMatches.includes(`${tie.id}_l2`));
    // In solo, only the player's own tie waits for its replay; online results
    // stay hidden until all connected participants in the active round watched.
    const hideScore = status === 'future' || !decided || (!reviewMode && status === 'active' && !activeTieWatched);
    const winner = decided && !hideScore ? tie?.result?.winner : undefined;
    // A first leg played while the second is still to come shows as a partial score, under the same spoiler rule:
    // solo hides it until you have watched it (your own tie), online until everyone in the round has.
    const leg1Watched = state.mode === 'online' ? allActivePlayersWatched : !mine || state.watchedKnockoutMatches.includes(`${tie?.id}_l1`);
    const leg1Played = !decided && !!tie?.leg1 && tie.isSingleLeg !== true && status !== 'future';
    const partial = leg1Played && (reviewMode || leg1Watched);
    const shown = decided && !hideScore ? { home: tie!.result!.homeGoals, away: tie!.result!.awayGoals } : partial ? { home: tie!.leg1!.homeGoals, away: tie!.leg1!.awayGoals } : null;
    return { hasTeams, decided, mine, hideScore: hideScore || !hasTeams, winner, leg1Played, partial, shown };
  };

  const badgeFor = (tie: Tie | null, status: Status) => {
    const v = viewOf(tie, status);
    if (!v.hasTeams) return null;
    if (v.decided && !v.hideScore) return { text: 'Decidido', tone: 'done' as const };
    if (v.decided) return { text: 'Oculto', tone: 'live' as const, lock: true, hint: 'O placar aparece depois que todos assistirem.' };
    if (status === 'future') return null;
    if (v.partial) return { text: 'Ida jogada', tone: 'live' as const };
    if (v.leg1Played) return { text: 'Oculto', tone: 'live' as const, lock: true, hint: 'O placar da ida aparece depois que todos assistirem.' };
    return { text: 'A jogar', tone: 'live' as const };
  };

  const TeamRow = ({ teamId, score, winner, loser, hideScore }: { teamId: string; score: number | null; winner: boolean; loser: boolean; hideScore: boolean }) => {
    const name = getTeamName(teamId);
    const me = isMe(teamId);
    return (
      <div className={cn('flex min-h-10 items-center gap-2 px-2.5 py-1.5', loser && 'opacity-55')}>
        {name ? <Crest crestId={crestOf(teamId)} name={name} size={20} /> : <span className="h-5 w-5 shrink-0 rounded-full border border-dashed border-[var(--ui-line-strong)]" aria-hidden="true" />}
        <span className="min-w-0 flex-1 whitespace-normal text-[13px] font-bold leading-tight [overflow-wrap:anywhere]"
          style={{ ...GAME, color: me ? GOLD : winner ? '#F2F2F8' : name ? 'var(--ui-text)' : 'var(--ui-text-faint)' }}>
          {name || 'A definir'}
          {isHuman(teamId) && !me ? <Users size={11} aria-label="Jogador" className="ml-1 inline text-[var(--ui-info)]" /> : null}
        </span>
        {winner && !hideScore ? <Check size={13} aria-hidden="true" className="shrink-0 text-[var(--ui-success)]" /> : null}
        <span className="w-5 shrink-0 text-right text-sm font-black tabular-nums" style={{ fontFamily: 'var(--font-display), sans-serif', color: winner ? 'var(--ui-success)' : 'var(--ui-text-muted)' }}>
          {hideScore ? '·' : score == null ? '' : score}
        </span>
      </div>
    );
  };

  const legsLine = (tie: Tie) => {
    const { leg1, leg2, result } = tie;
    if (!result) return '';
    const pens = result.penaltyWinner ? ` · pên. ${result.homePenalties ?? 0}–${result.awayPenalties ?? 0}` : '';
    if (tie.isSingleLeg || !leg1 || !leg2) return pens ? pens.slice(3) : '';
    // The return leg is hosted by the away side of the tie, so its goals are shown in the tie's order.
    return `Ida ${leg1.homeGoals}–${leg1.awayGoals} · Volta ${leg2.awayGoals}–${leg2.homeGoals}${pens}`;
  };

  const TieCard = ({ tie, status, onOpen }: { tie: Tie | null; status: Status; onOpen?: () => void }) => {
    const v = viewOf(tie, status);
    const badge = badgeFor(tie, status);
    const bothHuman = !!tie && isHuman(tie.homeTeamId) && isHuman(tie.awayTeamId);
    const lost = v.winner && v.mine && !isMe(v.winner);
    const border = v.mine ? 'rgba(215,180,90,0.55)' : bothHuman ? 'rgba(99,102,241,0.5)' : status === 'active' ? 'rgba(108,145,216,0.45)' : 'var(--ui-line-subtle)';
    const body = (
      <>
        <TeamRow teamId={tie?.homeTeamId || ''} score={v.shown?.home ?? null}
          winner={!!v.winner && v.winner === tie?.homeTeamId} loser={!!v.winner && v.winner !== tie?.homeTeamId} hideScore={!v.shown} />
        <div className="mx-2.5 h-px" style={{ background: 'var(--ui-line-subtle)' }} />
        <TeamRow teamId={tie?.awayTeamId || ''} score={v.shown?.away ?? null}
          winner={!!v.winner && v.winner === tie?.awayTeamId} loser={!!v.winner && v.winner !== tie?.awayTeamId} hideScore={!v.shown} />
        {badge || (tie && v.decided && !v.hideScore && legsLine(tie)) ? (
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t px-2.5 py-1 text-[11px] font-bold" style={{ ...GAME, borderColor: 'var(--ui-line-subtle)', color: 'var(--ui-text-muted)' }}>
            {tie && v.decided && !v.hideScore ? <span className="min-w-0 tabular-nums">{legsLine(tie)}</span> : <span />}
            {badge ? <span className="inline-flex shrink-0 items-center gap-1" title={"hint" in badge ? badge.hint : undefined} style={{ color: badge.tone === 'live' ? 'var(--ui-info)' : lost ? 'var(--ui-danger)' : 'var(--ui-success)' }}>{'lock' in badge ? <Lock size={11} aria-hidden="true" /> : null}{badge.text}</span> : null}
          </div>
        ) : null}
      </>
    );
    const style = {
      width: COLUMN_WIDTH,
      background: status === 'active' ? 'var(--ui-surface-2)' : 'var(--ui-surface-inset)',
      borderColor: border,
      opacity: status === 'future' ? 0.55 : 1,
      boxShadow: v.mine ? '0 0 14px rgba(201,168,76,0.18)' : undefined,
    };
    if (!onOpen || !v.hasTeams) return <div className="ui-panel ui-panel--inset overflow-hidden" style={style} data-mine={v.mine}>{body}</div>;
    return (
      <button type="button" onClick={onOpen} aria-label={`${getTeamName(tie!.homeTeamId)} contra ${getTeamName(tie!.awayTeamId)}. Ver o confronto`}
        className="ui-panel ui-panel--inset block overflow-hidden text-left transition-colors active:brightness-125 focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]" style={style} data-mine={v.mine}>
        {body}
      </button>
    );
  };

  /** Colour and line style of the connector leaving a tie: gold for your own path, solid once the winner is known. */
  const feederLine = (tie: Tie | undefined, status: Status) => {
    const v = viewOf(tie ?? null, status);
    const known = !!v.winner;
    const mineAlive = v.mine && (!known || isMe(v.winner!));
    return { color: mineAlive ? GOLD : known ? 'var(--ui-text-muted)' : LINE, style: known ? 'solid' : 'dashed', mine: mineAlive };
  };

  const champion = (() => {
    const final = kb.final as Tie | null;
    if (!final) return null;
    const v = viewOf(final, statusOf('final', roundOrder.indexOf('final')));
    return v.winner ? { id: v.winner, name: getTeamName(v.winner), mine: isMe(v.winner) } : null;
  })();

  const nextOpponent = (key: string, index: number, status: Status): string | null => {
    const ri = roundOrder.indexOf(key);
    if (key === 'playoffs' || ri < 0 || ri >= roundOrder.length - 1) return null;
    const sibling = tiesFor(key)[index ^ 1];
    if (!sibling) return null;
    const v = viewOf(sibling, status);
    if (v.winner) return getTeamName(v.winner);
    const a = getTeamName(sibling.homeTeamId);
    const b = getTeamName(sibling.awayTeamId);
    return a && b ? `o vencedor de ${a} × ${b}` : null;
  };

  /** A game of the tie as one line: "Benfica [crest] 0 × 1 [crest] Você FC" (the first team is the host). Win and loss colour the goals. */
  const ScoreLine = ({ label, homeId, awayId, h, a, big = false, highlight = false }: { label: string; homeId: string; awayId: string; h: number; a: number; big?: boolean; highlight?: boolean }) => {
    const homeName = getTeamName(homeId);
    const awayName = getTeamName(awayId);
    const tone = (mine: number, theirs: number) => (mine > theirs ? 'var(--ui-success)' : mine < theirs ? 'var(--ui-danger)' : 'var(--ui-text)');
    return (
      <div className="rounded-xl border px-3 py-2.5" style={{ ...GAME, borderColor: highlight ? 'var(--ui-brand-line)' : 'var(--ui-line-subtle)', background: highlight ? 'var(--ui-brand-soft)' : 'var(--ui-surface-inset)' }}>
        <div className="flex items-baseline justify-between gap-2 text-[12px] font-bold">
          <span className={highlight ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text-muted)]'}>{label}</span>
        </div>
        <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className="flex min-w-0 items-center justify-end gap-1.5 text-right text-[13px] font-bold leading-tight [overflow-wrap:anywhere]" style={{ color: isMe(homeId) ? GOLD : 'var(--ui-text)' }}>
            {homeName}{homeName ? <Crest crestId={crestOf(homeId)} name={homeName} size={20} /> : null}
          </span>
          <span className={cn('flex items-center gap-1.5 tabular-nums', big ? 'text-3xl' : 'text-2xl')} style={{ fontFamily: 'var(--font-display), sans-serif' }}>
            <span style={{ color: tone(h, a) }}>{h}</span><span className="text-[var(--ui-text-faint)]">×</span><span style={{ color: tone(a, h) }}>{a}</span>
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-bold leading-tight [overflow-wrap:anywhere]" style={{ color: isMe(awayId) ? GOLD : 'var(--ui-text)' }}>
            {awayName ? <Crest crestId={crestOf(awayId)} name={awayName} size={20} /> : null}{awayName}
          </span>
        </div>
      </div>
    );
  };

  /** A game with no score to show: still to play, or hidden until everyone has watched it. */
  const PendingLine = ({ label, text, lock = false }: { label: string; text: string; lock?: boolean }) => (
    <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--ui-line-strong)] px-3 py-3 text-[13px] font-bold" style={GAME}>
      <span className="text-[var(--ui-text-muted)]">{label}</span>
      <span className="inline-flex items-center gap-1.5 text-[var(--ui-text-soft)]">{lock ? <Lock size={13} aria-hidden="true" /> : null}{text}</span>
    </div>
  );

  const sheet = (() => {
    if (!openTie) return null;
    const { tie, key, index } = openTie;
    const status = statusOf(key, roundOrder.indexOf(key));
    const v = viewOf(tie, status);
    const home = getTeamName(tie.homeTeamId);
    const away = getTeamName(tie.awayTeamId);
    const isFinal = key === 'final';
    const revealed = v.decided && !v.hideScore;
    const twoLeg = !(tie.isSingleLeg || !tie.leg1 || !tie.leg2);
    const next = nextOpponent(key, index, status);
    const badge = badgeFor(tie, status);
    const result = tie.result;
    const winnerName = v.winner ? getTeamName(v.winner) : '';
    return (
      <GameModal
        open
        onOpenChange={open => { if (!open) setOpenTie(null); }}
        size="default"
        closeLabel="Fechar confronto"
        title={<span style={{ fontFamily: 'var(--font-display), sans-serif' }}>{knockoutRoundLabel(key, firstRoundSize)}</span>}
        subtitle={badge ? badge.text : undefined}
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-center" style={GAME}>
          {([[tie.homeTeamId, home], [tie.awayTeamId, away]] as const).map(([id, name], i) => {
            const lost = !!v.winner && v.winner !== id;
            return (
              <div key={i} className={cn('flex min-w-0 flex-col items-center gap-2', i === 1 && 'order-3', lost && 'opacity-55')}>
                {name ? <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full" style={{ boxShadow: v.winner === id ? 'inset 0 0 0 2px var(--ui-success)' : 'none', background: v.winner === id ? 'var(--ui-success-soft)' : 'transparent' }}><Crest crestId={crestOf(id)} name={name} size={56} /></span> : <span className="h-14 w-14 rounded-full border border-dashed border-[var(--ui-line-strong)]" aria-hidden="true" />}
                <span className="max-w-full text-[15px] font-black leading-tight [overflow-wrap:anywhere]" style={{ color: isMe(id) ? GOLD : 'var(--ui-text)' }}>{name || 'A definir'}</span>
              </div>
            );
          })}
          <span className="order-2 self-center font-display text-3xl text-[var(--ui-text-faint)]">×</span>
        </div>

        <div className="mt-4 space-y-2">
          {revealed && result ? (
            <>
              {twoLeg ? (
                <>
                  <ScoreLine label="Ida" homeId={tie.homeTeamId} awayId={tie.awayTeamId} h={tie.leg1!.homeGoals} a={tie.leg1!.awayGoals} />
                  {/* The return leg is hosted by the away side of the tie. */}
                  <ScoreLine label="Volta" homeId={tie.awayTeamId} awayId={tie.homeTeamId} h={tie.leg2!.homeGoals} a={tie.leg2!.awayGoals} />
                  <ScoreLine label="Agregado" homeId={tie.homeTeamId} awayId={tie.awayTeamId} h={result.homeGoals} a={result.awayGoals} big highlight />
                </>
              ) : (
                <ScoreLine label="Jogo único" homeId={tie.homeTeamId} awayId={tie.awayTeamId} h={result.homeGoals} a={result.awayGoals} big highlight />
              )}
              {result.penaltyWinner ? <ScoreLine label="Pênaltis" homeId={tie.homeTeamId} awayId={tie.awayTeamId} h={result.homePenalties ?? 0} a={result.awayPenalties ?? 0} /> : null}
            </>
          ) : tie.isSingleLeg !== true ? (
            <>
              {v.partial && tie.leg1
                ? <ScoreLine label="Ida" homeId={tie.homeTeamId} awayId={tie.awayTeamId} h={tie.leg1.homeGoals} a={tie.leg1.awayGoals} />
                : <PendingLine label="Ida" text={v.leg1Played ? 'Oculto' : 'A jogar'} lock={v.leg1Played} />}
              <PendingLine label="Volta" text="A jogar" />
              {v.partial && tie.leg1 ? <ScoreLine label="Parcial" homeId={tie.homeTeamId} awayId={tie.awayTeamId} h={tie.leg1.homeGoals} a={tie.leg1.awayGoals} big highlight /> : null}
            </>
          ) : (
            <PendingLine label="Jogo único" text={tie.result ? 'Oculto' : 'A jogar'} lock={!!tie.result} />
          )}
        </div>

        {winnerName ? (
          <p className="mt-3 rounded-lg bg-[var(--ui-success-soft)] px-3 py-2 text-center text-sm font-black text-[var(--ui-success)]" style={GAME}>
            {winnerName} {isFinal ? 'é campeão' : 'avança'}{result?.penaltyWinner ? ' nos pênaltis' : ''}
          </p>
        ) : null}
        {winnerName && next ? <p className="mt-2 text-center text-[13px] text-[var(--ui-text-soft)]" style={GAME}>Na próxima fase, enfrenta {next}.</p> : null}
        {!winnerName && next ? <p className="mt-2 text-center text-[13px] text-[var(--ui-text-soft)]" style={GAME}>Quem vencer enfrenta {next}.</p> : null}
      </GameModal>
    );
  })();

  const phoneHeader = !reviewMode;
  return (
    <div className={`competition-live-reading competition-readable-bracket${reviewMode ? ' competition-report-bracket' : ''}`}>
      <div className="mb-3 text-sm leading-relaxed text-[var(--ui-text-muted)] max-lg:hidden">
        {reviewMode
          ? <>Veja os confrontos e quem avançou em cada fase. Seu time aparece em <span style={{ color: GOLD }}>dourado</span>.</>
          : <>Caminho até o título — seu time em <span style={{ color: GOLD }}>dourado</span>. O placar da fase em andamento aparece depois que todos assistirem às partidas. Toque num confronto para ver os detalhes.</>}
      </div>

      {/* Phase header: under the hub's top bar while the page scrolls; follows the tree sideways; a tap jumps to the phase. */}
      <div className={cn('relative pb-2', phoneHeader && 'max-lg:sticky max-lg:z-30')} style={phoneHeader ? { top: stickyTop ?? 'calc(3.5rem + env(safe-area-inset-top))' } : undefined} aria-label="Fases">
        {/* Opaque band, edge to edge: nothing of the tree shows through or beside the phase chips. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] lg:hidden" />
        <div className="overflow-hidden">
        <div ref={headerRowRef} className="flex w-max px-1 will-change-transform lg:mx-auto" style={{ gap: COLUMN_GAP }}>
          {roundOrder.map((key, ri) => {
            const status = statusOf(key, ri);
            return (
              <button
                key={key}
                type="button"
                onClick={() => scrollToRound(key, true)}
                aria-current={status === 'active' ? 'step' : undefined}
                className="flex min-h-11 shrink-0 flex-col items-center justify-center rounded-lg border px-2 leading-tight"
                style={{
                  width: COLUMN_WIDTH,
                  ...GAME,
                  background: status === 'active' ? GOLD : 'var(--ui-surface-1)',
                  color: status === 'active' ? '#080810' : status === 'done' ? 'var(--ui-text)' : 'var(--ui-text-faint)',
                  borderColor: status === 'active' ? GOLD : 'var(--ui-surface-3)',
                }}
              >
                <span className="text-[12px] font-black uppercase tracking-wide">{knockoutRoundLabel(key, firstRoundSize)}</span>
                <span className="text-[11px] font-bold opacity-75">{status === 'done' ? 'Concluída' : status === 'active' ? 'Em andamento' : 'A seguir'}</span>
              </button>
            );
          })}
        </div>
        </div>
      </div>

      <div className="relative pt-2">
        <div ref={scrollRef} onScroll={syncScroll} className="relative overflow-x-auto scroll-px-1 pb-3 scrollbar-none max-lg:snap-x max-lg:snap-mandatory">
          <div className="flex w-max px-1 lg:mx-auto" style={{ gap: COLUMN_GAP }}>
            {roundOrder.map((key, ri) => {
              const status = statusOf(key, ri);
              const real = tiesFor(key);
              // Future rounds have no ties yet: greyed placeholders keep the shape of the tree.
              const cards: (Tie | null)[] = real.length > 0 ? real : Array.from({ length: slotsFor(key) }, () => null);
              const isLast = ri === roundOrder.length - 1;
              // Two ties feed one in the next round, so they are drawn as a pair joined by a bracket.
              const paired = !isLast && key !== 'playoffs' && cards.length >= 2 && cards.length % 2 === 0;
              const slot = (tie: Tie | null, i: number) => (
                <div key={tie?.id || `${key}_${i}`} className={cn('flex flex-1 items-center py-1', isLast && 'flex-col justify-center gap-4')}>
                  <TieCard tie={tie} status={status} onOpen={tie ? () => setOpenTie({ tie, key, index: i }) : undefined} />
                  {isLast && key === 'final' ? (
                    <div className="flex flex-col items-center gap-1.5 text-center" style={{ ...GAME, width: COLUMN_WIDTH }}>
                      {champion ? <Crest crestId={crestOf(champion.id)} name={champion.name} size={44} /> : <Trophy size={36} aria-hidden="true" className="text-[var(--ui-text-faint)]" />}
                      <Trophy size={champion ? 18 : 0} aria-hidden="true" className={champion ? 'text-[var(--ui-brand)]' : 'hidden'} />
                      <span className="text-[13px] font-black leading-tight [overflow-wrap:anywhere]" style={{ color: champion ? (champion.mine ? GOLD : 'var(--ui-text)') : 'var(--ui-text-faint)' }}>
                        {champion ? `${champion.name} é campeão` : 'Campeão a definir'}
                      </span>
                    </div>
                  ) : null}
                </div>
              );
              return (
                <div key={key} data-round={key} className="flex snap-start flex-col" style={{ width: COLUMN_WIDTH, minHeight: ri === 0 ? undefined : '100%' }}>
                  {paired
                    ? Array.from({ length: cards.length / 2 }, (_, g) => {
                      const a = cards[g * 2];
                      const b = cards[g * 2 + 1];
                      const la = feederLine(a ?? undefined, status);
                      const lb = feederLine(b ?? undefined, status);
                      const out = la.mine ? la : lb.mine ? lb : { color: la.style === 'solid' && lb.style === 'solid' ? 'var(--ui-text-muted)' : LINE, style: la.style === 'solid' && lb.style === 'solid' ? 'solid' : 'dashed' };
                      return (
                        <div key={g} className="relative flex flex-1 flex-col">
                          {slot(a, g * 2)}
                          {slot(b, g * 2 + 1)}
                          {/* Bracket: a line from each card to the middle, and one on to the next column. */}
                          <span aria-hidden="true" className="pointer-events-none absolute top-1/4 h-1/4 border-t-2 border-r-2" style={{ right: -COLUMN_GAP / 2, width: COLUMN_GAP / 2, borderColor: la.color, borderStyle: la.style }} />
                          <span aria-hidden="true" className="pointer-events-none absolute bottom-1/4 h-1/4 border-b-2 border-r-2" style={{ right: -COLUMN_GAP / 2, width: COLUMN_GAP / 2, borderColor: lb.color, borderStyle: lb.style }} />
                          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 border-t-2" style={{ right: -COLUMN_GAP, width: COLUMN_GAP / 2, borderColor: out.color, borderStyle: out.style }} />
                        </div>
                      );
                    })
                    : cards.map((tie, i) => slot(tie, i))}
                </div>
              );
            })}
          </div>
        </div>
        {edge.more ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-[var(--ui-bg)] to-transparent pr-1 lg:hidden">
            <ChevronRight size={18} className="text-[var(--ui-text-muted)]" />
          </div>
        ) : null}
      </div>
      {sheet}
    </div>
  );
}
