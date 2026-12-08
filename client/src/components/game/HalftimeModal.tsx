// Intervalo (Modo Personalizado, 45'): até 5 trocas, formação, tática e funções. Serve à campanha solo e à Sobrevivência.
// A edição é a mesma tela do "Meu time" (SquadEditor); aqui entram só as regras do intervalo.
import { useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronDown, CircleCheck, Eye, Pencil, Play, RotateCcw, Timer, X } from 'lucide-react';
import type { Player } from '@shared/game/gameData';
import { rebuildTeamChemistry, type HalftimeSnapshot, type HalftimeSubstitution, type Team } from '@shared/game/gameEngine';
import { projectLevel } from '@shared/game/clubProjects';
import { MAX_HALFTIME_SUBS } from '@shared/game/halftimeAdjust';
import type { RuleSet } from '@shared/game/ruleset';
import { Button, GameModal, ModalActions, StatusBanner } from '../../design-system';
import Crest from './Crest';
import PlayerPortrait from './PlayerPortrait';
import SquadEditor from './SquadEditor';
import { suggestedRoleId } from './RolesSelector';

export type HalftimeSubs = { home?: HalftimeSubstitution[]; away?: HalftimeSubstitution[] };
export type HalftimeResume = (nextHome: Team, nextAway: Team, subs: HalftimeSubs) => void;

/** Um lado do placar: escudo e nome (o seu time em dourado). */
function TeamSide({ team, mine }: { team: Team; mine: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Crest crestId={team.crestId} name={team.name} size={44} />
      <span className={`max-w-full truncate text-sm font-bold ${mine ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]'}`}>{team.name}</span>
    </div>
  );
}

