// Gols de cada lado e, abaixo, cartões e lesões: o mesmo bloco do "Ver Detalhes" e do card ao vivo da rodada.
import type { MatchEvent, MatchResult } from '@shared/game/gameEngine';
import { CardIcon, InjuryIcon } from './StatusIcon';

const DISCIPLINE = new Set<MatchEvent['type']>(['yellow', 'red', 'injury']);
const icon = (type: MatchEvent['type']) => type === 'yellow' ? <CardIcon color="yellow" size="1.2em" /> : type === 'red' ? <CardIcon color="red" size="1.2em" /> : <InjuryIcon size="1.15em" />;

/** `nameById` vem do `playerStats`; `upToMinute` filtra lances ao vivo; `empty` aparece se nada saiu ainda. */
export default function MatchEventsSummary({ result, nameById, upToMinute, empty }: { result: MatchResult; nameById: Record<string, string>; upToMinute?: number; empty?: string }) {
  const events = upToMinute === undefined ? result.events : result.events.filter(e => e.minute <= upToMinute);
  const goals = events.filter(e => e.type === 'goal');
  const discipline = events.filter(e => DISCIPLINE.has(e.type));
  if (goals.length === 0 && discipline.length === 0) return empty ? <p className="text-center text-xs text-[var(--ui-text-faint)]">{empty}</p> : null;
  const scorer = (g: MatchEvent) => g.playerId ? (nameById[g.playerId] ?? '?') : g.opponentId && nameById[g.opponentId] ? `${nameById[g.opponentId]} (Contra)` : 'Gol Contra';
  const sides = (['home', 'away'] as const);
  const teamOf = (side: 'home' | 'away') => side === 'home' ? result.homeTeamId : result.awayTeamId;
  return (
    <>
      {goals.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4">
          {sides.map(side => (
            <div key={side} className={`flex flex-col gap-0.5 ${side === 'home' ? 'items-end' : 'items-start'}`}>
              {goals.filter(g => g.teamId === teamOf(side)).map((g, i) => (
                <div key={i} className="text-[12px]" style={{ color: '#E8D8A0', fontFamily: 'var(--font-game), sans-serif' }}>
                  {side === 'away' && <>⚽ <span style={{ color: '#8A8A9A' }}>{g.minute}'</span> {scorer(g)}</>}
                  {side === 'home' && <>{scorer(g)} <span style={{ color: '#8A8A9A' }}>{g.minute}'</span> ⚽</>}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {goals.length > 0 && discipline.length > 0 && <div className="my-2.5" style={{ borderTop: '1px solid #16162a' }} />}
      {discipline.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4">
          {sides.map(side => (
            <div key={side} className={`flex flex-col gap-0.5 ${side === 'home' ? 'items-end' : 'items-start'}`}>
              {discipline.filter(e => e.teamId === teamOf(side)).map((e, i) => (
                <div key={i} className="text-[13px]" style={{ color: '#B8B8C8', fontFamily: 'var(--font-game), sans-serif' }}>
                  {side === 'away' && <>{icon(e.type)} </>}<span style={{ color: '#8A8A9A' }}>{e.minute}'</span> {e.playerId ? (nameById[e.playerId] ?? '?') : '?'}{side === 'home' && <> {icon(e.type)}</>}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
