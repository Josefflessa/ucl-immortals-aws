// UCL Immortals — pitch skins ("Gramado" cosmetic).
// The account owns pitch skins (bought in the shop or won in events) and picks one; the live
// match draws the field with it. The look of each skin lives on the client
// (client/src/components/game/pitch/pitchThemes.ts, same keys); this file is what the server
// needs to sell, grant and validate them.

export interface PitchSkin {
  key: string;
  name: string;
  /** Account coins to buy it in the shop. Absent for event rewards. */
  shopPrice?: number;
  /** Earned only in an event; says which. */
  eventOnly?: string;
}

/** The default pitch: every account has it, it is never bought or stored. */
export const DEFAULT_PITCH_KEY = 'classic';

export const PITCH_SKINS: readonly PitchSkin[] = [
  { key: 'winter', name: 'Inverno', shopPrice: 500 },
  { key: 'varzea', name: 'Várzea', shopPrice: 500 },
  { key: 'beach', name: 'Praia', shopPrice: 500 },
  { key: 'rain', name: 'Chuva', shopPrice: 500 },
  { key: 'champions-night', name: 'Noite de Champions', eventOnly: 'Prêmio do evento Noite de Champions' },
  { key: 'immortal', name: 'Imortal', eventOnly: 'Prêmio do evento Imortal' },
  { key: 'carnival', name: 'Carnaval', eventOnly: 'Prêmio do evento Carnaval' },
  { key: 'halloween', name: 'Halloween', eventOnly: 'Prêmio do evento Halloween' },
  { key: 'valhalla', name: 'Valhalla', eventOnly: 'Passe da Temporada 1, trilha Premium' },
  { key: 'nuvens', name: 'Nuvens do Olimpo', eventOnly: 'Loja do Panteão do Olimpo' },
  { key: 'mare', name: 'Mar de Poseidon', eventOnly: 'Loja do Panteão do Olimpo' },
  { key: 'agora', name: 'Ágora', eventOnly: 'Panteão do Olimpo, 14 selos' },
];

export const PITCH_SKIN_BY_KEY = new Map(PITCH_SKINS.map(skin => [skin.key, skin]));

/** A pitch skin an account can own (the default one is not stored). */
export function isPitchSkinKey(key: unknown): key is string {
  return typeof key === 'string' && PITCH_SKIN_BY_KEY.has(key);
}
