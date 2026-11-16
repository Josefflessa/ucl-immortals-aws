// The two warnings that block a round: unavailable players in the XI, and a bench over the limit.
// Shared by the league round (FixturesTab) and the knockout ties, so both phases say it the same way.
import { useId, useState } from 'react';
import { Ban, Check, ChevronDown, TriangleAlert } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import type { Team } from '@shared/game/gameEngine';
import { getEmergencyReplacementTarget } from '@shared/game/discipline';
import { MAX_RESERVE_PLAYERS } from '@shared/game/gameEngine';
import { CardIcon, InjuryIcon } from './StatusIcon';
import { INLINE_ICON } from './inlineIcon';
import { Badge } from '../../design-system';
import './lineupBanners.css';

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
    : `Você não pode jogar com um indisponível entre os titulares. Substitua em ${where} antes de jogar.`;
}

/** Suspended and injured players of your club. When any of them is in the XI the round is blocked until it is fixed. */
export function AbsencesBanner({ teamId, players, discipline, unavailableInXI, blockingText, okText, defaultOpen = false }: {
  teamId: string;
  players: Player[];
  discipline: Record<string, Availability | undefined>;
  /** The unavailable players that are in the XI (they block the round). */
  unavailableInXI: { id: string }[];
  /** Footer when something blocks. */
  blockingText: string;
  okText?: string;
  /** Opens already expanded (the invalid-lineup notice on a PC). The default is closed. */
  defaultOpen?: boolean;
}) {
  const outs = players.filter(p => {
    const a = discipline[`${teamId}:${p.id}`];
    return a && (a.banned > 0 || a.injured > 0);
  });
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  if (outs.length === 0) return null;
  const inXI = new Set(unavailableInXI.map(u => u.id));
  const blocking = outs.some(p => inXI.has(p.id));
  const lined = outs.filter(p => inXI.has(p.id)).length;
  return (
    <section className="lineup-absences" data-blocking={blocking || undefined} data-open={open || undefined} aria-label="Desfalques">
      {/* Closed it is one line: how many are out and, when it blocks, how many are in the lineup. A tap opens the list. */}
      <button type="button" className="lineup-absences__head" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(value => !value)}>
        <TriangleAlert size={16} aria-hidden="true" />
        <h3>Desfalques</h3>
        <Badge tone={blocking ? 'danger' : 'default'}>{outs.length}</Badge>
        <span className="lineup-absences__summary">{blocking ? (lined === 1 ? '1 escalado' : `${lined} escalados`) : 'Todos no banco'}</span>
        <ChevronDown size={18} aria-hidden="true" className="lineup-absences__chevron" />
      </button>
      <div id={listId} hidden={!open}>
      <ul className="lineup-absences__list">
        {outs.map(p => {
          const a = discipline[`${teamId}:${p.id}`]!;
          const suspended = a.banned > 0;
          const games = suspended ? a.banned : a.injured;
          return (
            <li key={p.id} className="lineup-absences__row" data-in-xi={inXI.has(p.id) || undefined}>
              <span className="lineup-absences__icon" aria-hidden="true">{suspended ? <CardIcon color="red" /> : <InjuryIcon />}</span>
              <div className="min-w-0">
                <div className="lineup-absences__name">{p.shortName}</div>
                <div className="lineup-absences__meta">
                  <Badge tone={suspended ? 'danger' : 'info'}>{suspended ? 'Suspenso' : 'Lesionado'}</Badge>
                  {inXI.has(p.id) ? <span className="lineup-absences__xi">Escalado</span> : null}
                  <span className="lineup-absences__sub">fora por <b>{games} {games === 1 ? 'jogo' : 'jogos'}</b></span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="lineup-absences__foot" data-blocking={blocking || undefined}>
        {blocking ? <Ban size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
        <span>{blocking ? blockingText : okText ?? 'Todos no banco, tudo certo. Só não escale indisponíveis entre os titulares.'}</span>
      </p>
      </div>
    </section>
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
