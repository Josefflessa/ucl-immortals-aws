import type { Rarity } from './gameData';

/** Main-event content lives in one catalogue so new campaigns reuse the same wallet, shop and banner flow. */
export const MAIN_EVENTS = [
  {
    id: 'gala-ballon-dor-2026',
    name: 'Bola de Ouro',
    description: 'Marque gols em competições elegíveis para ganhar Prestígio, escolher itens na Loja da Bola de Ouro e tentar conquistar Harry Kane no banner exclusivo.',
    summary: 'Marque gols e junte Prestígio para escolher itens na loja do evento ou tentar conquistar Harry Kane no banner exclusivo.',
    heroImage: '/cards/kane_ballon_dor_2026_bg.webp',
    homeCardImage: '/profile-covers/gala-2026.webp',
    startsAt: Date.parse('2026-11-04T19:10:58.000Z'),
    endsAt: Date.parse('2026-11-25T19:10:58.000Z'),
    currency: { name: 'Prestígio da Bola de Ouro', shortName: 'Prestígio', pluralName: 'Prestígios', icon: '/events/gala-prestigio.webp' },
    activity: { modes: ['solo', 'online'], difficultyIds: ['legendary', 'immortal'], kind: 'goals', pointsPerGoal: 1 },
    banner: {
      featuredCardId: 'kane_ballon_dor_2026_unico',
      featuredName: 'Harry Kane',
      featuredLabel: 'Harry Kane · Bola de Ouro',
      featuredDetails: 'São necessárias 10 cópias no total para chegar ao nível ★5. O conjunto temático de molduras é comprado separadamente; até adquiri-lo, Kane usa a moldura padrão.',
      price: 20,
      pityLimit: 40,
      rarityOdds: { bronze: 34, silver: 30, gold: 20, legendary: 10, immortal: 4, unique: 2 } satisfies Record<Rarity, number>,
    },
    storeItems: {
      'bodoni-name': { name: 'Fonte Bodoni', price: 240, preview: 'name', kind: 'name-style', cosmeticKey: 'gala-bodoni' },
      'gala-avatar-frame': { name: 'Moldura de perfil Bola de Ouro', price: 600, preview: 'avatar', previewAsset: '/frames/gala-avatar-frame.webp', kind: 'avatar-frame', cosmeticKey: 'gala-avatar-frame' },
      'gala-profile-cover': { name: 'Fundo de perfil Bola de Ouro', price: 900, preview: 'cover', previewAsset: '/profile-covers/gala-2026.webp', kind: 'profile-cover', cosmeticKey: 'gala-profile-cover' },
      'kane-card-frame-set': { name: 'Conjunto de molduras do Kane', price: 1200, preview: 'card-frames', previewAsset: '/cards/kane-gala', kind: 'card-frame-set' },
    },
  },
] as const;

export type MainEventDefinition = (typeof MAIN_EVENTS)[number];
export type MainEventId = MainEventDefinition['id'];
export const GALA_MAIN_EVENT = MAIN_EVENTS[0];
export const MAIN_EVENT_BY_ID = new Map<string, MainEventDefinition>(MAIN_EVENTS.map(event => [event.id, event]));

export function mainEventStatus(event: Pick<MainEventDefinition, 'startsAt' | 'endsAt'>, now = Date.now()): 'upcoming' | 'active' | 'ended' {
  return now < event.startsAt ? 'upcoming' : now < event.endsAt ? 'active' : 'ended';
}
