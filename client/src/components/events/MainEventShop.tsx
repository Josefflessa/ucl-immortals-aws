// UCL Immortals — Loja de um evento principal, com a lista de itens e a prévia na mesma tela: tocar num item troca a prévia ao lado (no PC) ou
// logo abaixo da grade (no celular), com o preço e o botão de comprar. Serve as campanhas de gols e a do Panteão.
import { useState, type ReactNode } from 'react';
import { Check, Eye } from 'lucide-react';
import type { PassReward } from '@shared/game/seasonPass';
import type { MainEventStoreItem } from '@shared/game/mainEvents';
import { amuletByKey } from '@shared/game/amulets';
import { framePlacementByDir } from '../game/AlbumLevelFrame';
import StyledName from '../account/StyledName';
import PassRewardPreview from '../season/PassRewardPreview';
import { COSMETIC_KIND_LABEL } from '../season/PassRewardArt';
import { PitchPreview } from '../game/pitch/LivePitch';
import { pitchThemeFor } from '../game/pitch/pitchThemes';
import { Badge, Button, IconButton, Panel } from '../../design-system';

export type ShopItem = { id: string } & MainEventStoreItem;

interface Props {
  items: readonly ShopItem[];
  owned: ReadonlySet<string>;
  balance: number;
  active: boolean;
  busyId: string | null;
  featuredName: string;
  currency: (amount: number) => ReactNode;
  /** Ícone da moeda do evento, mostrado ao lado do preço de cada item da grade. */
  coinIcon: string;
  onPurchase: (itemId: string) => void;
}

/** A arte do item, grande (detalhe) ou em miniatura (grade). */
function ItemArt({ item, featuredName, thumb }: { item: ShopItem; featuredName: string; thumb: boolean }) {
  if (item.preview === 'name' && 'cosmeticKey' in item) {
    return thumb
      ? <StyledName name="Nome" styleKey={item.cosmeticKey} size="sm" className="text-lg" />
      : <StyledName name={featuredName} styleKey={item.cosmeticKey} className="font-shop-preview event-name-preview max-w-[90%]" />;
  }
  if (item.preview === 'reaction' && 'cosmeticKey' in item) return <img src={`/reactions/${item.cosmeticKey}.webp`} alt={thumb ? '' : `Prévia: ${item.name}`} draggable={false} className={thumb ? 'h-16 w-auto object-contain' : 'h-28 w-auto object-contain sm:h-44'} />;
  if (item.preview === 'pitch' && 'cosmeticKey' in item) return <span className="flex size-full items-center justify-center overflow-hidden"><PitchPreview theme={pitchThemeFor(item.cosmeticKey)} className="!w-auto h-full max-w-full" /></span>;
  if (item.preview === 'card-frames' && 'previewAsset' in item) {
    const levels = thumb ? ([5] as const) : ([2, 3, 4, 5] as const);
    return (
      <div role="img" aria-label="Molduras da carta nos níveis 2 a 5" className="flex h-full items-center justify-center gap-4 py-3">
        {levels.map(level => {
          const p = framePlacementByDir(item.previewAsset, level);
          return (
            <span key={level} className={`relative block ${thumb ? 'w-9' : 'w-14 sm:w-[4.5rem]'}`} style={{ aspectRatio: '200 / 324' }}>
              <img src={`${item.previewAsset}/album-level-${level}.webp`} alt="" className="absolute max-w-none" style={{ left: `${-p.left * 100}%`, top: `${-p.top * 100}%`, width: `${p.width * 100}%`, height: `${p.height * 100}%` }} />
            </span>
          );
        })}
      </div>
    );
  }
  if ('previewAsset' in item) {
    const cover = item.preview === 'cover';
    return <img src={item.previewAsset} alt={thumb ? '' : `Prévia: ${item.name}`} className={cover ? 'size-full object-cover' : thumb ? 'size-12 object-contain' : 'size-28 object-contain sm:size-32'} />;
  }
  return null;
}

const STAGE = 'relative flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,rgba(218,176,83,.15),transparent_58%),linear-gradient(110deg,var(--ui-surface-2),var(--ui-surface-inset)_65%)]';

type CosmeticTarget = Extract<PassReward, { kind: 'cosmetic' }>;
const PREVIEWABLE = new Set(['name-style', 'avatar-frame', 'profile-cover', 'pitch', 'reaction']);
/** O cosmético do item da loja, quando dá para vê-lo em tela cheia (amuletos e conjuntos de moldura da carta não). */
const previewTarget = (item: ShopItem): CosmeticTarget | null => (
  'cosmeticKey' in item && PREVIEWABLE.has(item.kind) ? { kind: 'cosmetic', cosmetic: item.kind as CosmeticTarget['cosmetic'], key: item.cosmeticKey } : null
);

