// As regras completas de uma competição personalizada já jogada (histórico). Mesmas seções do resumo do editor,
// com o que difere do padrão em dourado. Lê no modo gentil: regra antiga nunca quebra a tela, só é ajustada.
import { useMemo } from 'react';
import { describeRuleSections, normalizeRuleSet, presetNameFor } from '@shared/game/ruleset';
import { RuleSectionList } from './RulesSummary';

export default function RulesRecap({ rules }: { rules: unknown }) {
  const parsed = useMemo(() => (rules ? normalizeRuleSet(rules).rules : null), [rules]);
  const sections = useMemo(() => (parsed ? describeRuleSections(parsed) : []), [parsed]);
  if (!parsed) return null;
  const preset = presetNameFor(parsed);
  return (
    <details className="group rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 leading-tight">
          <b className="block text-[var(--ui-text)]">Competição personalizada</b>
          <span className="block truncate text-xs text-[var(--ui-text-muted)]">{preset ? `Modelo ${preset}` : 'Regras próprias'}</span>
        </span>
        <span aria-hidden="true" className="text-xs font-bold text-[var(--ui-text-faint)] group-open:hidden">Ver</span>
        <span aria-hidden="true" className="hidden text-xs font-bold text-[var(--ui-text-faint)] group-open:inline">Fechar</span>
      </summary>
      <div className="grid gap-x-4 gap-y-1 border-t border-[var(--ui-line-subtle)] px-4 pb-4 pt-2 md:grid-cols-2 xl:grid-cols-3">
        <p className="text-xs text-[var(--ui-text-muted)] md:col-span-2 xl:col-span-3">O que difere das regras padrão aparece em dourado.</p>
        <RuleSectionList sections={sections} className="pt-2" />
      </div>
    </details>
  );
}
