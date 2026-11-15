// UCL Immortals — the game's credit chip: its own object art (the account coin has a ball, credits are plain chips).

import { Fragment, type ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { ObjIcon } from '../../design-system';

export default function CoinIcon({ size = 16, className }: { size?: number; className?: string }) {
  return <ObjIcon name="credito" size={size} className={cn('mr-[0.25em] inline-block align-[-0.2em] in-[.shop-flow__deal-tag]:mr-0', className)} />;
}

/** Renders a plain message, swapping every 💰 for the coin icon. */
export function withCoins(text: string, size?: number): ReactNode {
  const parts = text.split('💰');
  return parts.map((part, index) => (
    <Fragment key={index}>{index > 0 && <CoinIcon size={size} />}{index > 0 ? part.replace(/^ /, '') : part}</Fragment>
  ));
}
