/**
 * Dev-only: the real match screen on two generated teams, with a result simulated by
 * the engine, outside any campaign (nothing is saved; "Concluir" only logs). Open with
 * #partida, or #partida-penaltis for a knockout that goes to a shootout. With ?espectador=<minuto> it opens as
 * a spectator who joined that minute of the broadcast (#partida?espectador=63), to check the catch-up.
 * With ?intervalo=1 it is a Modo Personalizado match with the halftime pause on: it stops at 45' and opens the Intervalo (the second half is really simulated).
 * With ?reacoes=1 it is an online match against a human (the rival "Adversário" is connected), to check the Reações:
 * the tray in the footer, your own balloon, and a strip of buttons that plays the rival's reactions.
 */
import { useMemo, useState } from 'react';
import { generateBotTeam } from '@shared/game/gameEngine';
import { simulateFirstHalf, simulateMatch, simulateSecondHalf, type HalftimeSnapshot } from '@shared/game/engine/matchSim';
import type { MatchResult, Team } from '@shared/game/engine/teamModel';
import { seededRandom, withRandomSource } from '@shared/game/random';
import { AccountProvider } from '../../contexts/AccountContext';
import { AlbumProvider } from '../../contexts/AlbumContext';
import { GameContext, type GameContextType } from '../../contexts/game/provider';
import MatchSimPage from '../MatchSimPage';
import { allowsAssist } from '@shared/game/playVariants';
import { forcedLance } from './forcedPlay';
import { REACTIONS } from '@shared/reactions';
import { publishMatchReaction } from '../../lib/matchReactions';

function pickMatch(penalties: boolean): { home: Team; away: Team; result: MatchResult } {
  for (let seed = 1; seed < 500; seed++) {
    const match = withRandomSource(seededRandom(seed), () => {
      const home = generateBotTeam('Meu Time', 0.9);
      const away = generateBotTeam('Adversário', 0.9);
      return { home, away, result: simulateMatch(home, away, penalties, false) };
    });
    if (!penalties || (match.result.penaltyKicks?.length ?? 0) > 0) return match;
  }
  throw new Error('no match found');
}

export default function MatchHarnessPage({ penalties }: { penalties: boolean }) {
  const intervalo = new URLSearchParams(location.hash.split('?')[1] ?? '').get('intervalo') === '1';
  const [secondHalf, setSecondHalf] = useState<{ teams: [Team, Team]; result: MatchResult } | null>(null);
  const snapshot = useMemo<HalftimeSnapshot | null>(() => (intervalo ? withRandomSource(seededRandom(3), () => simulateFirstHalf(generateBotTeam('Meu Time', 0.9), generateBotTeam('Adversário', 0.9), false, false, true, false)) : null), [intervalo]);
  const value = useMemo(() => {
    const { home, away, result } = snapshot ? { home: snapshot.home, away: snapshot.away, result: snapshot.firstHalf } : pickMatch(penalties);
    // A forced lance (#partida?lance=kind/variant/finish): the match's first shot with that
    // outcome is played as that kind of play (and without an assist when it allows none).
    const lance = forcedLance();
    if (lance) {
      const shot = result.events.find(e => e.type === lance.outcome && e.play);
      if (shot?.play) {
        shot.play = { ...shot.play, kind: lance.kind };
        if (!allowsAssist(lance.kind, lance.variant)) shot.assisterId = undefined;
        console.info('[harness] lance forçado no minuto', shot.minute, lance);
      }
    }
    const joinedAt = Number(new URLSearchParams(location.hash.split('?')[1] ?? '').get('espectador'));
    const spectator = Number.isFinite(joinedAt) && joinedAt > 0;
    const reactions = new URLSearchParams(location.hash.split('?')[1] ?? '').get('reacoes') === '1';
    const state = {
      currentMatchTeams: secondHalf?.teams ?? [home, away],
      currentMatchResult: secondHalf?.result ?? result,
      halftimeSnapshot: secondHalf ? null : snapshot,
      mode: spectator || reactions ? 'online' : 'solo',
      onlinePlayers: reactions ? [home, away].map(team => ({ id: team.id, name: team.name, team, connected: true, socketId: `socket-${team.id}` })) : [],
      playerTeam: home,
      activeKnockoutMatch: spectator ? { matchId: 'tie', round: 'quarter', leg: 1 } : penalties ? { round: 'quarter', leg: 1 } : null,
      spectating: spectator,
      spectateProgress: spectator ? { minute: joinedAt, phase: 'live' } : null,
      spectateEpoch: 0,
    };
    const log = (name: string) => (...args: unknown[]) => console.info('[harness]', name, ...args);
    return new Proxy({ state, dispatch: (action: { type: string; home?: Team; away?: Team; subs?: never }) => {
      log('dispatch')(action);
      if (action.type === 'RESUME_SECOND_HALF' && snapshot) setSecondHalf({ teams: [action.home!, action.away!], result: simulateSecondHalf(snapshot, action.home!, action.away!, action.subs) });
    }, notifyMatchWatchedOnline: log('notify') }, {
      get: (target, key: string) => (key in target ? target[key as keyof typeof target] : log(key)),
    }) as unknown as GameContextType;
  }, [penalties, snapshot, secondHalf]);
  const reactions = new URLSearchParams(location.hash.split('?')[1] ?? '').get('reacoes') === '1';
  const rivalId = (value.state as { currentMatchTeams: [Team, Team] }).currentMatchTeams[1].id;
  return (
    <AccountProvider>
      <AlbumProvider>
        <GameContext.Provider value={value}>
          <MatchSimPage />
          {reactions && (
            <div className="fixed bottom-24 right-2 z-50 flex max-w-[11rem] flex-wrap gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] p-1.5">
              {REACTIONS.map(r => <button key={r.id} type="button" onClick={() => publishMatchReaction(rivalId, r.id)} className="rounded-md border border-[var(--ui-line-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ui-text-muted)]">{r.label}</button>)}
            </div>
          )}
        </GameContext.Provider>
      </AlbumProvider>
    </AccountProvider>
  );
}
