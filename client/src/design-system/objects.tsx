// Ícones-objeto do UCL Immortals: arte forjada em grafite e ouro (public/objects), gerada com o Codex CLI e recortada com
// `.agents/skills/ucl-immortals-imagegen/scripts/cut-row.cjs` (KEEP_ASPECT=1). Servem aos destinos e itens (atalhos, navegação,
// moeda). Controles utilitários (sino, som, cadeado, seta) continuam com os ícones de linha.

export type UiObject = 'apito' | 'prancheta' | 'clube' | 'bots' | 'leilao' | 'album' | 'carteira' | 'medalha' | 'pacote' | 'paleta' | 'trofeu' | 'bau' | 'historico' | 'moeda' | 'loja' | 'cartas' | 'estadio' | 'podio' | 'jogadores' | 'missoes' | 'presente' | 'credito';

export const UI_OBJECTS: readonly UiObject[] = ['trofeu', 'bau', 'historico', 'moeda', 'loja', 'cartas', 'estadio', 'podio', 'jogadores', 'missoes', 'presente', 'credito'];

export const uiObjectUrl = (name: UiObject): string => `/objects/${name}.webp`;

/**
 * `size` é a ALTURA: todos os objetos usam a mesma altura e a largura segue a proporção da arte, assim um objeto largo
 * (cartas, estádio) não parece menor que um alto (troféu). Decorativo: o nome acessível fica no botão que o contém.
 */
export function ObjIcon({ name, size = 32, className, instant = false }: { name: UiObject; size?: number; className?: string; /** Decodifica junto da pintura, para ícones que remontam (a barra de abas) não aparecerem vazios por um instante. */ instant?: boolean }) {
  return <img src={uiObjectUrl(name)} height={size} alt="" aria-hidden="true" draggable={false} decoding={instant ? 'sync' : 'async'} className={className} style={{ height: size, width: 'auto', flex: 'none' }} />;
}
