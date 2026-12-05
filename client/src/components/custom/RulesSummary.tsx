// Peças do resumo das regras, as mesmas no dock do celular, na coluna do PC e no histórico: as seções com rótulo e valor
// (o que mudou em dourado) e os avisos e erros da validação.
import { AlertTriangle, Info } from 'lucide-react';
import type { describeRuleSections } from '@shared/game/ruleset';
import { cn } from '../../lib/utils';

type Sections = ReturnType<typeof describeRuleSections>;
interface Issue { path: string; message: string }

/** As seções do resumo, cada uma com o título e as linhas de rótulo e valor. */
export function RuleSectionList({ sections, onlyChanged = false, className }: { sections: Sections; onlyChanged?: boolean; className?: string }) {
  const visible = onlyChanged
    ? sections.map(section => ({ ...section, rows: section.rows.filter(item => item.changed) })).filter(section => section.rows.length > 0)
    : sections;
  if (onlyChanged && visible.length === 0) {
    return <p className={cn('text-caption text-[var(--ui-text-muted)]', className)}>Nenhuma regra alterada do padrão.</p>;
  }
  return (
    <>
      {visible.map(section => (
        <section key={section.id} aria-label={section.title} className={className}>
          <h3 className="text-label font-bold uppercase tracking-caps text-[var(--ui-text-faint)]">{section.title}</h3>
          <dl className="mt-1 divide-y divide-[var(--ui-line-subtle)] rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)]">
            {section.rows.map(item => (
              <div key={item.label} className="flex items-baseline justify-between gap-3 px-3 py-1.5 text-body-sm">
                <dt className="shrink-0 text-[var(--ui-text-muted)]">{item.label}</dt>
                <dd className={cn('min-w-0 text-right font-bold', item.changed ? 'text-[var(--ui-brand)]' : 'text-[var(--ui-text)]')}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}

/** Erros (vermelho, `alert`) e avisos (amarelo) da validação, um cartão por mensagem. */
export function IssueNotices({ errors, warnings, className }: { errors: readonly Issue[]; warnings: readonly Issue[]; className?: string }) {
  const box = 'flex gap-2 rounded-lg border p-2.5 text-body-sm leading-snug text-[var(--ui-text)]';
  return (
    <>
      {errors.map(issue => (
        <div key={issue.path + issue.message} role="alert" className={cn(box, 'border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)]', className)}>
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--ui-danger)]" aria-hidden="true" />{issue.message}
        </div>
      ))}
      {warnings.map(issue => (
        <div key={issue.path + issue.message} className={cn(box, 'border-[var(--ui-warning-line)] bg-[var(--ui-warning-soft)]', className)}>
          <Info size={15} className="mt-0.5 shrink-0 text-[var(--ui-warning)]" aria-hidden="true" />{issue.message}
        </div>
      ))}
    </>
  );
}
