// "Acompanhar todas as partidas" (match.watchAllMatches): apresenta o resultado já pronto do motor nos cards da rodada.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, FastForward } from 'lucide-react';
import { getActiveKnockoutMatches, type MatchResult } from '@shared/game/gameEngine';
import { matchClockTickMs } from '@shared/game/ruleset';
import type { GameState } from '../../contexts/game/state';
import { Button } from '../../design-system';
import { DockStatus } from '../../components/game/RoundActionDock';
import MatchEventsSummary from '../../components/game/MatchEventsSummary';
import { ScoreBox } from '../../components/game/TieCard';
import { INLINE_ICON } from '../../components/game/inlineIcon';
import { cn } from '../../lib/utils';
import { LiveDot } from './RoundInProgress';

const KICK_MS = 900;

export interface LiveRound {
  minute: number;
  kicks: number;
  resultFor: (teamA: string, teamB: string) => MatchResult | undefined;
  skip: () => void;
}

function liveResults(state: GameState): MatchResult[] {
  const mine = state.currentMatchResult;
  const bracket = state.knockoutBracket;
  if (bracket && (state.activeKnockoutMatch || state.phase === 'knockout')) {
    return (getActiveKnockoutMatches(bracket) as { isSingleLeg?: boolean; result?: MatchResult; leg1?: MatchResult; leg2?: MatchResult }[])
      // O motor já avança `currentLeg` para 2 ao jogar a ida, então a perna que corre é a última com resultado.
      .map(tie => (tie.isSingleLeg === true ? tie.result : tie.leg2 ?? tie.leg1))
      .filter((result): result is MatchResult => !!result);
  }
  if (!mine) return [];
  const others = state.mode === 'online'
    ? state.leagueFixtures.filter(f => f.round === state.leagueRound && f.result).map(f => f.result!)
    : state.liveRoundResults ?? [];
  return [mine, ...others.filter(r => r.homeTeamId !== mine.homeTeamId || r.awayTeamId !== mine.awayTeamId)];
}

/** Relógio da rodada ao vivo derivado de `state.liveRound.at`; chama `onOver` uma vez quando acaba. */
export function useLiveRound(state: GameState, onOver: () => void): LiveRound | null {
  const at = state.liveRound?.at;
  const results = useMemo(() => (at ? liveResults(state) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [at, state.phase, state.currentMatchResult, state.knockoutBracket, state.leagueFixtures, state.liveRoundResults]);
  const tickMs = matchClockTickMs(state.ruleSet?.match.clockSeconds);
  const [now, setNow] = useState(() => Date.now());
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    if (!at) return;
    setSkipped(false);
    const timer = window.setInterval(() => setNow(Date.now()), Math.min(tickMs, 250));
    return () => window.clearInterval(timer);
  }, [at, tickMs]);

  const endMinute = Math.max(0, ...results.map(r => r.durationMinutes ?? 90));
  const endKicks = Math.max(0, ...results.map(r => r.penaltyKicks?.length ?? 0));
  const elapsed = at ? Math.max(0, now - at) : 0;
  const minute = skipped ? endMinute : Math.min(endMinute, Math.floor(elapsed / tickMs));
  const kicks = skipped ? endKicks : Math.min(endKicks, Math.floor(Math.max(0, elapsed - endMinute * tickMs) / KICK_MS));
  const over = !!at && results.length > 0 && minute >= endMinute && kicks >= endKicks;

  const closed = useRef<number | null>(null);
  useEffect(() => {
    if (!over || closed.current === at) return;
    closed.current = at ?? null;
    onOver();
  }, [over, at, onOver]);

  if (!at || results.length === 0) return null;
  return {
    minute, kicks,
    resultFor: (a, b) => results.find(r => (r.homeTeamId === a && r.awayTeamId === b) || (r.homeTeamId === b && r.awayTeamId === a)),
    skip: () => setSkipped(true),
  };
}

