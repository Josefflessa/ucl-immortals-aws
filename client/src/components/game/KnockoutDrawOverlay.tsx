// UCL Immortals — sorteio da fase eliminatória (playoffs e oitavas), como na Champions. Toca em tela cheia no hub da competição, uma vez
// por sorteio: os playoffs quando a chave nasce, as oitavas quando os playoffs terminam. A animação é `motion/KnockoutDraw` (aprovada na
// prévia `#animacoes`) e só conta o que o motor já decidiu. Quais cenas o formato tem vem de `motion/drawData` (eliminatória direta e
// 16 classificados não sorteiam nada).
// Pular: o toque na tela (ou Enter/Espaço) vai ao próximo sorteio, sem nada avisando que é de um em um. O botão "Pular sorteio" vai ao
// resultado. No fim, "Continuar" fecha. Esc pula tudo. Sem animação com movimento reduzido: a chave aparece direto no Chaveamento.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useGame } from '../../contexts/GameContext';
import { useTeams } from '../../hooks/useTeams';
import { Button } from '../../design-system';
import KnockoutDraw, { KNOCKOUT_DRAW_HEIGHT, knockoutDrawCheckpoints, knockoutDrawCues, knockoutDrawPlan, type DrawBand, type DrawPhase } from '../motion/KnockoutDraw';
import { drawScenesFor } from '../motion/drawData';
import { prefersReducedMotion, useTimeline } from '../motion/useTimeline';

export interface KnockoutDrawRequest { phase: DrawPhase; bands: DrawBand[]; legs: 1 | 2; signature: string }

const SEEN_KEY = 'ucl-knockout-draws-seen';
function readSeen(): string[] {
  try { const list = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]'); return Array.isArray(list) ? list : []; } catch { return []; }
}
function markSeen(signature: string) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen().filter(item => item !== signature), signature].slice(-30))); } catch { /* sem armazenamento: o sorteio só repete */ }
}

const untouched = (ties: any[] | undefined) => !!ties && ties.length > 0 && ties.every(tie => !tie.leg1 && !tie.played);
const pairsOf = (ties: any[]) => ties.map(tie => `${tie.homeTeamId}-${tie.awayTeamId}`).join(',');

/**
 * Decide qual sorteio toca agora: os playoffs enquanto a rodada de playoffs não começou e as oitavas enquanto a das oitavas não começou
 * (e o sorteio já saiu). Cada um uma vez por chave (guardado no navegador), então recarregar ou voltar ao hub não repete.
 */
export function useKnockoutDraw() {
  const { state } = useGame();
  const { allTeams, localTeamId, getTeamName } = useTeams();
  const [closed, setClosed] = useState<string | null>(null);
  const bracket: any = state.knockoutBracket;
  if (!bracket || prefersReducedMotion()) return { request: null, close: () => undefined };

  const isMe = (teamId: string) => !!teamId && (teamId === localTeamId || (state.mode === 'online' && state.onlinePlayers.some(player => player.id === teamId && player.socketId === state.socketId)));
  const resolve = (teamId: string) => ({ crestId: allTeams.find(team => team.id === teamId)?.crestId ?? '', name: getTeamName(teamId), mine: isMe(teamId) });
  const phase: DrawPhase | null = bracket.currentRound === 'playoffs' && untouched(bracket.playoffs) ? 'playoffs'
    : bracket.currentRound === 'round16' && !bracket.r16DrawPending && untouched(bracket.round16) ? 'oitavas' : null;
  if (!phase) return { request: null, close: () => undefined };

  const scenes = drawScenesFor(bracket, state.competitionFormat?.id ?? 'league_knockout', resolve);
  const bands = phase === 'playoffs' ? scenes.playoffs : scenes.round16;
  const signature = `${phase}:${pairsOf(phase === 'playoffs' ? bracket.playoffs : bracket.round16)}`;
  const close = () => { markSeen(signature); setClosed(signature); };
  if (bands.length === 0 || closed === signature || readSeen().includes(signature)) return { request: null, close };
  return { request: { phase, bands, legs: bracket.knockoutLegs === 1 ? 1 : 2, signature } satisfies KnockoutDrawRequest, close };
}

const fitWidth = () => Math.max(220, Math.min(380, window.innerWidth - 32, ((window.innerHeight - 120) * 380) / KNOCKOUT_DRAW_HEIGHT));

export default function KnockoutDrawOverlay({ request, onDone }: { request: KnockoutDrawRequest; onDone: () => void }) {
  const { bands, phase, legs } = request;
  // Velocidade normal em todas as faixas (pedido do usuário): quem quer pular tem o toque e o botão.
  const plan = useMemo(() => knockoutDrawPlan(bands, false), [bands]);
  const cues = useMemo(() => knockoutDrawCues(bands, false), [bands]);
  const points = useMemo(() => knockoutDrawCheckpoints(bands, false), [bands]);
  const { t, skip, seek } = useTimeline({ duration: plan.duration, cues, frozen: null, runKey: 0 });
  const done = t >= plan.finalAt;
  const next = points.find(point => point > t + 120);
  const step = useCallback(() => { if (next !== undefined) seek(next); }, [next, seek]);
  const [width, setWidth] = useState(fitWidth);
  useEffect(() => {
    const onResize = () => setWidth(fitWidth());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); skip(); return; }
      if ((event.key === 'Enter' || event.key === ' ') && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); if (!done) step(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip, step, done]);

  const title = phase === 'playoffs' ? 'Sorteio dos playoffs' : 'Sorteio das oitavas';
  const summary = bands.flatMap(band => band.seeds.map((seed, i) => `${seed.name} contra ${band.pool[band.pairs[i]].name}`)).join(', ');
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-(--ui-z-takeover) flex flex-col items-center justify-center gap-3 bg-[var(--ui-bg)]">
      <span className="sr-only">{title}. {done ? `Confrontos: ${summary}.` : 'Toque na tela para ver o próximo sorteio.'}</span>
      {/* A cena é desenhada em 380 × 720 e encolhida por inteiro, para texto e escudos acompanharem o tamanho da tela. */}
      <div aria-hidden="true" onClick={done ? undefined : step} style={{ position: 'relative', width, height: (width * KNOCKOUT_DRAW_HEIGHT) / 380, cursor: done ? 'default' : 'pointer' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 380, height: KNOCKOUT_DRAW_HEIGHT, transform: `scale(${width / 380})`, transformOrigin: '0 0' }}>
          <KnockoutDraw t={t} bands={bands} phase={phase} legs={legs} />
        </div>
      </div>
      <div className="flex h-11 items-center">
        {done
          ? <Button type="button" intent="primary" onClick={onDone}>Continuar</Button>
          : <Button type="button" intent="secondary" onClick={skip}>Pular sorteio</Button>}
      </div>
    </div>
  );
}
