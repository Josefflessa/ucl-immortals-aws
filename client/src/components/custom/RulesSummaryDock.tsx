// Resumo das regras no celular: fica fixo em cima da barra de ações, recolhido numa linha, e abre para mostrar tudo.
// No PC o resumo é a coluna da direita do editor, então este dock some a partir de xl.
import { useId, useMemo, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import { describeRuleSections, describeRuleSet, diffFromStandard, poolViability, validateRuleSet, type RuleSet } from '@shared/game/ruleset';
import { cn } from '../../lib/utils';
import { IssueNotices, RuleSectionList } from './RulesSummary';

export default function RulesSummaryDock({ rules }: { rules: RuleSet }) {
  const [open, setOpen] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const panelId = useId();
  const validation = useMemo(() => validateRuleSet(rules), [rules]);
  const summary = useMemo(() => (validation.errors.length === 0 ? describeRuleSet(rules) : null), [rules, validation]);
  const sections = useMemo(() => (validation.errors.length === 0 ? describeRuleSections(rules) : null), [rules, validation]);
  const poolSize = useMemo(() => poolViability(rules).size, [rules]);
  const changed = diffFromStandard(rules).length;
  const problems = validation.errors.length;
  const status = problems > 0 ? `${problems} ${problems === 1 ? 'ajuste pendente' : 'ajustes pendentes'}` : changed === 0 ? 'Regras padrão' : `${changed} ${changed === 1 ? 'mesa alterada' : 'mesas alteradas'}`;
  return (
    <div className="w-full overflow-hidden rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] xl:hidden">
      {open ? (
        <div id={panelId} className="max-h-[55vh] overflow-y-auto overscroll-contain border-b border-[var(--ui-line-subtle)]">
          {summary && sections ? (
            <>
              <div className="flex items-center justify-between gap-2 px-3.5 pb-1 pt-3">
                <p className="text-[12px] leading-snug text-[var(--ui-text-muted)]">
                  {changed === 0 ? 'Estas são as regras padrão do jogo.' : 'Em dourado, o que mudou do padrão.'}
                </p>
                {changed > 0 ? (
                  <button type="button" onClick={() => setOnlyChanged(v => !v)}
                    className={cn('shrink-0 rounded-md border px-2 py-1 text-[11px] font-bold transition-colors', onlyChanged ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)]')}>
                    {onlyChanged ? 'Ver tudo' : 'Só alteradas'}
                  </button>
                ) : null}
              </div>
              <RuleSectionList sections={sections} onlyChanged={changed > 0 && onlyChanged} className="px-3.5 pt-2.5" />
            </>
          ) : <p className="px-3.5 py-3 text-[13px] text-[var(--ui-text-muted)]">Ajuste as abas marcadas em vermelho para ver o resumo.</p>}
          <div className="flex flex-col gap-2.5 px-2.5 pt-2.5"><IssueNotices errors={validation.errors} warnings={validation.warnings} /></div>
          <div className="h-2.5" />
        </div>
      ) : null}
      <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(value => !value)}
        className="flex min-h-12 w-full items-center gap-3 px-3.5 text-left">
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-label font-bold uppercase tracking-caps text-[var(--ui-text-faint)]">Resumo das regras</span>
          <span className={cn('truncate text-[13px] font-bold', problems > 0 ? 'text-[var(--ui-danger)]' : 'text-[var(--ui-text)]')}>{status}</span>
        </span>
        <span className="flex shrink-0 items-center gap-3 text-right leading-tight">
          <span className="flex flex-col"><b className="text-[14px] font-bold tabular-nums text-[var(--ui-text)]">{poolSize}</b><span className="text-[10.5px] text-[var(--ui-text-muted)]">cartas</span></span>
          {summary ? <span className="flex flex-col"><b className="text-[14px] font-bold tabular-nums text-[var(--ui-text)]">{summary.maxGames}</b><span className="text-[10.5px] text-[var(--ui-text-muted)]">jogos</span></span> : null}
        </span>
        <ChevronUp size={16} aria-hidden="true" className={cn('shrink-0 text-[var(--ui-text-faint)] transition-transform', open ? 'rotate-180' : '')} />
        <span className="sr-only">{open ? 'Fechar o resumo' : 'Abrir o resumo completo'}</span>
      </button>
    </div>
  );
}
