import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { WeekendBonusKind } from '@shared/game/competitionRanking';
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
 * plate. With `bonus` (the weekend bonus, coins or rewards) a small gold ×2 badge hangs off the plate's bottom-right
 * corner, with the coin or the pack icon, and opens the explanation. It takes no layout space (the plate is clipped, so
 * the badge sits beside it, in a wrapper). The plate is a container with two buttons (balance and ×2), never a button
 * inside a button.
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
  bonus?: { kind: WeekendBonusKind; onOpen: () => void };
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

  const plate = (
    <span className={cn('ui-plaque ui-plaque--slant ui-coins', compact && 'ui-coins--compact', !bonus && className)}>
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
    </span>
  );
  if (!bonus) return plate;
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      {plate}
      <button type="button" onClick={bonus.onOpen} aria-label={`Bônus de fim de semana ativo: ${bonus.kind === 'coins' ? 'moedas' : 'recompensa'} em dobro. Toque para saber mais`} className="ui-coins__x">
        <ObjIcon name={bonus.kind === 'coins' ? 'moeda' : 'pacote'} size={15} />
        <span>×2</span>
      </button>
    </span>
  );
}
