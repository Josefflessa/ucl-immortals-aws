import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAYERS } from '@shared/game/gameData';
import { crestIdForClub } from '@shared/game/crests';
import { rarityForBaseOverall } from '@shared/game/rarity';
import { FUTWIZ_ICON_ADDITIONS, FUTWIZ_ICON_VERSIONS } from '@shared/game/players/futwizIconsExpansion';
import { buildPlayerCatalog } from './playerCatalog';

const normalize = (value: string) => value
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

const additions = [...FUTWIZ_ICON_ADDITIONS, ...FUTWIZ_ICON_VERSIONS];
// Homônimos de pessoas diferentes: Luis Hernández (Necaxa, o Matador) e Luis Hernández (León 2017/18).
const HOMONYMS = new Set(['luis_hernandez']);
const addedIds = new Set(additions.map(player => player.id));

describe('futwiz icon additions', () => {
  it('adds only people who were not in the game, with a local icon face', () => {
    expect(FUTWIZ_ICON_ADDITIONS).toHaveLength(16);
    expect(additions).toHaveLength(17);
    expect(new Set(additions.map(player => player.id)).size).toBe(additions.length);
    const others = PLAYERS.filter(player => !addedIds.has(player.id));
    const existingNames = new Set(others.map(player => normalize(player.fullName)));
    expect(FUTWIZ_ICON_ADDITIONS.filter(player => !HOMONYMS.has(player.id) && existingNames.has(normalize(player.fullName))).map(player => player.id)).toEqual([]);
    for (const player of additions) {
      expect(player.eaId, player.id).toBeGreaterThan(0);
      expect(player.photoUrl, player.id).toMatch(/^\/players\/euro-legends\/futwiz_[a-z_]+\.webp$/);
      expect(existsSync(resolve(process.cwd(), 'client/public', player.photoUrl!.slice(1))), player.id).toBe(true);
    }
  });

  it('makes the 91+ icon versions immortal, each in a club the person did not have', () => {
    for (const player of FUTWIZ_ICON_VERSIONS) {
      expect(player.rarity, player.id).toBe('immortal');
      const same = PLAYERS.filter(other => other.id !== player.id && other.eaId === player.eaId && other.club === player.club);
      expect(same.map(other => other.id), player.id).toEqual([]);
    }
  });

  it('follows the legends rule: at least legendary, rarity derived from the overall', () => {
    for (const player of additions) {
      expect(player.overall, player.id).toBeGreaterThanOrEqual(88);
      expect(player.rarity, player.id).toBe(rarityForBaseOverall(player.overall));
      for (const attribute of ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'composure', 'vision'] as const) {
        expect(player[attribute], `${player.id}.${attribute}`).toBeGreaterThanOrEqual(1);
        expect(player[attribute], `${player.id}.${attribute}`).toBeLessThanOrEqual(99);
      }
    }
  });

  it('resolves every club to a registered crest', () => {
    for (const player of additions) expect(crestIdForClub(player.club), player.id).not.toBeNull();
    expect(() => buildPlayerCatalog()).not.toThrow();
  });
});
