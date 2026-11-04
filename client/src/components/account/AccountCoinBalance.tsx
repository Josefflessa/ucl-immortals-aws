import { Coins } from 'lucide-react';
import { cn } from '../../lib/utils';

function compactCoins(value: number): string {
  const units: Array<{ limit: number; divisor: number; suffix: string }> = [
    { limit: 1_000_000_000_000, divisor: 1_000_000_000_000, suffix: ' tri' },
    { limit: 1_000_000_000, divisor: 1_000_000_000, suffix: ' bi' },
    { limit: 1_000_000, divisor: 1_000_000, suffix: ' mi' },
  ];
  const unit = units.find(candidate => value >= candidate.limit);
  if (!unit) return value.toLocaleString('pt-BR');
  const scaled = value / unit.divisor;
  const digits = scaled >= 100 || Number.isInteger(scaled) ? 0 : 1;
  return `${scaled.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: 0 })}${unit.suffix}`;
}

/** The account coin pill shared by the home header and the store heading. */
export default function AccountCoinBalance({ value, onClick, className }: {
  value: number | null;
  onClick?: () => void;
  className?: string;
}) {
  const label = value === null ? 'Saldo de moedas carregando' : `Saldo: ${value.toLocaleString('pt-BR')} moedas`;
  const content = <>
    <Coins size={18} aria-hidden="true" />
    <strong className="max-w-[6.5rem] truncate font-[family-name:var(--font-display)] text-[1.15rem] font-normal leading-none tabular-nums tracking-caps sm:max-w-[8rem] sm:text-[1.2rem]">
      {value === null ? '—' : compactCoins(value)}
    </strong>
  </>;
  const style = cn('inline-flex h-10 shrink-0 items-center gap-1.5 rounded-(--ui-radius-md) border border-transparent bg-[var(--ui-surface-2)] px-2.5 text-[var(--ui-brand-strong)] sm:h-11 sm:gap-2 sm:px-3 xl:h-10 xl:px-3', className);

  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      disabled={value === null}
      aria-label={value === null ? label : `${label}. Abrir loja`}
      title={value === null ? 'Carregando saldo' : `${value.toLocaleString('pt-BR')} moedas`}
      className={cn(style, 'transition-colors hover:border-[var(--ui-brand-line)] disabled:opacity-60')}
    >{content}</button>
  ) : (
    <span role="status" aria-label={label} className={style}>{content}</span>
  );
}
