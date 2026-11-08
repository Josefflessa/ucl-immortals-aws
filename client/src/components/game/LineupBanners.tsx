// The two warnings that block a round: unavailable players in the XI, and a bench over the limit.
// Shared by the league round (FixturesTab) and the knockout ties, so both phases say it the same way.
import { Ban, Check, TriangleAlert } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import type { Team } from '@shared/game/gameEngine';
import { getEmergencyReplacementTarget } from '@shared/game/discipline';
import { MAX_RESERVE_PLAYERS } from '@shared/game/gameEngine';
import { CardIcon, InjuryIcon } from './StatusIcon';
import { INLINE_ICON } from './inlineIcon';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

type Availability = { banned: number; injured: number };

/**
 * What to do when an unavailable starter has no cover on the bench: with a free emergency card on offer the game
 * hands it over when you continue, otherwise you swap the lineup yourself. Same text in the league and the knockout.
 */
export function lineupBlockText(team: Team, discipline: Parameters<typeof getEmergencyReplacementTarget>[1], where: string): string {
  const target = getEmergencyReplacementTarget(team, discipline);
  return target && target.options.length > 0
    ? 'Sem reserva para a posição: ao continuar, você escolhe uma carta prata ou bronze grátis para a vaga.'
    : `Você não pode jogar com um indisponível no XI. Substitua em ${where} antes de jogar.`;
}

/** Suspended and injured players of your club. When any of them is in the XI the round is blocked until it is fixed. */
export function AbsencesBanner({ teamId, players, discipline, unavailableInXI, blockingText, okText }: {
  teamId: string;
  players: Player[];
  discipline: Record<string, Availability | undefined>;
  /** The unavailable players that are in the XI (they block the round). */
  unavailableInXI: { id: string }[];
  /** Footer when something blocks. */
  blockingText: string;
  okText?: string;
}) {
  const outs = players.filter(p => {
    const a = discipline[`${teamId}:${p.id}`];
    return a && (a.banned > 0 || a.injured > 0);
  });
  if (outs.length === 0) return null;
  const inXI = new Set(unavailableInXI.map(u => u.id));
  const blocking = outs.some(p => inXI.has(p.id));
  return (
    <div className="rounded-xl px-4 py-3 mb-1" style={{ background: blocking ? '#241010' : '#1a0e0e', border: `1px solid ${blocking ? '#EF444488' : '#7f1d1d66'}` }}>
      <div className="text-caption font-black tracking-wide-caps mb-2" style={{ color: '#FCA5A5', ...GAME }}><TriangleAlert {...INLINE_ICON} />DESFALQUES</div>
      <div className="flex flex-col gap-1.5">
        {outs.map(p => {
          const a = discipline[`${teamId}:${p.id}`]!;
          const isIn = inXI.has(p.id);
          const suspended = a.banned > 0;
          const games = suspended ? a.banned : a.injured;
          const gamesTxt = `${games} ${games === 1 ? 'jogo' : 'jogos'}`;
          return (
            <div key={p.id} className="flex items-center gap-2 flex-wrap">
              <span className="text-sm leading-none">{suspended ? <CardIcon color="red" /> : <InjuryIcon />}</span>
              <span className="text-[12px] font-bold" style={{ color: isIn ? '#FCA5A5' : '#C8B0B0', ...GAME }}>{p.shortName}</span>
              <span className="text-caption font-black px-1.5 py-0.5 rounded tracking-caps" style={{ background: suspended ? '#EF444422' : '#3B82F622', color: suspended ? '#F87171' : '#93C5FD', ...GAME }}>
                {suspended ? 'SUSPENSO' : 'LESIONADO'}
              </span>
              <span className="text-[13px] font-semibold" style={{ color: '#9A8080', ...GAME }}>fora por <b style={{ color: '#C8B0B0' }}>{gamesTxt}</b></span>
              {isIn && (
                <span className="text-caption font-black px-1.5 py-0.5 rounded tracking-caps" style={{ background: 'var(--ui-danger)', color: '#fff', ...GAME }}>
                  <TriangleAlert {...INLINE_ICON} />ESCALADO — TROQUE
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="text-[12px] mt-2 pt-2 font-bold" style={{ color: blocking ? '#FCA5A5' : '#8A6A6A', borderTop: '1px solid #ffffff0d', ...GAME }}>
        {blocking ? <><Ban {...INLINE_ICON} />{blockingText}</> : <><Check {...INLINE_ICON} />{okText ?? 'Todos no banco — tudo certo. Só não escale indisponíveis no XI.'}</>}
      </div>
    </div>
  );
}

export function ReserveLimitBanner({ reserveCount, sellPlace }: { reserveCount: number; sellPlace: string }) {
  return (
    <div className="rounded-xl px-4 py-3 mb-1" style={{ background: '#241010', border: '1px solid #EF444488' }}>
      <div className="text-caption font-black tracking-wide-caps mb-1" style={{ color: '#FCA5A5', ...GAME }}><Ban {...INLINE_ICON} />BANCO ACIMA DO LIMITE</div>
      <div className="text-[12px] font-bold" style={{ color: '#E8C4C4', ...GAME }}>
        Seu banco tem {reserveCount}/{MAX_RESERVE_PLAYERS} reservas. Venda reservas na {sellPlace} para liberar a partida.
      </div>
    </div>
  );
}
