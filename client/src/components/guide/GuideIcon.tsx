// Ícone de uma entrada do Guia a partir da chave `tipo:nome`. Cada tipo usa a arte do sistema que ele representa:
// amulet (arte do amuleto), trait (selo da característica), object (objeto do jogo), shop (item da loja), school e concept (arte da Consulta).
import { ObjIcon, UI_OBJECTS, type UiObject } from '../../design-system';
import { amuletById } from '@shared/game/amulets';
import TraitIcon from '../game/TraitIcon';

export function GuideIcon({ icon, size = 40 }: { icon: string; size?: number }) {
  const [kind, name] = icon.split(':');
  if (kind === 'trait') return <TraitIcon trait={name} size={size} />;
  if (kind === 'object' && (UI_OBJECTS as readonly string[]).includes(name)) return <ObjIcon name={name as UiObject} size={size - 6} />;
  const src = kind === 'amulet' ? amuletById(name)?.icon ?? null : kind === 'object' ? `/objects/${name}.webp` : kind === 'shop' ? `/shop/${name}.webp` : kind === 'school' ? `/consulta/escolas/${name}.webp` : kind === 'concept' ? `/consulta/${name}.webp` : null;
  if (!src) return null;
  return <img src={src} alt="" aria-hidden="true" draggable={false} decoding="async" style={{ height: size, width: 'auto', maxWidth: size + 8, objectFit: 'contain' }} />;
}
