import type { Player } from '@shared/game/gameData';
import { getRarityColor } from '@shared/game/gameData';
import { Clock3 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { Button } from '../../design-system';
import PlayerCard, { playerCardTexture } from '../game/PlayerCard';
import { RARITY_LABEL } from '../album/albumData';
import { CoinAmount, QuantityStepper } from '../album/AlbumPieces';

interface BannerHeroProps {
  bannerNumber: 1 | 2 | 3;
  bannerLabel?: string;
  rotationDate: { date: string; time: string };
  preview: boolean;
  featuredCard?: Player;
  price: number;
  drawCount: number;
  coins: number;
  busy: boolean;
  onDraw: () => void;
  onDrawCountChange: (count: number) => void;
  singleDraw?: boolean;
  currency?: { icon: string; singular: string; plural: string };
  backgroundImage?: string;
  dateLabel?: string;
  previewMessage?: string;
}

export default function BannerHero({ bannerNumber, bannerLabel, rotationDate, preview, featuredCard, price, drawCount, coins, busy, onDraw, onDrawCountChange, singleDraw = false, currency, backgroundImage, dateLabel, previewMessage }: BannerHeroProps) {
  // PC: a carta em destaque usa o espaço que sobra na coluna dela.
  const wide = useMediaQuery('(min-width: 1280px)');
  const rarity = featuredCard?.rarity ?? 'legendary';
  const rarityColor = getRarityColor(rarity);
  const totalPrice = price * drawCount;
  const shortfall = Math.max(0, totalPrice - coins);
  const heroBackgroundImage = backgroundImage ?? (featuredCard ? playerCardTexture(featuredCard) : undefined);
  const unit = (amount: number) => currency ? amount === 1 ? currency.singular : currency.plural : 'moedas';
  const renderPrice = (amount: number, includeCurrencyName = true) => currency ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-game font-bold tabular-nums">
      <img src={currency.icon} alt="" aria-hidden="true" className="size-4 object-contain" />
      {amount.toLocaleString('pt-BR')}{includeCurrencyName ? ` ${unit(amount)}` : ''}
    </span>
  ) : <CoinAmount value={amount} size={13} className="shrink-0 text-inherit" />;

  return (
    <section
      aria-label={bannerLabel ?? `Banner ${bannerNumber}`}
      className="grid min-h-[210px] grid-cols-[minmax(0,1fr)_132px] overflow-hidden rounded-2xl border bg-[var(--ui-surface-1)] sm:grid-cols-[minmax(0,1fr)_160px] xl:min-h-[250px] xl:grid-cols-[minmax(0,1fr)_280px]"
      style={{
        borderColor: `color-mix(in srgb, ${rarityColor} 38%, var(--ui-line-subtle))`,
        backgroundImage: heroBackgroundImage ? `linear-gradient(90deg, rgba(14,10,15,.94) 0%, rgba(14,10,15,.78) 58%, rgba(14,10,15,.48) 100%), url(${heroBackgroundImage})` : undefined,
        backgroundSize: heroBackgroundImage ? 'cover' : undefined,
        backgroundPosition: heroBackgroundImage ? 'center 24%' : undefined,
      }}
    >
      <div className="flex min-w-0 flex-col items-start justify-between gap-3 p-4 sm:p-5 xl:p-7">
        <div className="flex min-w-0 flex-col items-start gap-2">
          <span className="inline-flex items-center gap-1.5 text-micro font-bold uppercase text-[var(--ui-text-soft)]">
            {bannerLabel ?? `Banner ${bannerNumber}`}
          </span>
          <div className="flex min-w-0 items-start gap-2 text-[var(--ui-text-muted)]">
            <Clock3 size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-micro font-semibold uppercase tracking-wide text-[var(--ui-text-faint)]">
                {dateLabel ?? (preview ? 'Disponível a partir de' : 'Próxima troca')}
              </p>
              <p className="mt-0.5 break-words text-xs font-semibold leading-snug">{rotationDate.date}</p>
              {rotationDate.time ? <p className="mt-0.5 text-micro leading-tight text-[var(--ui-text-faint)]">{rotationDate.time}</p> : null}
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-micro font-semibold uppercase text-[var(--ui-text-faint)]">Prêmio em destaque</p>
          <h2 className="mt-1 line-clamp-2 text-balance font-display text-2xl leading-tight text-[var(--ui-text)] sm:text-3xl xl:text-4xl">
            {featuredCard?.shortName ?? 'Cartas especiais'}
          </h2>
          <p className="mt-1 text-xs font-semibold" style={{ color: rarityColor }}>
            {featuredCard ? RARITY_LABEL[rarity] : 'Destaques da rotação'}
          </p>
        </div>

        {preview ? (
          <p className="text-xs font-medium text-[var(--ui-text-soft)]">{previewMessage ?? 'Prévia da próxima rotação'}</p>
        ) : (
          <div className="w-full">
            {!singleDraw ? <div className="mb-2 flex w-full items-center justify-between gap-2">
              <span className="text-micro font-bold uppercase tracking-wide text-[var(--ui-text-faint)]">Sorteios</span>
              <QuantityStepper value={drawCount} onChange={onDrawCountChange} label="sorteios" max={10} canIncrease={coins >= price * (drawCount + 1)} disabled={busy} />
            </div> : null}
            <Button intent="primary" aria-label={`Sortear ${drawCount} ${drawCount === 1 ? 'carta' : 'cartas'} por ${totalPrice.toLocaleString('pt-BR')} ${unit(totalPrice)}`} disabled={busy || coins < totalPrice} onClick={onDraw} className="w-full px-2">
              <span className="flex w-full min-w-0 items-center justify-center gap-2 whitespace-nowrap">
                <span>Sortear</span>
                {renderPrice(totalPrice, false)}
              </span>
            </Button>
            {shortfall > 0 ? (
              <p className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--ui-danger)_45%,transparent)] bg-[var(--ui-danger-soft)] px-2.5 py-1.5 text-micro font-bold text-[var(--ui-danger)]">
                <span className="uppercase tracking-wide">Faltam</span>{renderPrice(shortfall)}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div
        aria-hidden="true"
        className={cn('relative flex items-center justify-center overflow-hidden border-l', preview && 'opacity-75')}
        style={{
          borderColor: `color-mix(in srgb, ${rarityColor} 28%, var(--ui-line-subtle))`,
          backgroundColor: heroBackgroundImage ? 'transparent' : `color-mix(in srgb, ${rarityColor} 9%, var(--ui-surface-2))`,
        }}
      >
        {featuredCard ? (
          <div className="opacity-95">
            <PlayerCard player={featuredCard} lite scale={wide ? 0.78 : 0.55} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
