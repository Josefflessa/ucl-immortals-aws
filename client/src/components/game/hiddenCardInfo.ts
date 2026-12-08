// Informações da carta escondidas durante a montagem do elenco (regra do Modo Personalizado). A tela da fase
// de montagem fornece a lista; a carta e as listas de escolhas leem daqui e a revisão do elenco já mostra tudo.
import { createContext, useContext } from 'react';
import type { CardInfoKey } from '@shared/game/ruleset';

const NONE: ReadonlySet<CardInfoKey> = new Set();
export const HiddenCardInfoContext = createContext<ReadonlySet<CardInfoKey>>(NONE);
export const useHiddenCardInfo = () => useContext(HiddenCardInfoContext);
/** Raridade usada no lugar da verdadeira quando ela está escondida: um visual neutro, sem cor nem textura de raridade. */
export const HIDDEN_RARITY = 'hidden';
