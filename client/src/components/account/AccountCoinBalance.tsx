import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ObjIcon } from '../../design-system';
import { cn } from '../../lib/utils';
import { useCountTo } from '../motion/useCountTo';
import './accountCoinBalance.css';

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

/**
 * The account coin plate shared by the home header and the store heading: the coin object and the balance on a steel
 * plate. With `bonus` (the weekend coin bonus) a gold ×2 tag sits INSIDE the plate, at its end, and opens the
 * explanation; it is hidden from `xl`, where the header already shows the wide bonus banner. The plate is a container
 * with two buttons (balance and ×2), never a button inside a button.
 */
export default function AccountCoinBalance({ value, onClick, className, bonus, unit = 'moedas', icon, compact }: {
  value: number | null;
  /** What the number counts: the account's coins, or a competition's credits (the same plate, no shop link). */
  unit?: 'moedas' | 'créditos';
  /** Replaces the account coin object (the competition's credits use their own chip). */
  icon?: ReactNode;
  /** A slimmer plate for a busy bar. */
  compact?: boolean;
  onClick?: () => void;
  className?: string;
  bonus?: { onOpen: () => void };
}) {
  const label = value === null ? `Saldo de ${unit} carregando` : `Saldo: ${value.toLocaleString('pt-BR')} ${unit}`;
  const counted = useCountTo(value);
  // A diferença nasce na placa: o ganho sobe até ela, o gasto sai dela. Só nas moedas da conta, e nunca na primeira leitura do saldo.
  const previous = useRef(value);
  const [delta, setDelta] = useState<{ id: number; amount: number } | null>(null);
  useEffect(() => {
    if (unit === 'moedas' && value !== null && previous.current !== null && value !== previous.current) setDelta({ id: Date.now(), amount: value - previous.current });
    previous.current = value;
  }, [value, unit]);
  const content = <>
    {icon ?? <ObjIcon name="moeda" size={26} />}
    <strong className="ui-coins__value">{counted === null ? '—' : compactCoins(counted)}</strong>
  </>;

  return (
    <span className={cn('ui-plaque ui-plaque--slant ui-coins', bonus && 'ui-coins--bonus', compact && 'ui-coins--compact', className)}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          disabled={value === null}
          aria-label={value === null ? label : `${label}. Abrir loja`}
          title={value === null ? 'Carregando saldo' : `${value.toLocaleString('pt-BR')} ${unit}`}
          className="ui-coins__main disabled:opacity-60"
        >{content}</button>
      ) : (
        <span role="status" aria-live="polite" aria-label={label} className="ui-coins__main">{content}</span>
      )}
      {delta ? <span key={delta.id} aria-hidden="true" className="ui-coins__delta" data-sign={delta.amount > 0 ? '+' : '-'} onAnimationEnd={() => setDelta(null)}>{delta.amount > 0 ? '+' : '−'}{compactCoins(Math.abs(delta.amount))}</span> : null}
      {bonus ? (
        <button type="button" onClick={bonus.onOpen} aria-label="Bônus de fim de semana ativo: moedas em dobro. Toque para saber mais" className="ui-coins__x xl:hidden">×2</button>
      ) : null}
    </span>
  );
}

/** The weekend rewards bonus (envelope and pack ×2): the same steel plate as the coin balance, with the pack and a gold ×2. */
export function WeekendRewardTag({ onOpen, className }: { onOpen: () => void; className?: string }) {
  return (
    <span className={cn('ui-plaque ui-plaque--slant ui-coins ml-1.5', className)}>
      <button type="button" onClick={onOpen} aria-label="Bônus de fim de semana ativo: recompensa em dobro. Toque para saber mais" className="ui-coins__main">
        <ObjIcon name="pacote" size={26} />
        <strong className="ui-coins__value text-[var(--ui-brand-strong)]">×2</strong>
      </button>
    </span>
  );
}
