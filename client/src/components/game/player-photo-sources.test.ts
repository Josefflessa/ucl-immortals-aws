import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPlayerPhotoSources, UNIQUE_STYLE } from './PlayerCard';
import { PLAYERS } from '@shared/game/gameData';
import { getPlayerPhotoFilename, LOCAL_PLAYER_PHOTO_ROOT } from '../../lib/playerPhotoCatalog';

describe('fontes de foto dos jogadores', () => {
  it.each(['raphinha', 'rafinha', 'varane', 'yashin', 'haaland_borussia'])('prioriza o portrait local de %s', playerId => {
    expect(buildPlayerPhotoSources(playerId)[0]).toMatch(new RegExp(`${LOCAL_PLAYER_PHOTO_ROOT}/.+/${getPlayerPhotoFilename(playerId)}$`));
  });

  it.each(['iniesta', 'henry', 'buffon'])('usa o retrato Ícone atualizado de %s', playerId => {
    const url = buildPlayerPhotoSources(playerId)[0];
    expect(url).toMatch(/\.webp\?v=icon$/);
    expect(existsSync(resolve(process.cwd(), 'client/public', url.split('?')[0].replace(/^\//, '')))).toBe(true);
    expect(buildPlayerPhotoSources(playerId, true)[0]).toBe(url);
  });

  it('usa a foto do City como alias da carta-base do Haaland', () => {
    expect(buildPlayerPhotoSources('haaland')).toEqual(expect.arrayContaining([
      expect.stringMatching(new RegExp(`${LOCAL_PLAYER_PHOTO_ROOT}/.+/${getPlayerPhotoFilename('haaland')}$`)),
    ]));
  });

  it.each([
    ['coutinho', 'Aston Villa'],
    ['coutinho_bayern', 'Bayern Munich'],
    ['coutinho_barcelona', 'Barcelona'],
    ['coutinho_liverpool', 'Liverpool'],
    ['dimaria_benfica', 'Benfica'],
    ['diego_costa', 'Atlético de Madrid'],
    ['mane', 'Liverpool'],
    ['mane_bayern', 'Bayern Munich'],
  ])('associa a versão %s ao clube e retrato corretos', (playerId, club) => {
    const player = PLAYERS.find(candidate => candidate.id === playerId);
    expect(player?.club).toBe(club);
    expect(buildPlayerPhotoSources(playerId)[0]).toMatch(new RegExp(`${LOCAL_PLAYER_PHOTO_ROOT}/.+/${getPlayerPhotoFilename(playerId)}$`));
    expect(existsSync(resolve(process.cwd(), 'client/public', buildPlayerPhotoSources(playerId)[0].replace(/^\//, '')))).toBe(true);
  });

  it('aceita um novo arquivo local pelo próprio ID mesmo sem mapa externo', () => {
    expect(buildPlayerPhotoSources('jogador_local_novo')[0]).toBe('/players/regular/jogador_local_novo.webp');
  });

  it.each([
    ['Junior Sornoza', '/players/sortitoutsi/sortitoutsi_86029992.webp'],
    ['Germán Cano', '/players/sortitoutsi/sortitoutsi_14003037.webp'],
  ])('prioriza a foto baixada de %s mesmo quando recebe apenas o id', (name, expectedUrl) => {
    const player = PLAYERS.find(candidate => candidate.shortName === name);
    const sources = buildPlayerPhotoSources(player?.id ?? '', true);

    expect(player?.photoUrl).toBe(expectedUrl);
    expect(sources[0]).toBe(expectedUrl);
    expect(existsSync(resolve(process.cwd(), 'client/public', sources[0]!.replace(/^\//, '')))).toBe(true);
  });

  it.each([
    ['lewandowski'],
    ['lewandowski_barcelona'],
    ['bellingham'],
    ['bellingham_dortmund'],
    ['ronaldinho_atleticomineiro'],
    ['ramos'],
    ['ramos_sevilla'],
    ['ramos_psg'],
    ['dimaria'],
    ['dimaria_psg'],
    ['dimaria_benfica'],
    ['coutinho_bayern'],
    ['coutinho_barcelona'],
    ['coutinho_liverpool'],
    ['mane_bayern'],
    ['falcao_atleticomadrid'],
  ])('prioriza o retrato local correto para %s', (playerId) => {
    expect(buildPlayerPhotoSources(playerId)[0]).toMatch(new RegExp(`${LOCAL_PLAYER_PHOTO_ROOT}/.+/${getPlayerPhotoFilename(playerId)}$`));
  });

  it.each([
    ['kane_ballon_dor_2026_unico', 'kane_ballon_dor_2026'],
    ['lewandowski_unico', 'lewandowski'],
    ['modric_unico', 'modric'],
    ['kroos_unico', 'kroos'],
    ['rogerio_ceni_unico', 'rogerio_ceni'],
    ['garrincha_unico', 'garrincha'],
    ['ronaldinho_unico', 'ronaldinho'],
    ['casemiro_unico', 'casemiro'],
    ['ronaldo_unico', 'ronaldo'],
    ['gattuso_unico', 'gattuso'],
    ['nesta_unico', 'nesta'],
    ['delpiero_unico', 'delpiero'],
    ['dani_alves_unico', 'dani_alves'],
    ['roberto_carlos_unico', 'roberto_carlos'],
    ['seedorf_unico', 'seedorf'],
  ])('usa o render WebP da carta única %s', (playerId, filename) => {
    expect(UNIQUE_STYLE[playerId].render).toBe(`/players/unico/${filename}.webp`);
    expect(buildPlayerPhotoSources(playerId)).toEqual([`/players/unico/${filename}.webp`]);
  });

  it('tem textura e render WebP locais para a Única do Seedorf', () => {
    const style = UNIQUE_STYLE.seedorf_unico;
    expect(style).toMatchObject({ texture: '/cards/seedorf_unico.webp', render: '/players/unico/seedorf.webp' });
    expect(existsSync(resolve(process.cwd(), 'client/public', style.texture.replace(/^\//, '')))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'client/public', style.render.replace(/^\//, '')))).toBe(true);
  });

  it('tem textura e render WebP locais para a Única de Harry Kane', () => {
    const style = UNIQUE_STYLE.kane_ballon_dor_2026_unico;
    expect(style).toMatchObject({
      texture: '/cards/kane_ballon_dor_2026_bg.webp',
      render: '/players/unico/kane_ballon_dor_2026.webp',
      blurPhotoBottom: 'waist',
    });
    expect(existsSync(resolve(process.cwd(), 'client/public', style.texture.replace(/^\//, '')))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'client/public', style.render.replace(/^\//, '')))).toBe(true);
  });
});
