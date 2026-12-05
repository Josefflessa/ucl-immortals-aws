// Arte de cada modelo pronto: objetos próprios em /objects, no mesmo acabamento (grafite, ouro, luz do alto à esquerda).
import type { ReactNode } from 'react';
import { ObjIcon } from '../../design-system';

export default function PresetArt({ id, size = 40 }: { id: string; size?: number }): ReactNode {
  if (id === 'leilao') return <ObjIcon name="leilao" size={size} />;
  return <img src={`/objects/preset-${id}.webp`} alt="" aria-hidden="true" draggable={false} width={size} height={size} style={{ width: size, height: size }} className="object-contain" />;
}

/** Arte das opções do editor (estilo do draft, como montar, recrutamento, catálogo). */
export function OptionArt({ id, size = 36 }: { id: string; size?: number }): ReactNode {
  return <img src={`/objects/opt-${id}.webp`} alt="" aria-hidden="true" draggable={false} width={size} height={size} style={{ width: size, height: size }} className="object-contain" />;
}
