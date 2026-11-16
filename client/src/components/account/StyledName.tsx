// UCL Immortals — the display name drawn with the account's name style (an
// event reward): a game-like font plus its colour and effect. The fonts are
// the game's own (client/src/nameFonts.css) and are loaded while the game opens
// (bootLoader), so a name never shows in another face first.

import { NAME_STYLE_BY_KEY } from '@shared/game/nameStyles';
import { cn } from '../../lib/utils';
import './styledName.css';

/**
 * size "lg" is the full effect (profile header, previews); size "sm" keeps the
 * font and colour but drops animations and heavy glows, so the name stays
 * legible in rankings and lists.
 */
export default function StyledName({ name, styleKey, size = 'lg', className }: {
  name: string;
  styleKey?: string | null;
  size?: 'lg' | 'sm';
  className?: string;
}) {
  const style = styleKey ? NAME_STYLE_BY_KEY.get(styleKey) : undefined;
  if (!style) return <span className={className}>{name}</span>;
  return (
    <span className={cn('styled-name', 'styled-name--' + style.key, size === 'sm' && 'styled-name--sm', className)} style={{ fontFamily: style.font }}>
      {/* Gradient fills live on the inner span and glows on the outer one:
          Chrome would otherwise draw the drop-shadow of the whole box. */}
      <span className="styled-name__text">{name}</span>
    </span>
  );
}
