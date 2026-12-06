// UCL Immortals — cartas Únicas cujas molduras de nível (★2 a ★5) são vendidas em conjunto na Loja de um evento principal.
// Quem não comprou o conjunto vê a moldura padrão. Uma carta de temporada (Lampard, Haaland) não está aqui: a moldura vem com a carta.
import { GALA_MAIN_EVENT, PANTEAO_MAIN_EVENT } from './mainEvents';

export interface CardFrameSet {
  /** Evento principal que vende o conjunto. */
  eventId: string;
  /** Item da loja desse evento (guardado em main_event_items). */
  itemId: string;
}

export const KANE_FRAME_SET: CardFrameSet = { eventId: GALA_MAIN_EVENT.id, itemId: 'kane-card-frame-set' };
/** Um conjunto só para as duas Únicas do Panteão (Mbappé e Maradona), que dividem o mesmo molde. */
export const OLIMPO_FRAME_SET: CardFrameSet = { eventId: PANTEAO_MAIN_EVENT.id, itemId: 'olimpo-card-frame-set' };

export const CARD_FRAME_SET_BY_CARD: Readonly<Record<string, CardFrameSet>> = {
  kane_ballon_dor_2026_unico: KANE_FRAME_SET,
  mbappe_olimpo_unico: OLIMPO_FRAME_SET,
  maradona_olimpo_unico: OLIMPO_FRAME_SET,
};

/** O conjunto de molduras que a carta precisa ter comprado, ou undefined se a moldura dela não é vendida. */
export const cardFrameSetFor = (cardId: string | undefined): CardFrameSet | undefined => (cardId ? CARD_FRAME_SET_BY_CARD[cardId] : undefined);
