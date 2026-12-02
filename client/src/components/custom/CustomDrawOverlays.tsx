// Cenas do Modo Personalizado por cima da tela: sorteio de regras (antes do editor) e do elenco (antes da revisão ou do draft).
// Só apresentam o que já foi decidido. Toque, Enter ou Espaço vão ao próximo ponto (ou encerram), Esc e "Pular tudo" encerram.
// Com movimento reduzido nem aparecem. As animações em components/motion/CustomDrawPreviews.
import { useEffect, useMemo, type ReactNode } from 'react';
import type { Player } from '@shared/game/gameData';
import type { RuleSet } from '@shared/game/ruleset';
import { RulesDrawPreview, SquadDrawPreview, rulesDrawCues, rulesDrawDuration, rulesDrawRows, squadDrawCheckpoints, squadDrawCues, squadDrawDuration } from '../motion/CustomDrawPreviews';
import type { DrawKind } from '../motion/NationDraw';
import { prefersReducedMotion, useTimeline, type Cue } from '../motion/useTimeline';

function Scene({ label, height, duration, cues, checkpoints, onDone, children }: {
  label: string; height: number; duration: number; cues: Cue[]; checkpoints: number[]; onDone: () => void; children: (t: number) => ReactNode;
}) {
  const reduced = prefersReducedMotion();
  const { t, seek } = useTimeline({ duration, cues, frozen: null, runKey: 0 });
  const tap = () => {
    const next = checkpoints.find(point => point > t);
    if (next === undefined) onDone(); else seek(next);
  };
  useEffect(() => {
    if (!reduced && t < duration) return undefined;
    const timeout = window.setTimeout(onDone, reduced ? 0 : 220);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, t >= duration]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onDone(); }
      else if ((event.key === 'Enter' || event.key === ' ') && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); tap(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  if (reduced) return null;
  return (
    <div role="status" aria-live="polite" onClick={tap} className="fixed inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 bg-[var(--ui-bg)]" style={{ zIndex: 'var(--ui-z-takeover)' }}>
      <span className="sr-only">{label}. Toque para continuar.</span>
      <div aria-hidden="true" style={{ position: 'relative', width: 'min(420px, calc(100vw - 32px))', height: `min(${height}px, calc(100dvh - 120px))` }}>{children(t)}</div>
      <div className="flex flex-col items-center gap-2">
        <span aria-hidden="true" className="text-[12px] text-[var(--ui-text-faint)]">{checkpoints.length > 0 ? 'Clique ou toque para o próximo' : 'Clique ou toque para continuar'}</span>
        {checkpoints.length > 0 ? (
          <button type="button" onClick={event => { event.stopPropagation(); onDone(); }} className="min-h-11 rounded-lg border border-[var(--ui-line-subtle)] px-4 text-[12px] font-bold text-[var(--ui-text-soft)]">Pular tudo</button>
        ) : null}
      </div>
    </div>
  );
}

/** Mostra a configuração sorteada, linha por linha, antes de abrir o editor. */
export function RulesDrawOverlay({ rules, onDone }: { rules: RuleSet; onDone: () => void }) {
  const rows = useMemo(() => rulesDrawRows(rules), [rules]);
  const cues = useMemo(() => rulesDrawCues(rows.length), [rows]);
  return <Scene label="Regras sorteadas" height={520} duration={rulesDrawDuration(rows.length)} cues={cues} checkpoints={[]} onDone={onDone}>{t => <RulesDrawPreview t={t} rows={rows} />}</Scene>;
}

/** Revela as cartas que saíram sozinhas: o elenco inteiro (Sorteado) ou as primeiras do Híbrido. `group` põe o tambor de país ou clube antes de cada uma. */
export function SquadDrawOverlay({ players, hybrid, group, onDone }: { players: readonly Player[]; hybrid: boolean; group?: DrawKind; onDone: () => void }) {
  const cues = useMemo(() => squadDrawCues(players.length, group), [players.length, group]);
  const checkpoints = useMemo(() => squadDrawCheckpoints(players.length, group), [players.length, group]);
  return <Scene label={hybrid ? 'Primeiras cartas do elenco sorteadas' : 'Elenco sorteado'} height={690} duration={squadDrawDuration(players.length, group)} cues={cues} checkpoints={checkpoints} onDone={onDone}>{t => <SquadDrawPreview t={t} players={players} hybrid={hybrid} group={group} />}</Scene>;
}