export function liveGoals(result: MatchResult, live: LiveRound) {
  const played = live.minute >= (result.durationMinutes ?? 90);
  const totalKicks = result.penaltyKicks?.length ?? 0;
  const goals = (teamId: string) => result.events.filter(e => e.type === 'goal' && e.teamId === teamId && e.minute <= live.minute).length;
  const penalties = (teamId: string) => (result.penaltyKicks ?? []).slice(0, live.kicks).filter(k => k.teamId === teamId && k.isGoal).length;
  return {
    home: played ? result.homeGoals : goals(result.homeTeamId),
    away: played ? result.awayGoals : goals(result.awayTeamId),
    penHome: penalties(result.homeTeamId),
    penAway: penalties(result.awayTeamId),
    shootout: played && totalKicks > 0,
    ended: played && live.kicks >= totalKicks,
  };
}

/** Placar e relógio de um jogo da rodada ao vivo (`hero` = RoundHero; `homeId`/`plus` = volta e agregado). */
export function LiveScore({ result, live, hero = false, homeId, plus }: { result: MatchResult; live: LiveRound; hero?: boolean; homeId?: string; plus?: { home: number; away: number } }) {
  const g = liveGoals(result, live);
  const flip = !!homeId && result.homeTeamId !== homeId;
  const home = (flip ? g.away : g.home) + (plus?.home ?? 0);
  const away = (flip ? g.home : g.away) + (plus?.away ?? 0);
  const clock = g.ended ? 'FIM' : g.shootout ? 'PÊNALTIS' : live.minute > 90 ? `${live.minute}' · PRORROGAÇÃO` : `${live.minute}'`;
  const tone = { fontFamily: 'var(--font-game), sans-serif', color: g.ended ? 'var(--ui-text-faint)' : 'var(--ui-danger)' };
  return (
    <>
      {hero
        ? <div className="font-display text-[40px] leading-none tabular-nums text-[var(--ui-text)] xl:text-[64px]">{home}<span className="px-1 text-[var(--ui-text-faint)]">–</span>{away}</div>
        : <ScoreBox home={home} away={away} />}
      <span className={cn('inline-flex items-center gap-1.5 font-bold tabular-nums', hero ? 'mt-2 text-lg xl:text-2xl' : 'mt-1 text-sm')} style={tone}>
        {!g.ended && <LiveDot label="Ao vivo" />}{clock}
      </span>
      {g.shootout && <span className={cn('font-bold tabular-nums', hero ? 'text-base xl:text-xl' : 'text-xs')} style={tone}>pên. {flip ? g.penAway : g.penHome}–{flip ? g.penHome : g.penAway}</span>}
    </>
  );
}

export function LiveEvents({ result, live }: { result: MatchResult; live: LiveRound }) {
  const [open, setOpen] = useState(false);
  const nameById = Object.fromEntries(Object.values(result.playerStats ?? {}).map(s => [s.playerId, s.playerName]));
  return (
    <div className="mt-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={event => { event.stopPropagation(); setOpen(value => !value); }}
        onKeyDown={event => event.stopPropagation()}
        className="mx-auto flex min-h-7 cursor-pointer items-center gap-0.5 text-caption font-bold tracking-caps text-[var(--ui-text-faint)] focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]"
      >
        {open ? 'FECHAR' : 'LANCES'}<ChevronDown size={14} aria-hidden="true" className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="mt-1 border-t pt-2" style={{ borderColor: '#16162a' }} onClick={event => event.stopPropagation()}>
          <MatchEventsSummary result={result} nameById={nameById} upToMinute={live.minute} empty="Nenhum lance ainda." />
        </div>
      )}
    </div>
  );
}

export function LiveDock({ canSkip, onSkip }: { canSkip: boolean; onSkip: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1"><DockStatus tone="wait">Rodada em andamento</DockStatus></div>
      {canSkip && <Button onClick={onSkip} className="min-h-11 shrink-0"><FastForward {...INLINE_ICON} />PULAR</Button>}
    </div>
  );
}
