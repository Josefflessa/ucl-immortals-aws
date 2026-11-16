import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PATCH_NOTES } from '../../../shared/patchNotes';
import { EXTRA_OBJECT_ART, SCREEN_ART_FOLDERS } from './screenArt';

const PUBLIC = join(__dirname, '../../public');

describe('screen art lists', () => {
  it('list every webp of their folders (a new file must be warmed too)', () => {
    const missing: string[] = [];
    for (const [folder, urls] of Object.entries(SCREEN_ART_FOLDERS)) {
      for (const file of readdirSync(join(PUBLIC, folder)).filter(name => name.endsWith('.webp'))) {
        if (!urls.includes(`/${folder}/${file}`)) missing.push(`${folder}/${file}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('only point to files that exist', () => {
    const urls = [...EXTRA_OBJECT_ART, ...new Set(Object.values(SCREEN_ART_FOLDERS).flat())];
    expect(urls.filter(url => !existsSync(join(PUBLIC, url)))).toEqual([]);
  });

  it('cover the objects the news and the guide draw', () => {
    const objects = PATCH_NOTES.flatMap(version => version.itens.flatMap(item => (item.imagem?.startsWith('/objects/') ? [item.imagem] : [])));
    const known = new Set([...EXTRA_OBJECT_ART, '/objects/trofeu.webp', '/objects/bau.webp', '/objects/historico.webp', '/objects/moeda.webp', '/objects/loja.webp', '/objects/cartas.webp', '/objects/estadio.webp', '/objects/podio.webp', '/objects/jogadores.webp', '/objects/missoes.webp', '/objects/presente.webp', '/objects/credito.webp']);
    expect(objects.filter(url => !known.has(url))).toEqual([]);
  });
});
