import { useState } from 'react';
import { ChevronRight, Swords } from 'lucide-react';
import type { RivalryKind, RivalrySplit } from '@shared/game/rivalry';
import { GameModal, Metric, Panel, Tab, TabList, Tabs } from '../../design-system';

const OUTCOME = {
  win: { tag: 'V', label: 'Vitória', cls: 'border-[var(--ui-success)]/40 bg-[var(--ui-success)]/15 text-[var(--ui-success)]' },
  draw: { tag: 'E', label: 'Empate', cls: 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-soft)]' },
  loss: { tag: 'D', label: 'Derrota', cls: 'border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)] text-[var(--ui-danger)]' },
} as const;

const DAY_FMT = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const formatDate = (ms: number) => (ms > 1_000_000_000_000 ? DAY_FMT.format(ms).replace('.', '') : null);

export default function RivalryPanel({ rivalry, opponentName }: { rivalry: RivalrySplit; opponentName: string }) {
  const hasStd = Boolean(rivalry.standard && rivalry.standard.matches > 0);
  const hasCus = Boolean(rivalry.custom && rivalry.custom.matches > 0);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<RivalryKind>(hasStd ? 'standard' : 'custom');
  if (!hasStd && !hasCus) return null;

  const active: RivalryKind = kind === 'standard' && hasStd ? 'standard' : hasCus ? 'custom' : 'standard';
  const cur = (active === 'custom' ? rivalry.custom : rivalry.standard)!;
  const preview = (hasStd ? rivalry.standard : rivalry.custom)!;
  const total = Math.max(1, cur.matches);
  const goalDiff = cur.myGoals - cur.theirGoals;
  const winRate = Math.round(((cur.myWins * 3 + cur.draws) / (total * 3)) * 100);
  const recentNewestFirst = [...cur.recentMatches].reverse();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3 text-left transition-colors hover:border-[var(--ui-line-strong)] hover:bg-[var(--ui-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]">
            <Swords size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">Confronto direto</div>
            <div className="mt-0.5 flex items-baseline gap-1.5 text-body-sm text-[var(--ui-text-soft)]">
              <span>Você</span>
              <strong className="font-display text-2xl leading-none tabular-nums text-[var(--ui-text)]">{preview.myWins} × {preview.theirWins}</strong>
              <span className="truncate">{opponentName}</span>
            </div>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-label font-semibold text-[var(--ui-text-muted)] group-hover:text-[var(--ui-text)]">
          {preview.matches} {preview.matches === 1 ? 'jogo' : 'jogos'}
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>

      <GameModal
        open={open}
        onOpenChange={setOpen}
        title="Confronto direto"
        closeLabel="Fechar confronto direto"
      >
        <div className="space-y-4">
          {hasStd && hasCus ? (
            <Tabs value={active} onValueChange={v => setKind(v as RivalryKind)}>
              <TabList className="ui-tabs--equal">
                <Tab value="standard">Padrão</Tab>
                <Tab value="custom">Personalizada</Tab>
              </TabList>
            </Tabs>
          ) : null}

          <Panel className="bg-[var(--ui-surface-inset)] p-4">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="min-w-0">
                <div className="text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">Você</div>
                <div className="mt-1 font-display text-5xl leading-none tabular-nums" style={{ color: cur.myWins > cur.theirWins ? 'var(--ui-success)' : 'var(--ui-text)' }}>
                  {cur.myWins}
                </div>
              </div>
              <div className="text-center">
                <div className="font-display text-2xl text-[var(--ui-text-faint)]">×</div>
                <div className="mt-1 text-caption font-semibold text-[var(--ui-text-muted)] tabular-nums">
                  {cur.draws} {cur.draws === 1 ? 'empate' : 'empates'}
                </div>
              </div>
              <div className="min-w-0 text-right">
                <div className="truncate text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">{opponentName}</div>
                <div className="mt-1 font-display text-5xl leading-none tabular-nums" style={{ color: cur.theirWins > cur.myWins ? 'var(--ui-danger)' : 'var(--ui-text)' }}>
                  {cur.theirWins}
                </div>
              </div>
            </div>

            <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-[var(--ui-surface-3)]" aria-hidden="true">
              <div style={{ width: `${(cur.myWins / total) * 100}%`, background: 'var(--ui-success)' }} />
              <div style={{ width: `${(cur.draws / total) * 100}%`, background: 'var(--ui-text-faint)' }} />
              <div style={{ width: `${(cur.theirWins / total) * 100}%`, background: 'var(--ui-danger-fill)' }} />
            </div>
          </Panel>

          <div className="grid grid-cols-3 gap-2">
            <Metric label="Gols" value={`${cur.myGoals} × ${cur.theirGoals}`} detail={`saldo ${goalDiff > 0 ? `+${goalDiff}` : goalDiff}`} />
            <Metric label="Títulos juntos" value={`${cur.myTitles} × ${cur.theirTitles}`} detail={`${cur.competitionsTogether} ${cur.competitionsTogether === 1 ? 'competição' : 'competições'}`} tone="brand" />
            <Metric label="Aproveitamento" value={`${winRate}%`} detail={`${cur.matches} ${cur.matches === 1 ? 'jogo' : 'jogos'}`} />
          </div>

          {recentNewestFirst.length > 0 ? (
            <div className="space-y-2">
              <div className="text-caption font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">
                Últimos {recentNewestFirst.length} {recentNewestFirst.length === 1 ? 'confronto' : 'confrontos'}
              </div>
              <div className="divide-y divide-[var(--ui-line-subtle)] overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)]">
                {recentNewestFirst.map((m, i) => {
                  const date = formatDate(m.playedAt);
                  return (
                    <div key={`${m.playedAt}-${i}`} className="flex items-center justify-between gap-3 px-3.5 py-2">
                      <div className="flex items-center gap-2.5">
                        <span className={`grid size-6 shrink-0 place-items-center rounded-md border text-[11px] font-black ${OUTCOME[m.outcome].cls}`}>
                          {OUTCOME[m.outcome].tag}
                        </span>
                        <strong className="font-display text-lg leading-none tabular-nums text-[var(--ui-text)]">
                          {m.myGoals} × {m.theirGoals}
                        </strong>
                      </div>
                      {date ? <span className="text-caption font-medium text-[var(--ui-text-faint)]">{date}</span> : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </GameModal>
    </>
  );
}
