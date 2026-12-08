// Controles do editor do Modo Personalizado. Todos limitam o valor ao que o jogo aceita: não existe digitar um número
// impossível. Os limites vêm do registro de regras (shared/game/ruleset), os mesmos da validação do servidor.
import { AlertTriangle, Check, Info, Lock, Minus, Plus, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '../../lib/utils';
import CoinIcon from '../game/CoinIcon';
import { Input } from '../../design-system';

/** Texto sem acento nem caixa, para a busca achar "sao paulo" em "São Paulo". */
export const foldText = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Botão pequeno de texto para atalhos dentro de uma mesa (Todas, Nenhuma, Padrão...). */
export function MiniButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="min-h-11 rounded-lg border border-[var(--ui-line-subtle)] px-3 text-[12px] font-bold text-[var(--ui-text-soft)] transition-colors active:bg-[var(--ui-brand-soft)]">{children}</button>;
}

/**
 * Sorteio de N itens de uma lista (características, países, clubes, formações, técnicos). A quantidade é escolhida aqui e o
 * sorteio troca a seleção inteira, então é possível sortear de novo até gostar do resultado.
 */
export function DrawControl({ label, min = 1, max, initial, onDraw }: { label: string; min?: number; max: number; initial?: number; onDraw: (count: number) => void }) {
  const [count, setCount] = useState(() => Math.min(max, Math.max(min, initial ?? 5)));
  const value = Math.min(max, Math.max(min, count));
  const step = 'grid size-11 place-items-center rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] enabled:active:bg-[var(--ui-brand-soft)] disabled:opacity-30';
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={`Sortear ${label}`}>
      <button type="button" aria-label={`Sortear menos ${label}`} disabled={value <= min} onClick={() => setCount(value - 1)} className={step}><Minus size={14} aria-hidden="true" /></button>
      <span className="min-w-8 text-center font-display text-[20px] leading-none tabular-nums text-[var(--ui-text)]" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Sortear mais ${label}`} disabled={value >= max} onClick={() => setCount(value + 1)} className={step}><Plus size={14} aria-hidden="true" /></button>
      <MiniButton onClick={() => onDraw(value)}>Sortear</MiniButton>
    </div>
  );
}

/** Os marcados primeiro, cada grupo na ordem original da lista (a ordenação é estável). */
export const selectedFirst = <T,>(list: readonly T[], isOn: (item: T) => boolean): T[] => [...list].sort((a, b) => Number(isOn(b)) - Number(isOn(a)));

/** Faixa discreta para agrupar controles dentro de uma mesa longa. */
export function RuleGroupHeading({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 bg-[var(--ui-surface-2)]/60 px-4 py-2 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">
      {children}
    </div>
  );
}

/** Linha de uma regra: o nome e a explicação à esquerda, o controle à direita (embaixo no celular). */
function RuleRow({ label, hint, art, children }: { label: ReactNode; hint?: ReactNode; art?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex min-w-0 items-start gap-3 sm:max-w-[26rem]">
        {art ? <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ui-panel-inset)]">{art}</span> : null}
        <div className="min-w-0">
          <div className="text-[15px] font-bold leading-tight text-[var(--ui-text)]">{label}</div>
          {hint ? <div className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{hint}</div> : null}
        </div>
      </div>
      {children}
    </div>
  );
}

export function StepperField({ label, hint, value, min, max, step = 1, suffix = '', credits = false, onChange, disabled = false }: {
  label: string; hint?: ReactNode; value: number; min: number; max: number; step?: number; suffix?: string; /** Mostra o ícone de créditos ao lado do valor. */ credits?: boolean; onChange: (value: number) => void; disabled?: boolean;
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const setValue = (next: number) => { if (!disabled) onChange(clamp(next)); };
  // Digitando, o valor só vale ao sair do campo: dentro da faixa e no passo do controle.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft !== '') setValue(Math.round((Number(draft) - min) / step) * step + min);
    setDraft(null);
  };
  const button = 'grid size-11 place-items-center rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] transition-colors enabled:active:bg-[var(--ui-brand-soft)] disabled:opacity-30';
  return (
    <RuleRow label={label} hint={hint}>
      <div className="flex shrink-0 flex-col gap-1 self-start sm:items-end sm:self-auto">
      <div className="flex items-center gap-2" role="group" aria-label={label}>
        <button type="button" aria-label={`Diminuir ${label}`} disabled={disabled || value <= min} onClick={() => setValue(value - step)} className={button}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <label className="flex min-w-[5.5rem] items-center justify-center gap-1 rounded-xl bg-[var(--ui-panel-inset)] px-2 py-2 focus-within:ring-2 focus-within:ring-[var(--ui-brand)]">
          {credits ? <CoinIcon size={18} className="mr-0" /> : null}
          <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`${label}, digite o valor de ${min} a ${max}`} disabled={disabled}
            value={draft ?? String(value)} size={Math.max(2, (draft ?? String(value)).length)}
            onFocus={event => event.currentTarget.select()}
            onChange={event => setDraft(event.target.value.replace(/\D/g, '').slice(0, String(max).length))}
            onBlur={commit}
            onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { setDraft(null); event.currentTarget.blur(); } }}
            className="min-w-0 bg-transparent text-center font-display text-[24px] leading-none tabular-nums text-[var(--ui-text)] outline-none"
            />
          {suffix ? <span className="font-display text-[24px] leading-none text-[var(--ui-text)]">{suffix}</span> : null}
        </label>
        <button type="button" aria-label={`Aumentar ${label}`} disabled={disabled || value >= max} onClick={() => setValue(value + step)} className={button}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <span className="text-[11px] tabular-nums text-[var(--ui-text-faint)]">de {min}{suffix} a {max}{suffix}</span>
      </div>
    </RuleRow>
  );
}

/** Escolha entre poucas opções curtas, numa linha. */
export function OptionChips<T extends string | number>({ label, hint, options, value, onChange, columns }: {
  label: string; hint?: ReactNode; options: { value: T; label: string; detail?: string }[]; value: T; onChange: (value: T) => void; columns?: number;
}) {
  return (
    <div className="py-3.5">
      <div className="text-[15px] font-bold leading-tight text-[var(--ui-text)]">{label}</div>
      {hint ? <div className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{hint}</div> : null}
      <div role="radiogroup" aria-label={label} className="mt-2.5 grid gap-2" style={{ gridTemplateColumns: `repeat(${columns ?? Math.min(options.length, 4)}, minmax(0, 1fr))` }}>
        {options.map(option => {
          const selected = option.value === value;
          return (
            <button key={String(option.value)} type="button" role="radio" aria-checked={selected} onClick={() => onChange(option.value)}
              className={cn('flex min-h-12 flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition-colors',
                selected ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-soft)]')}>
              <span className="text-[13px] font-bold leading-tight">{option.label}</span>
              {option.detail ? <span className="mt-0.5 text-[11px] leading-tight text-[var(--ui-text-muted)]">{option.detail}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Escolha com explicação em cada opção, uma embaixo da outra. Para decisões que precisam de contexto. */
export function OptionCards<T extends string | number>({ label, hint, options, value, onChange }: {
  label: string; hint?: ReactNode; /** `locked` é o motivo de a opção não servir agora: ela fica apagada e não pode ser escolhida. */ options: { value: T; title: string; description: string; art?: ReactNode; locked?: string }[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <div className="py-3.5">
      <div className="text-[15px] font-bold leading-tight text-[var(--ui-text)]">{label}</div>
      {hint ? <div className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{hint}</div> : null}
      <div role="radiogroup" aria-label={label} className="mt-2.5 grid gap-2 sm:grid-cols-2">
        {options.map(option => {
          const selected = option.value === value;
          return (
            <button key={String(option.value)} type="button" role="radio" aria-checked={selected} aria-disabled={!!option.locked} onClick={() => { if (!option.locked) onChange(option.value); }}
              className={cn('flex min-h-[4.25rem] items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                option.locked ? 'cursor-not-allowed border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] opacity-55' : selected ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)]')}>
              {option.art ? <span className="mt-0.5 grid size-9 shrink-0 place-items-center">{option.art}</span> : null}
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[14px] font-bold leading-tight', selected ? 'text-[var(--ui-brand-strong)]' : 'text-[var(--ui-text)]')}>{option.title}</span>
                <span className="mt-1 block text-[12px] leading-snug text-[var(--ui-text-muted)]">{option.locked ?? option.description}</span>
              </span>
              {option.locked ? <Lock size={14} className="mt-0.5 shrink-0 text-[var(--ui-text-faint)]" aria-hidden="true" /> : selected ? <Check size={16} className="mt-0.5 shrink-0 text-[var(--ui-brand)]" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Régua de intensidade: cinco passos numa linha, e a explicação do passo escolhido embaixo. */
export function LevelScale<T extends string>({ label, hint, steps, value, onChange }: {
  label: string; hint?: ReactNode; steps: { value: T; label: string; description: string }[]; value: T; onChange: (value: T) => void;
}) {
  const index = Math.max(0, steps.findIndex(step => step.value === value));
  return (
    <div className="py-3.5">
      <div className="text-[15px] font-bold leading-tight text-[var(--ui-text)]">{label}</div>
      {hint ? <div className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{hint}</div> : null}
      <div role="radiogroup" aria-label={label} className="mt-2.5 grid grid-cols-5 gap-1 rounded-lg bg-[var(--ui-panel-inset)] p-1">
        {steps.map((step, i) => (
          <button key={step.value} type="button" role="radio" aria-checked={i === index} onClick={() => onChange(step.value)}
            className={cn('min-h-11 rounded-xl px-0.5 text-[12px] font-bold leading-tight transition-colors sm:text-[13px]',
              i === index ? 'bg-[var(--ui-brand)] text-[var(--ui-brand-ink)]' : 'text-[var(--ui-text-muted)]')}>
            {step.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12.5px] leading-snug text-[var(--ui-text-soft)]" aria-live="polite">{steps[index].description}</p>
    </div>
  );
}

/** Cartão que liga e desliga um item, com a arte dele (característica, formação, técnico, raridade). */
export function ToggleCard({ on, onToggle, art, title, detail, compact = false, locked }: {
  on: boolean; onToggle: () => void; art: ReactNode; title: string; detail?: ReactNode; compact?: boolean;
  /** Motivo de a opção não valer agora: trava o cartão e o mostra no lugar do detalhe. */
  locked?: string;
}) {
  return (
    <button type="button" aria-pressed={on && !locked} onClick={onToggle} disabled={!!locked}
      className={cn('relative flex items-center gap-3 rounded-xl border p-2.5 text-left transition-[border-color,background,opacity]',
        compact ? 'min-h-12' : 'min-h-[4rem]', locked ? 'cursor-not-allowed border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] opacity-45' : on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] opacity-60')}>
      <span className="grid size-10 shrink-0 place-items-center">{art}</span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[13.5px] font-bold leading-tight text-[var(--ui-text)]', !compact && 'truncate')}>{title}</span>
        {locked || detail ? <span className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--ui-text-muted)]">{locked ?? detail}</span> : null}
      </span>
      <span aria-hidden="true" className={cn('grid size-5 shrink-0 place-items-center rounded-full border', on ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)] text-[var(--ui-brand-ink)]' : 'border-[var(--ui-line-strong)]')}>
        {on ? <Check size={12} strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

/** Lista de itens marcáveis com busca, para filtros longos (países, clubes). Vazio quer dizer "todos". */
export function FilterPicker({ label, emptyHint, countHint, clearLabel, items, selected, onToggle, onClear, onDraw, drawMin = 1 }: {
  label: string; emptyHint: string; countHint: (count: number) => string; clearLabel: string;
  items: { id: string; title: string; detail?: string; art: ReactNode }[]; selected: string[]; onToggle: (id: string) => void; onClear: () => void;
  /** Sorteia essa quantidade de itens como a seleção. */ onDraw?: (count: number) => void;
  /** Menor quantidade que o sorteio aceita (o mínimo que a regra exige). */ drawMin?: number;
}) {
  const [query, setQuery] = useState('');
  const q = foldText(query.trim());
  const shown = selectedFirst(q ? items.filter(item => foldText(item.title).includes(q)) : items, item => selected.includes(item.id));
  return (
    <div className="py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[15px] font-bold text-[var(--ui-text)]">{label}</div>
          <div className="mt-0.5 text-[12.5px] text-[var(--ui-text-muted)]">{selected.length === 0 ? emptyHint : countHint(selected.length)}</div>
        </div>
        {selected.length > 0 ? <MiniButton onClick={onClear}>{clearLabel}</MiniButton> : null}
      </div>
      {onDraw ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] text-[var(--ui-text-muted)]">Ou sorteie quantos entram</span>
          <DrawControl label={label.toLowerCase()} min={drawMin} max={items.length} initial={5} onDraw={onDraw} />
        </div>
      ) : null}
      <label className="relative mt-3 block">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]" />
        <Input value={query} onChange={event => setQuery(event.target.value)} placeholder={`Buscar em ${label.toLowerCase()}`} aria-label={`Buscar em ${label.toLowerCase()}`} className="w-full pl-9" />
      </label>
      <div className="mt-3 grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2" role="group" aria-label={label}>
        {shown.map(item => (
          <ToggleCard key={item.id} on={selected.includes(item.id)} title={item.title} detail={item.detail} compact art={item.art} onToggle={() => onToggle(item.id)} />
        ))}
      </div>
      {shown.length === 0 ? <p className="mt-3 text-[13px] text-[var(--ui-text-muted)]">Nada com esse nome.</p> : null}
    </div>
  );
}

/** Liga ou desliga um assunto inteiro, com a explicação do que muda. */
export function SwitchRow({ label, hint, art, checked, onChange }: { label: string; hint?: ReactNode; art?: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <RuleRow label={label} hint={hint} art={art}>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className="group grid min-h-11 min-w-14 shrink-0 cursor-pointer place-items-center self-start rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand)] sm:self-auto">
        <span className={cn('relative h-8 w-14 rounded-full border transition-colors', checked ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)]' : 'border-[var(--ui-line-strong)] bg-[var(--ui-surface-3)]')}>
          <span className={cn('absolute top-1/2 size-6 -translate-y-1/2 rounded-full bg-[var(--ui-text)] transition-[left] motion-reduce:transition-none', checked ? 'left-[calc(100%-1.75rem)]' : 'left-1')} />
        </span>
      </button>
    </RuleRow>
  );
}

/** Moldura de uma mesa: arte, nome, explicação e o "Restaurar" quando algo foi alterado. */
/** No lugar de um controle que não vale com as outras regras: diz o que é e por que sumiu, sem deixar o jogador procurando. */
export function LockedRow({ label, reason }: { label: string; reason: string }) {
  return (
    <div className="flex items-start gap-3 py-3.5 opacity-80">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ui-panel-inset)]"><Lock size={16} className="text-[var(--ui-text-faint)]" aria-hidden="true" /></span>
      <div className="min-w-0">
        <div className="text-[15px] font-bold leading-tight text-[var(--ui-text-soft)]">{label}</div>
        <div className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{reason}</div>
      </div>
    </div>
  );
}

export interface PanelIssue { kind: 'error' | 'warning'; message: string }

export function RulePanel({ title, description, art, changed, onReset, issues = [], children }: { title: string; description?: string; art?: ReactNode; changed: boolean; onReset: () => void; /** Erros e avisos desta mesa, mostrados no topo dela. */ issues?: PanelIssue[]; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
      <header className="flex items-start gap-3 border-b border-[var(--ui-line-subtle)] px-4 py-3.5">
        {art ? <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--ui-panel-inset)]">{art}</span> : null}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[24px] uppercase leading-[1.1] tracking-caps text-[var(--ui-text)]">{title}</h2>
          {description ? <p className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{description}</p> : null}
          {changed ? (
            <button type="button" onClick={onReset} className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] px-3 text-[12px] font-bold text-[var(--ui-text-soft)] transition-colors enabled:active:bg-[var(--ui-brand-soft)]">
              Voltar ao padrão
            </button>
          ) : null}
        </div>
      </header>
      {issues.length > 0 ? (
        <div className="flex flex-col gap-2 border-b border-[var(--ui-line-subtle)] p-3">
          {issues.map(issue => (
            <div key={issue.kind + issue.message} role={issue.kind === 'error' ? 'alert' : 'status'}
              className={cn('flex gap-2 rounded-xl border p-3 text-[13px] leading-snug text-[var(--ui-text)]', issue.kind === 'error' ? 'border-[var(--ui-danger-line)] bg-[var(--ui-danger-soft)]' : 'border-[var(--ui-warning-line)] bg-[var(--ui-warning-soft)]')}>
              {issue.kind === 'error' ? <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--ui-danger)]" aria-hidden="true" /> : <Info size={16} className="mt-0.5 shrink-0 text-[var(--ui-warning)]" aria-hidden="true" />}
              {issue.message}
            </div>
          ))}
        </div>
      ) : null}
      <div className="divide-y divide-[var(--ui-line-subtle)] px-4">{children}</div>
    </section>
  );
}

/** Nível de 1 a 5 em cinco pontos tocáveis. Níveis fora de `min` e `max` aparecem apagados e não respondem. */
export function LevelPicker({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-black uppercase tracking-wide-caps text-[var(--ui-text-faint)]">{label}</div>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map(level => {
          const allowed = level >= min && level <= max;
          return (
            <button key={level} type="button" role="radio" aria-checked={level === value} aria-label={`${label} nível ${level}`} disabled={!allowed} onClick={() => onChange(level)}
              className={cn('min-h-11 rounded-lg border font-display text-[18px] leading-none tabular-nums transition-colors disabled:opacity-25',
                level === value ? 'border-[var(--ui-brand)] bg-[var(--ui-brand)] text-[var(--ui-brand-ink)]' : level < value ? 'border-[var(--ui-brand)]/40 bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)]')}>
              {level}
            </button>
          );
        })}
      </div>
    </div>
  );
}