/** Rosto redondo do jogador numa troca: anel vermelho para quem sai, verde para quem entra. */
export function Face({ player, out, size = 36 }: { player?: Player; out?: boolean; size?: number }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-full bg-[var(--ui-panel-inset)] ring-2 ${out ? 'ring-rose-400/70' : 'ring-emerald-400/80'}`} style={{ width: size, height: size }}>
      {player ? <PlayerPortrait playerId={player.id} photoUrl={player.photoUrl} alt={player.shortName} className="h-full w-full object-cover" style={{ objectPosition: 'center top', scale: '1.25' }} /> : null}
    </span>
  );
}

/** Fechado ("Ver o jogo"), o estado fica guardado e uma faixa no pé da tela leva de volta ao ajuste ou ao 2º tempo. */
export default function HalftimeModal({ open, onOpenChange, snapshot, playerTeamId, unavailableIds, online, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshot: HalftimeSnapshot;
  playerTeamId: string;
  unavailableIds: ReadonlySet<string>;
  ruleSet?: RuleSet | null;
  /** Sala online: o botão vira Pronto, que trava o ajuste até o rival confirmar (dá para desfazer). */
  online?: { ready: boolean; opponentReady: boolean; /** Contra bot não há quem esperar: o botão segue o texto do solo. */ vsBot: boolean; onUnready: () => void };
  onConfirm: HalftimeResume;
}) {
  const isHome = snapshot.home.id === playerTeamId;
  const myInitial = isHome ? snapshot.home : snapshot.away;
  const oppInitial = isHome ? snapshot.away : snapshot.home;
  const initialStyle = myInitial.playStyle ?? 'balanced';

  const [players, setPlayers] = useState(() => [...myInitial.players]);
  const [formationId, setFormationId] = useState(myInitial.formationId);
  const [playStyle, setPlayStyle] = useState(initialStyle);
  const [roles, setRoles] = useState({ captain: myInitial.captain, penaltyTaker: myInitial.penaltyTaker, freeKickTaker: myInitial.freeKickTaker });
  const [notice, setNotice] = useState<string | null>(null);
  const [subsOpen, setSubsOpen] = useState(false);

  // Cartões e lesões do 1º tempo, no formato de disponibilidade do Meu time (expulso e lesionado ficam fora das próximas partidas).
  const availability = useMemo(() => {
    const map: Record<string, { yellows: number; banned: number; injured: number }> = {};
    for (const ev of snapshot.firstHalf.events) {
      if (ev.teamId !== myInitial.id || !ev.playerId) continue;
      const cur = map[ev.playerId] ?? { yellows: 0, banned: 0, injured: 0 };
      if (ev.type === 'yellow') cur.yellows += 1;
      if (ev.type === 'red') cur.banned = 1;
      if (ev.type === 'injury') cur.injured = 1;
      map[ev.playerId] = cur;
    }
    return map;
  }, [snapshot.firstHalf.events, myInitial.id]);

  const startIds = useMemo(() => new Set(myInitial.players.slice(0, 11).map(p => p.id)), [myInitial.players]);
  // As trocas são a diferença entre o XI inicial e o atual: desfazer, voltar atrás e trocar de posição se resolvem sozinhos.
  const subs = useMemo(() => {
    const nowIds = new Set(players.slice(0, 11).map(p => p.id));
    const entered = players.slice(0, 11).filter(p => !startIds.has(p.id));
    const left = myInitial.players.slice(0, 11).filter(p => !nowIds.has(p.id));
    return entered.map((p, i) => ({ outId: left[i].id, inId: p.id }));
  }, [players, startIds, myInitial.players]);

  const playerOf = (id: string) => myInitial.players.find(p => p.id === id);
  const dirty = players.some((p, i) => p.id !== myInitial.players[i].id) || formationId !== myInitial.formationId || playStyle !== initialStyle
    || roles.captain !== myInitial.captain || roles.penaltyTaker !== myInitial.penaltyTaker || roles.freeKickTaker !== myInitial.freeKickTaker;

  const applySwap = (a: number, b: number) => {
    const next = [...players];
    [next[a], next[b]] = [next[b], next[a]];
    setPlayers(next);
    const xi = next.slice(0, 11);
    const inXi = (id?: string | null) => (id && xi.some(p => p.id === id) ? id : undefined);
    // Quem sai do campo perde a função (o capitão passa ao melhor do XI).
    setRoles(cur => ({
      captain: inXi(cur.captain) ?? suggestedRoleId(xi, 'captain'),
      penaltyTaker: inXi(cur.penaltyTaker),
      freeKickTaker: inXi(cur.freeKickTaker),
    }));
  };

  const trySwap = (a: number, b: number) => {
    const xi = players.map((p, i) => (i === a ? players[b] : i === b ? players[a] : p)).slice(0, 11);
    const sentOff = myInitial.players.slice(0, 11).find(p => availability[p.id]?.banned && !xi.some(q => q.id === p.id));
    const unavailable = xi.find(p => !startIds.has(p.id) && unavailableIds.has(p.id));
    if (sentOff) setNotice(`${sentOff.shortName} foi expulso e não pode sair para o banco.`);
    else if (unavailable) setNotice(`${unavailable.shortName} está indisponível (suspenso ou lesionado) e não pode entrar.`);
    else if (xi.filter(p => !startIds.has(p.id)).length > MAX_HALFTIME_SUBS) setNotice(`Limite de ${MAX_HALFTIME_SUBS} trocas. Desfaça uma para fazer outra.`);
    else {
      setNotice(null);
      applySwap(a, b);
    }
  };

  const undoSub = (sub: HalftimeSubstitution) => {
    setNotice(null);
    applySwap(players.findIndex(p => p.id === sub.inId), players.findIndex(p => p.id === sub.outId));
  };

  const reset = () => {
    setPlayers([...myInitial.players]);
    setFormationId(myInitial.formationId);
    setPlayStyle(initialStyle);
    setRoles({ captain: myInitial.captain, penaltyTaker: myInitial.penaltyTaker, freeKickTaker: myInitial.freeKickTaker });
    setNotice(null);
  };

  const confirm = () => {
    const adjusted = rebuildTeamChemistry({ ...myInitial, players, formationId, playStyle, ...roles });
    if (isHome) onConfirm(adjusted, oppInitial, { home: subs });
    else onConfirm(oppInitial, adjusted, { away: subs });
  };

  // Mesmo estilo do "Estou pronto" da rodada: verde para confirmar, escuro e afundado quando já está pronto (toque cancela).
  const startSecondHalf = online && !online.vsBot ? (online.ready ? (
    <button type="button" onClick={online.onUnready} title="Toque para cancelar"
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-black tracking-widest"
      style={{ fontFamily: 'var(--font-display), sans-serif', background: '#0a1a0e', color: '#4ADE80', border: '1px solid #22C55E88', boxShadow: 'inset 0 3px 9px rgba(0,0,0,0.55)', transform: 'scale(0.985)' }}>
      <CircleCheck size={18} aria-hidden="true" />PRONTO!
    </button>
  ) : (
    <button type="button" onClick={confirm}
      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 font-black tracking-widest shadow-lg transition-all hover:scale-[1.01] active:scale-[0.98]"
      style={{ fontFamily: 'var(--font-display), sans-serif', background: 'linear-gradient(135deg, var(--ui-success) 0%, #4ADE80 50%, var(--ui-success) 100%)', color: '#04140A', boxShadow: '0 4px 0 #16833f, 0 8px 18px rgba(34,197,94,0.25)' }}>
      <CircleCheck size={18} aria-hidden="true" />ESTOU PRONTO
    </button>
  )) : (
    <Button type="button" intent="primary" size={open ? 'large' : undefined} onClick={confirm}>
      <Play size={16} aria-hidden="true" />{open ? 'Voltar para o 2º tempo' : 'Iniciar 2º tempo'}
    </Button>
  );

  return (
    <>
    {open ? null : createPortal(
      <div className="fixed inset-x-0 bottom-0 flex flex-col gap-3 border-t border-[var(--ui-line-strong)] bg-[var(--ui-surface-1)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl sm:flex-row sm:items-center" style={{ zIndex: 'var(--ui-z-modal)' }} role="region" aria-label="Intervalo">
        <div className="flex min-w-0 flex-1 items-center justify-center gap-3 sm:justify-start">
          <Timer size={22} className="shrink-0 text-[var(--ui-brand-strong)]" aria-hidden="true" />
          <span className="min-w-0 leading-tight">
            <span className="block text-sm font-bold text-[var(--ui-text)]">Intervalo · 45'</span>
            <span className="block text-xs text-[var(--ui-text-muted)]">{online?.ready ? 'Pronto · aguardando o rival' : `Trocas ${subs.length}/${MAX_HALFTIME_SUBS}`}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button type="button" intent="secondary" onClick={() => onOpenChange(true)}><Pencil size={14} aria-hidden="true" />Ajustar time</Button>
          {startSecondHalf}
        </div>
      </div>,
      document.body,
    )}
    <GameModal
      open={open}
      onOpenChange={onOpenChange}
      closeLabel="Ver o jogo"
      title="Intervalo"
      icon={<Timer />}
      subtitle="1º tempo encerrado · 45'"
      size="xl"
      footer={(
        <ModalActions stack aside={dirty ? <Button type="button" intent="ghost" onClick={reset}><RotateCcw size={14} aria-hidden="true" />Desfazer tudo</Button> : null}>
          <Button type="button" intent="ghost" onClick={() => onOpenChange(false)}><Eye size={14} aria-hidden="true" />Ver o jogo</Button>
          {startSecondHalf}
        </ModalActions>
      )}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] px-3 py-4 sm:gap-6 sm:px-6">
          <TeamSide team={snapshot.home} mine={isHome} />
          <div className="flex flex-col items-center pt-1" aria-label={`Placar ${snapshot.firstHalf.homeGoals} a ${snapshot.firstHalf.awayGoals}`}>
            <span className="font-display text-4xl leading-none tabular-nums text-[var(--ui-brand-strong)] sm:text-5xl">{snapshot.firstHalf.homeGoals} × {snapshot.firstHalf.awayGoals}</span>
            <span className="mt-2 text-[10px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Fim do 1º tempo</span>
          </div>
          <TeamSide team={snapshot.away} mine={!isHome} />
        </div>

        <section className="rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)]" aria-live="polite">
          <button type="button" disabled={subs.length === 0} aria-expanded={subsOpen && subs.length > 0} onClick={() => setSubsOpen(open => !open)}
            className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left disabled:cursor-default">
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">Trocas</span>
              {subs.length === 0 ? <span className="block text-xs text-[var(--ui-text-muted)]">Nenhuma ainda. Escolha um jogador no campo ou segure uma reserva.</span> : null}
            </span>
            {subs.length > 0 ? (
              <span className="flex -space-x-2" aria-hidden="true">
                {subs.map(s => <Face key={s.inId} player={playerOf(s.inId)} size={30} />)}
              </span>
            ) : null}
            <span className="flex gap-1" aria-hidden="true">
              {Array.from({ length: MAX_HALFTIME_SUBS }, (_, i) => <span key={i} className={`h-2 w-4 rounded-full ${i < subs.length ? 'bg-[var(--ui-brand)]' : 'bg-[var(--ui-line-subtle)]'}`} />)}
            </span>
            <span className="text-xs font-black tabular-nums text-[var(--ui-text)]">{subs.length}/{MAX_HALFTIME_SUBS}</span>
            {subs.length > 0 ? <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-[var(--ui-text-muted)] transition-transform ${subsOpen ? 'rotate-180' : ''}`} /> : null}
          </button>
          {subsOpen && subs.length > 0 ? (
            <ul className="grid gap-2 border-t border-[var(--ui-line-subtle)] p-3 sm:grid-cols-2">
              {subs.map(s => (
                <li key={s.inId} className="flex items-center gap-2.5 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] p-2">
                  <Face player={playerOf(s.outId)} out />
                  <ArrowRight size={14} className="shrink-0 text-[var(--ui-text-faint)]" aria-hidden="true" />
                  <Face player={playerOf(s.inId)} />
                  <span className="min-w-0 flex-1 text-xs leading-tight">
                    <span className="block truncate font-bold text-rose-300">{playerOf(s.outId)?.shortName}</span>
                    <span className="block truncate font-bold text-emerald-300">{playerOf(s.inId)?.shortName}</span>
                  </span>
                  <button type="button" onClick={() => undoSub(s)} aria-label={`Desfazer troca de ${playerOf(s.outId)?.shortName} por ${playerOf(s.inId)?.shortName}`}
                    className="shrink-0 rounded-md p-2 text-[var(--ui-text-muted)] hover:bg-white/5 hover:text-[var(--ui-text)] focus-visible:outline-2 focus-visible:outline-[var(--ui-focus)]"><X size={16} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        {notice ? <StatusBanner tone="warning" role="alert">{notice}</StatusBanner> : null}
        {online && !online.vsBot ? (
          <StatusBanner tone={online.ready ? 'success' : 'default'} silent>
            {online.ready ? 'Você está pronto. O 2º tempo começa quando o rival confirmar.' : online.opponentReady ? 'O rival já está pronto. Ajuste seu time e aperte Pronto.' : 'Ajuste seu time e aperte Pronto. O 2º tempo começa quando os dois estiverem prontos.'}
          </StatusBanner>
        ) : null}

        <div style={{ '--squad-sticky-top': '0.5rem' } as CSSProperties} {...(online?.ready ? { inert: true, className: 'opacity-60' } : {})}>
          <SquadEditor
            reserveLimit={players.length - 11}
            players={players}
            coachId={myInitial.coachId}
            showCoachCard={false}
            isKnockout={snapshot.isKnockout}
            availability={availability}
            points={myInitial.credits}
            coachPrime={myInitial.coachPrime}
            coachMastery={myInitial.coachMastery}
            analysisLevel={projectLevel(myInitial.clubProjects, 'analysis')}
            formationId={formationId}
            playStyle={playStyle}
            captain={roles.captain}
            penaltyTaker={roles.penaltyTaker}
            freeKickTaker={roles.freeKickTaker}
            onSetFormation={setFormationId}
            onSetPlayStyle={setPlayStyle}
            onSetCaptain={captain => setRoles(cur => ({ ...cur, captain }))}
            onSetPenaltyTaker={penaltyTaker => setRoles(cur => ({ ...cur, penaltyTaker }))}
            onSetFreeKickTaker={freeKickTaker => setRoles(cur => ({ ...cur, freeKickTaker }))}
            onSwap={trySwap}
          />
        </div>
      </div>
    </GameModal>
    </>
  );
}
