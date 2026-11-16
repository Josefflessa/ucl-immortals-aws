import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NAME_STYLES } from '../../../shared/game/nameStyles';

const CLIENT = join(__dirname, '../..');
const css = ['src/fonts.css', 'src/nameFonts.css'].map(file => readFileSync(join(CLIENT, file), 'utf8')).join('\n');

describe('name style fonts', () => {
  it('every style has its font served by the game (no request to Google at runtime)', () => {
    const missing = NAME_STYLES.flatMap(style => {
      const family = /'([^']+)'/.exec(style.font)?.[1];
      return family && !css.includes(`font-family: '${family}'`) ? [`${style.key}: ${family}`] : [];
    });
    expect(missing).toEqual([]);
  });

  it('only point to font files that exist', () => {
    const files = Array.from(css.matchAll(/url\((\/fonts\/[^)]+)\)/g), match => match[1]);
    expect(files.filter(file => !existsSync(join(CLIENT, 'public', file)))).toEqual([]);
  });

  it('the app no longer asks Google Fonts for them', () => {
    expect(readFileSync(join(CLIENT, 'src/components/account/StyledName.tsx'), 'utf8')).not.toContain('googleapis');
  });
});