export default function MainEventShop({ items, owned, balance, active, busyId, featuredName, currency, coinIcon, onPurchase }: Props) {
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? '');
  const [preview, setPreview] = useState<CosmeticTarget | null>(null);
  const selected = items.find(item => item.id === selectedId) ?? items[0];
  if (!selected) return null;
  const isOwned = (item: ShopItem) => item.kind !== 'amulet' && owned.has(item.id);
  const description = selected.kind === 'amulet' && 'amuletKey' in selected && amuletByKey(selected.amuletKey)
    ? amuletByKey(selected.amuletKey)!.effectText
    : 'blurb' in selected ? selected.blurb : '';
  const selectedOwned = isOwned(selected);
  const selectedPreview = previewTarget(selected);
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <ul aria-label="Itens da loja" className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 lg:order-last lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0 lg:pb-0 xl:grid-cols-4">
        {items.map(item => {
          const isSelected = item.id === selected.id;
          const have = isOwned(item);
          return (
            <li key={item.id} className="w-28 min-w-0 shrink-0 snap-start sm:w-32 lg:w-auto">
              <button type="button" aria-pressed={isSelected} aria-label={`${item.name}, ${item.price} ${have ? 'obtido' : ''}`} onClick={() => setSelectedId(item.id)}
                className={`flex h-full w-full min-w-0 flex-col overflow-hidden rounded-(--ui-radius-md) border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand-strong)] ${isSelected ? 'border-[var(--ui-brand-strong)] bg-[var(--ui-surface-2)]' : 'border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] hover:bg-[var(--ui-surface-2)]'}`}
                style={isSelected ? { boxShadow: '0 0 0 1px var(--ui-brand-strong)' } : undefined}>
                <span className={`${STAGE} h-20`}><ItemArt item={item} featuredName={featuredName} thumb /></span>
                <span className="flex min-w-0 flex-1 flex-col gap-1 px-2 py-2">
                  <span className="line-clamp-3 min-h-12 text-caption font-semibold leading-ui-tight text-[var(--ui-text-soft)]">{item.name}</span>
                  {have ? <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-caps text-[var(--ui-success)]"><Check size={11} aria-hidden="true" />Obtido</span>
                    : <span className="inline-flex items-center gap-1 font-game text-caption font-bold tabular-nums text-[var(--ui-brand-strong)]"><img src={coinIcon} alt="" aria-hidden="true" className="size-4 object-contain" draggable={false} />{item.price.toLocaleString('pt-BR')}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Panel aria-label={`Prévia: ${selected.name}`} aria-live="polite" className="overflow-hidden p-0 lg:sticky lg:top-4">
        <div className={`${STAGE} h-32 border-b border-[var(--ui-line-subtle)] sm:h-52 ${selected.preview === 'cover' ? 'sm:h-56' : ''}`}>
          <ItemArt item={selected} featuredName={featuredName} thumb={false} />
          {selectedPreview ? <IconButton label="Ver em tela maior" size="small" className="absolute right-2 top-2" onClick={() => setPreview(selectedPreview)}><Eye size={16} aria-hidden="true" /></IconButton> : null}
        </div>
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-display text-title-sm uppercase leading-ui-tight tracking-caps">{selected.name}</h4>
            {selectedOwned ? <Badge tone="success" className="shrink-0"><Check size={12} aria-hidden="true" className="mr-1" />Obtido</Badge> : null}
          </div>
          {description ? <p className="text-body-sm leading-ui-normal text-[var(--ui-text-soft)]">{description}</p> : null}
          <div className="flex items-center justify-between gap-3 border-t border-[var(--ui-line-subtle)] pt-3">
            {selectedOwned ? <span className="text-caption font-semibold text-[var(--ui-success)]">Já faz parte da sua coleção</span> : <span>{currency(selected.price)}</span>}
            <Button type="button" intent={selectedOwned ? 'ghost' : 'secondary'} disabled={selectedOwned || !active || busyId !== null || balance < selected.price} loading={busyId === selected.id} onClick={() => onPurchase(selected.id)}>
              {selectedOwned ? 'Obtido' : !active ? 'Em breve' : balance < selected.price ? 'Saldo insuficiente' : 'Comprar'}
            </Button>
          </div>
        </div>
      </Panel>
      <PassRewardPreview reward={preview} subtitle={preview ? <span>{COSMETIC_KIND_LABEL[preview.cosmetic]} · Loja do evento</span> : undefined} onClose={() => setPreview(null)} />
    </div>
  );
}
