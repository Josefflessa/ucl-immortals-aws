// UCL Immortals — pieces every shop item flow shares: the top strip (balance/cost), the bill of
// the review step and the footer row. Styles in shopFlow.css.
import type { ReactNode } from 'react';
import { StatusBanner } from '../../design-system';
import CoinIcon from './CoinIcon';
import './shopFlow.css';

export function ShopWallet({ points, cost }: { points: number; cost?: number | null }) {
  return (
    <div className="shop-flow__wallet" aria-label={`Saldo: ${points} créditos.${cost != null ? ` Custo: ${cost} créditos.` : ''}`}>
      <span><span className="shop-flow__wallet-label">Saldo</span> <CoinIcon />{points}</span>
      {cost != null ? <span className="shop-flow__wallet-cost"><span className="shop-flow__wallet-label">Custo</span> <CoinIcon />{cost}</span> : null}
    </div>
  );
}

/** The modal's sticky strip: balance and, when there is one, the cost. No step indicator (user's call, 2026-10-31). */
export function ShopTop({ points, cost }: { points: number; cost?: number | null }) {
  return (
    <div className="shop-flow__top">
      <ShopWallet points={points} cost={cost} />
    </div>
  );
}

/** Cost (or, with `gain`, what you receive), current balance and balance after; warns when the
 *  balance does not cover a cost. */
export function ShopBill({ points, cost = 0, gain }: { points: number; cost?: number; gain?: number }) {
  const after = gain != null ? points + gain : points - cost;
  return (
    <div className="shop-flow__bill-wrap">
      <dl className="shop-flow__bill">
        {gain != null
          ? <div><dt>Você recebe</dt><dd className="shop-flow__gain">+<CoinIcon />{gain}</dd></div>
          : <div><dt>Custo</dt><dd><CoinIcon />{cost}</dd></div>}
        <div><dt>Saldo atual</dt><dd><CoinIcon />{points}</dd></div>
        <div data-negative={after < 0 || undefined}><dt>Saldo depois</dt><dd><CoinIcon />{after}</dd></div>
      </dl>
      {after < 0 ? <StatusBanner tone="danger" title="Créditos insuficientes">Faltam {cost - points} créditos.</StatusBanner> : null}
    </div>
  );
}

/** Footer row: back on the left of the main action (stacked full-width on phones). */
export function ShopActions({ children }: { children: ReactNode }) {
  return <div className="shop-flow__actions">{children}</div>;
}
