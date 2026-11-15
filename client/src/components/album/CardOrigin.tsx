// Where a card comes from and how to get it. "Como obter" is only for a card the player does not
// have; for one they have, the origin is a line in the Ficha.
import type { ReactNode } from 'react';
import { ALBUM_TIER_META, TIER_ODDS, type AlbumPackTier } from '@shared/game/album';
import type { Player } from '@shared/game/gameData';
import { exclusiveAvailability, exclusiveOrigin } from './albumData';

/** Pack tiers whose odds can draw this rarity, e.g. "Prata, Ouro e Lendário". */
export function packTiersFor(rarity: string): string {
  const labels = (Object.keys(TIER_ODDS) as AlbumPackTier[])
    .filter(tier => ((TIER_ODDS[tier] as Record<string, number | undefined>)[rarity] ?? 0) > 0)
    .map(tier => ALBUM_TIER_META[tier].label);
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}` : labels[0] ?? '';
}

/** How to get a card the player does not have: from packs (album pages) or the exclusive's own route. */
export function howToGet(card: Player, fromPage: boolean): string {
  return fromPage ? `Pode sair nos pacotes e envelopes ${packTiersFor(card.rarity)}.` : exclusiveAvailability(card.id);
}

/** Where a card the player already has came from, in a few words. Null for a regular page card. */
export function cameFrom(cardId: string): string | null {
  const origin = exclusiveOrigin(cardId);
  if (!origin) return null;
  if (origin.kind === 'mini_event') return origin.choice ? `Veio do mini-evento “${origin.name}”, na opção “${origin.choice}”.` : `Veio do mini-evento “${origin.name}”.`;
  if (origin.kind === 'main_event') return `Veio do evento principal “${origin.name}”.`;
  if (origin.kind === 'season') return `Prêmio de quem terminou a ${origin.name} em 1º lugar no ranking.`;
  if (origin.kind === 'seasonal_banner') return `Veio do ${origin.name}, o banner sazonal da Loja.`;
  return `Veio do ${origin.name} da Loja.`;
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--ui-line-subtle)] p-4">
      <div className="text-sm font-bold text-[var(--ui-text)]">{title}</div>
      <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">{children}</p>
    </section>
  );
}

export default function CardOrigin({ card, fromPage, pageLabel, number }: { card: Player; fromPage: boolean; pageLabel?: string; number?: number | string }) {
  return (
    <div className="space-y-3.5">
      <Box title="Como conseguir">{howToGet(card, fromPage)}</Box>
      {pageLabel !== undefined && number !== undefined ? <Box title="Página do álbum">Nº {number} · {pageLabel}</Box> : null}
    </div>
  );
}
