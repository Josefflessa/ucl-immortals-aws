// UCL Immortals — the account inventory's item types (docs/design/features/inventario-da-conta.md).
// Stackable items live in `user_inventory` (item key + quantity). Packs and envelopes come from the
// album rules; every other item (currencies, materials, consumables, from any source) is declared here.
import { ALBUM_TIER_META, parseItemKey, type AlbumItemKey } from './album';

export type InventoryItemKind = 'pack' | 'envelope' | 'currency' | 'material' | 'consumable';

export interface InventoryItemDef {
  /** `pack:<tier>`, `envelope:<tier>`, or `<kind>:<id>` for the other kinds. */
  key: string;
  kind: InventoryItemKind;
  name: string;
  description: string;
  /** Accent for the item's art and quantity badge. */
  color: string;
  /** Where it comes from, for the item's description (an event, the store, a season...). */
  source?: string;
  /** Last moment (ms) the item can be used. It stays in the inventory afterwards. */
  validUntil?: number;
}

/** Items that are not packs or envelopes. None exist yet: add an entry together with what grants and uses it. */
export const INVENTORY_ITEMS: readonly InventoryItemDef[] = [];

const ITEM_BY_KEY = new Map(INVENTORY_ITEMS.map(item => [item.key, item]));

/** The definition of an inventory item key, or null for an unknown one (never shown or granted). */
export function inventoryItem(key: string): InventoryItemDef | null {
  const pack = parseItemKey(key);
  if (pack) {
    const tier = ALBUM_TIER_META[pack.tier];
    return pack.kind === 'pack'
      ? { key, kind: 'pack', name: `Pacote ${tier.label}`, description: '5 cartas para o Álbum.', color: tier.color }
      : { key, kind: 'envelope', name: `Envelope ${tier.label}`, description: '2 cartas para o Álbum.', color: tier.color };
  }
  return ITEM_BY_KEY.get(key) ?? null;
}

export function isInventoryItemKey(key: string): boolean {
  return inventoryItem(key) !== null;
}

/** Packs and envelopes are opened; the other kinds are spent where they are used. */
export function isOpenableItem(key: string): key is AlbumItemKey {
  return parseItemKey(key) !== null;
}

/** One stackable item granted together with others (an event reward, for one). */
export interface InventoryGrant {
  key: string;
  quantity: number;
}

/** What the inventory screen marks as "Novo": the items held in larger number than at the last visit. */
export interface InventoryNews {
  items: string[];
}

export function inventoryNewsCount(news: InventoryNews): number {
  return news.items.length;
}
