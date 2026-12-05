// UCL Immortals — cosmetic font styles for the account's display name. The look
// itself lives in the client (components/account/StyledName); this shared list
// is also used by the server to validate unlocks and purchases.

import { ASCENSAO_GODS, ascensaoKey } from './ascensaoCatalog';

export interface NameStyle {
  key: string;
  name: string;
  /** CSS font-family of the style. */
  font: string;
  /** Google Fonts family query, loaded only when the style is on screen. Empty for a self-hosted font (client/src/fonts.css). */
  googleFamily: string;
  /** Present for styles that can be bought with account coins. */
  shopPrice?: number;
}

export const NAME_STYLES: readonly NameStyle[] = [
  { key: 'lendario', name: 'Lendário', font: "'Cinzel Decorative', serif", googleFamily: 'Cinzel+Decorative:wght@900' },
  { key: 'arcade', name: 'Arcade', font: "'Press Start 2P', monospace", googleFamily: 'Press+Start+2P' },
  { key: 'assombrado', name: 'Assombrado', font: "'Creepster', cursive", googleFamily: 'Creepster' },
  { key: 'neon', name: 'Neon', font: "'Bungee Shade', cursive", googleFamily: 'Bungee+Shade' },
  { key: 'pirata', name: 'Pirata', font: "'New Rocker', cursive", googleFamily: 'New+Rocker' },
  // Voz da Arquibancada event.
  { key: 'grafite', name: 'Grafite', font: "'Rubik Spray Paint', display", googleFamily: 'Rubik+Spray+Paint' },
  { key: 'faixa', name: 'Faixa', font: "'Permanent Marker', cursive", googleFamily: 'Permanent+Marker' },
  { key: 'bandeirao', name: 'Bandeirão', font: "'Bungee Inline', display", googleFamily: 'Bungee+Inline' },
  // Era de Ouro event.
  { key: 'retro', name: 'Retrô', font: "'Monoton', display", googleFamily: 'Monoton' },
  { key: 'maquina', name: 'Máquina', font: "'Special Elite', monospace", googleFamily: 'Special+Elite' },
  { key: 'gotico', name: 'Gótico', font: "'UnifrakturMaguntia', serif", googleFamily: 'UnifrakturMaguntia' },
  // Fora da Curva event.
  { key: 'fogo', name: 'Fogo', font: "'Rubik Burned', display", googleFamily: 'Rubik+Burned' },
  { key: 'gelo', name: 'Gelo', font: "'Rubik Moonrocks', display", googleFamily: 'Rubik+Moonrocks' },
  { key: 'glitch', name: 'Glitch', font: "'Rubik Glitch', display", googleFamily: 'Rubik+Glitch' },
  { key: 'tatico', name: 'Tático', font: "'Teko', sans-serif", googleFamily: 'Teko:wght@600;700', shopPrice: 200 },
  { key: 'futurista', name: 'Futurista', font: "'Orbitron', sans-serif", googleFamily: 'Orbitron:wght@600;700', shopPrice: 200 },
  { key: 'estadio', name: 'Estádio', font: "'Saira Stencil One', sans-serif", googleFamily: 'Saira+Stencil+One', shopPrice: 200 },
  { key: 'comando', name: 'Comando', font: "'Black Ops One', display", googleFamily: 'Black+Ops+One', shopPrice: 200 },
  { key: 'assinatura', name: 'Assinatura', font: "'Caveat', cursive", googleFamily: 'Caveat:wght@700', shopPrice: 200 },
  { key: 'vibrante', name: 'Vibrante', font: "'Righteous', sans-serif", googleFamily: 'Righteous', shopPrice: 200 },
  // Panteão do Olimpo: cada nome tem uma fonte e uma textura de IA próprias, longe dos serifados e dos outros estilos do jogo.
  { key: 'olimpo-raio', name: 'Raio', font: "'Faster One', cursive", googleFamily: '' },
  { key: 'olimpo-ambrosia', name: 'Ambrosia', font: "'Rubik Wet Paint', display", googleFamily: '' },
  { key: 'olimpo-marmore', name: 'Mármore', font: "'Poller One', display", googleFamily: '' },
  { key: 'olimpo-panteao', name: 'Panteão', font: "'Sansita Swashed', cursive", googleFamily: '' },
  { key: 'gala-bodoni', name: 'Bodoni Dourado', font: "'Bodoni Moda', serif", googleFamily: 'Bodoni+Moda:wght@700;800;900' },
  // Evento Noites de Neon: pincel de Miami, rosa e ciano.
  { key: 'noites-de-neon', name: 'Noites de Neon', font: "'Mr Dafoe', cursive", googleFamily: '' },
  // Passe da Temporada 1 (Valhalla), com fontes de runas e manuscrito nórdico. Exclusivos: não voltam à loja.
  { key: 'valhalla-bronze', name: 'Valhalla Bronze', font: "'Germania One', serif", googleFamily: '' },
  { key: 'valhalla-runa', name: 'Valhalla Runa', font: "'Texturina', serif", googleFamily: '' },
  { key: 'valhalla-prata', name: 'Valhalla Prata', font: "'Cinzel Decorative', serif", googleFamily: '' },
  { key: 'valhalla-ouro', name: 'Valhalla Ouro', font: "'UnifrakturCook', serif", googleFamily: '' },
  { key: 'valhalla-gelo', name: 'Valhalla Gelo', font: "'Metal Mania', serif", googleFamily: '' },
  { key: 'valhalla-imortal', name: 'Valhalla Imortal', font: "'Caesar Dressing', serif", googleFamily: '' },
  // Ascensão dos Deuses (nível I de cada deus): textura de IA e fonte próprias.
  ...ASCENSAO_GODS.map(god => ({ key: ascensaoKey(god.id), name: god.title, font: god.font, googleFamily: '' })),
];

export const NAME_STYLE_BY_KEY = new Map(NAME_STYLES.map(style => [style.key, style]));

export function isNameStyleKey(key: unknown): key is string {
  return typeof key === 'string' && NAME_STYLE_BY_KEY.has(key);
}
