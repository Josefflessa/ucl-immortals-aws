import { describe, expect, it } from 'vitest';
import { AVATAR_FRAMES } from './events';
import { clubRewardKeys } from './clubRewards';
import { avatarOrigin, cosmeticInfo, type CosmeticKind } from './cosmeticOrigin';
import { GOAL_SKINS } from './goalSkins';
import { CLASH_SKIN_ITEMS } from './clashSkins';
import { NAME_STYLES } from './nameStyles';
import { PITCH_SKINS } from './pitchSkins';
import { PROFILE_COVER_PRESETS } from '../profileCovers';
import { REACTIONS } from '../reactions';
import { PROFILE_AVATARS } from '../profileAvatars';

describe('origem dos cosméticos', () => {
  it('usa o nível e a trilha do passe da temporada', () => {
    expect(cosmeticInfo('pitch', 'valhalla')?.origin).toBe('Passe da Temporada 1 (Valhalla), trilha Premium, nível 30');
    expect(cosmeticInfo('goal-skin', 'valhalla-fiorde')?.origin).toBe('Passe da Temporada 1 (Valhalla), trilha gratuita, nível 38');
    expect(cosmeticInfo('reaction', 'corvo')?.origin).toBe('Passe da Temporada 1 (Valhalla), trilha Premium, nível 41');
  });

  it('as skins de abertura: Valhalla vem do passe, as outras dos mini-eventos, e se equipam no Inventário', () => {
    expect(cosmeticInfo('clash-skin', 'valhalla')?.origin).toBe('Passe da Temporada 1 (Valhalla), trilha Premium, nível 34');
    expect(cosmeticInfo('clash-skin', 'neon')?.origin).toBe('Evento Confronto: Metrópole Neon');
    expect(cosmeticInfo('clash-skin', 'atlantida')?.origin).toBe('Evento Confronto: Atlântida');
    expect(cosmeticInfo('clash-skin', 'juventus')?.origin).toBe('Evento Gigantes da Bota');
    expect(cosmeticInfo('clash-skin', 'napoli')?.origin).toBe('Evento Gigantes da Bota');
    expect(cosmeticInfo('clash-skin', 'neon')?.where).toBe('inventory');
    expect(cosmeticInfo('clash-skin', 'nao-existe')).toBeNull();
  });

  it('separa evento, ranking, loja e clube do Álbum', () => {
    expect(cosmeticInfo('avatar-frame', 'jardim-de-jade')?.origin).toBe('Evento Jardim de Jade');
    expect(cosmeticInfo('profile-cover', 'cover-jardim-de-jade')?.origin).toBe('Evento Jardim de Jade');
    expect(cosmeticInfo('name-style', 'noites-de-neon')?.origin).toBe('Evento Noites de Neon');
    expect(cosmeticInfo('avatar-frame', 'genese')?.origin).toBe('Prêmio do Top 3 da Temporada 0');
    expect(cosmeticInfo('profile-cover', 'cover-season-1')?.origin).toBe('Prêmio do Top 2 da Temporada 1');
    expect(cosmeticInfo('avatar-frame', 'brasa-eterna')?.origin).toBe('Loja, 300 moedas');
    expect(cosmeticInfo('pitch', 'rain')?.origin).toBe('Loja, 500 moedas');
    expect(cosmeticInfo('name-style', 'gala-bodoni')?.origin).toBe('Loja do evento principal Bola de Ouro');
    expect(cosmeticInfo('name-style', 'faixa')?.origin).toMatch(/^Evento /);
    expect(cosmeticInfo('avatar-frame', clubRewardKeys('real-madrid').frameKey)?.origin).toMatch(/completa no Álbum$/);
  });

  it('diz o que é inicial e devolve null para chave desconhecida', () => {
    expect(cosmeticInfo('reaction', 'rindo')?.origin).toBe('Reação inicial');
    expect(cosmeticInfo('pitch', 'classic')?.name).toBe('Clássico');
    expect(cosmeticInfo('profile-cover', 'cover-01')?.origin).toBe('Inicial');
    expect(cosmeticInfo('avatar-frame', 'inexistente')).toBeNull();
  });

  it('diz a origem das fotos de perfil', () => {
    expect(avatarOrigin(PROFILE_AVATARS[0].key)).toBe('Inicial');
    expect(avatarOrigin('player:haaland')).toBe('Carta de nível 5 no Álbum');
    expect(avatarOrigin('crest:real-madrid')).toMatch(/completa no Álbum$/);
    expect(avatarOrigin('lixo')).toBeNull();
  });

  it('diz onde equipar', () => {
    expect(cosmeticInfo('avatar-frame', 'genese')?.where).toBe('profile');
    expect(cosmeticInfo('name-style', 'lendario')?.where).toBe('profile');
    expect(cosmeticInfo('goal-skin', 'valhalla-salao')?.where).toBe('inventory');
    expect(cosmeticInfo('pitch', 'winter')?.where).toBe('inventory');
  });

  it('todo item do catálogo tem nome e origem', () => {
    const all: [CosmeticKind, string][] = [
      ...AVATAR_FRAMES.map(item => ['avatar-frame', item.key] as [CosmeticKind, string]),
      ...PROFILE_COVER_PRESETS.map(item => ['profile-cover', item.key] as [CosmeticKind, string]),
      ...NAME_STYLES.map(item => ['name-style', item.key] as [CosmeticKind, string]),
      ...PITCH_SKINS.map(item => ['pitch', item.key] as [CosmeticKind, string]),
      ...GOAL_SKINS.map(item => ['goal-skin', item.key] as [CosmeticKind, string]),
      ...CLASH_SKIN_ITEMS.map(item => ['clash-skin', item.key] as [CosmeticKind, string]),
      ...REACTIONS.map(item => ['reaction', item.id] as [CosmeticKind, string]),
    ];
    expect(all.filter(([kind, key]) => !cosmeticInfo(kind, key))).toEqual([]);
    // Os gramados, telas de gol e reações têm origem exata: nenhum cai no texto genérico.
    expect(all.filter(([kind, key]) => kind !== 'name-style' && cosmeticInfo(kind, key)?.origin === 'Prêmio')).toEqual([]);
  });
});
