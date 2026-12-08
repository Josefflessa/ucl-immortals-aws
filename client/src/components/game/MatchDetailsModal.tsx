// UCL Immortals — "Ver Detalhes" da partida (pós-jogo).
// Mostra: placar dos dois times, quem marcou os gols, e — via dois botões (casa/fora) — o CAMPO
// de cada time (formação + jogadores) com a NOTA FINAL real de cada um (do result.playerStats).
// Reutilizável na rodada da liga, no MEUS JOGOS e no mata-mata (substitui a antiga narração).
import { useState } from 'react';
import { MatchResult, MatchEvent, Team } from '@shared/game/gameEngine';
import { teamLineupAtKickoff } from '@shared/game/competitionSeasonRows';
import MatchFieldView from './MatchFieldView';
import Crest from './Crest';
import { GameModal } from '../../design-system';
import MatchEventsSummary from './MatchEventsSummary';

interface Props {
  result: MatchResult;
  homeTeam?: Team;
  awayTeam?: Team;
  homeName: string;
  awayName: string;
  subtitle?: string;      // ex.: agregado do mata-mata
  isKnockout?: boolean;
  isFinal?: boolean;
  /** Local account's team, so its album frames also appear in solo match history. */
  localTeamId?: string;
  onClose: () => void;
}

export default function MatchDetailsModal({ result, homeTeam, awayTeam, homeName, awayName, subtitle, isKnockout = false, isFinal = false, localTeamId, onClose }: Props) {
  const [side, setSide] = useState<'home' | 'away'>('home');

  // playerId → nome (a partir do playerStats, que também tem teamId e a nota final).
  const nameById: Record<string, string> = {};
  if (result.playerStats) for (const st of Object.values(result.playerStats)) nameById[st.playerId] = st.playerName;

  // Notas/gols/assistências FINAIS por jogador (do time selecionado), keyed por player.id.
  // Cards as they took the field, identical for both players (see teamLineupAtKickoff, which also brings back a starter sold since).
  const sideTeam = side === 'home' ? homeTeam : awayTeam;
  const team = sideTeam ? teamLineupAtKickoff(sideTeam, result) : sideTeam;
  const ratings: Record<string, number> = {};
  const goalsByPlayer: Record<string, number> = {};
  const assistsByPlayer: Record<string, number> = {};
  const disciplineByPlayer: Record<string, { yellow: number; red: boolean; injury: boolean }> = {};
  if (result.playerStats && team) {
    for (const st of Object.values(result.playerStats)) {
      if (st.teamId !== team.id) continue;
      ratings[st.playerId] = st.rating;
      goalsByPlayer[st.playerId] = st.goals;
      assistsByPlayer[st.playerId] = st.assists;
    }
  }
  if (team) for (const e of result.events) {
    if (e.teamId !== team.id || !e.playerId) continue;
    const d = disciplineByPlayer[e.playerId] ?? { yellow: 0, red: false, injury: false };
    if (e.type === 'yellow') d.yellow++;
    else if (e.type === 'red') d.red = true;
    else if (e.type === 'injury') d.injury = true;
    else continue;
    disciplineByPlayer[e.playerId] = d;
  }
  // A match plan can switch tactics during the match. The final result should
  // display the same active tactic that was in force at the final whistle,
  // instead of silently falling back to the pre-match selection.
  const finalTactic = team
    ? result.events
      .filter(e => e.type === 'tactic' && e.teamId === team.id && e.tacticAction)
      .sort((a, b) => a.minute - b.minute)
      .at(-1)?.tacticAction ?? team.playStyle
    : undefined;

  return (
    <GameModal
      open
      onOpenChange={next => { if (!next) onClose(); }}
      size="wide"
      title="Detalhes da partida"
    >
          {/* Placar: três colunas estáveis com escudos e placar, primeiro conteúdo do corpo. */}
          <div className="mb-4 flex-shrink-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4">
              <div className="flex min-w-0 items-center justify-end gap-2">
                <span className="min-w-0 whitespace-normal break-words text-right text-sm font-bold leading-tight" style={{ color: '#FFF', fontFamily: 'var(--font-game), sans-serif' }}>{homeName}</span>
                <Crest crestId={homeTeam?.crestId} name={homeName} size={26} />
              </div>
              <div className="font-display whitespace-nowrap px-1 text-3xl tabular-nums text-[var(--ui-brand-strong)] sm:text-4xl">
                {result.homeGoals} <span style={{ opacity: .45 }}>-</span> {result.awayGoals}
              </div>
              <div className="flex min-w-0 items-center justify-start gap-2">
                <Crest crestId={awayTeam?.crestId} name={awayName} size={26} />
                <span className="min-w-0 whitespace-normal break-words text-sm font-bold leading-tight" style={{ color: '#FFF', fontFamily: 'var(--font-game), sans-serif' }}>{awayName}</span>
              </div>
            </div>
            {result.penaltyWinner && ((result.homePenalties ?? 0) + (result.awayPenalties ?? 0)) > 0 && (
              <div className="mt-1 text-center text-xs font-bold" style={{ color: 'var(--ui-warning)', fontFamily: 'var(--font-game), sans-serif' }}>
                Pênaltis: {result.homePenalties} - {result.awayPenalties}
              </div>
            )}
            {subtitle && <div className="mt-1 text-center text-xs" style={{ color: '#8A8A9A', fontFamily: 'var(--font-game), sans-serif' }}>{subtitle}</div>}
          </div>

          {/* Gols + Cartões/lesões — o mesmo bloco da partida ao vivo da rodada. */}
          {result.events.some(e => e.type === 'goal' || e.type === 'yellow' || e.type === 'red' || e.type === 'injury') && (
            <div className="mb-4 pb-3" style={{ borderBottom: '1px solid #16162a' }}>
              <MatchEventsSummary result={result} nameById={nameById} />
            </div>
          )}

          {/* Alternar entre os dois times */}
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 gap-2">
              <button onClick={() => setSide('home')} className="ui-tab h-auto min-h-[42px] min-w-0 flex-1 whitespace-normal break-words px-1 text-center leading-tight" data-active={side === 'home'}>
                {homeName}
              </button>
              <button onClick={() => setSide('away')} className="ui-tab h-auto min-h-[42px] min-w-0 flex-1 whitespace-normal break-words px-1 text-center leading-tight" data-active={side === 'away'}>
                {awayName}
              </button>
            </div>
          </div>

          {team ? (
            <MatchFieldView
              team={team}
              activePlayStyle={finalTactic}
              ratings={ratings}
              goalsByPlayer={goalsByPlayer}
              assistsByPlayer={assistsByPlayer}
              disciplineByPlayer={disciplineByPlayer}
              accent={side === 'home' ? '#C9A84C' : '#818CF8'}
              isKnockout={isKnockout}
              isFinal={isFinal}
              isLosing={team.id === result.homeTeamId ? result.homeGoals < result.awayGoals : result.awayGoals < result.homeGoals}
              isLeading={team.id === result.homeTeamId ? result.homeGoals > result.awayGoals : result.awayGoals > result.homeGoals}
              isDrawing={result.homeGoals === result.awayGoals}
              teamHasScored={team.id === result.homeTeamId ? result.homeGoals > 0 : result.awayGoals > 0}
              showAlbumLevel={team.id === localTeamId}
            />
          ) : (
            <div className="ui-empty">Escalação indisponível.</div>
          )}
    </GameModal>
  );
}
