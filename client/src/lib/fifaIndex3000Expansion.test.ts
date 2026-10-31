import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAYERS } from '@shared/game/gameData';
import { clubIdForName, crestIdForClub } from '@shared/game/crests';
import { rarityForBaseOverall } from '@shared/game/rarity';
import { FIFAINDEX_3000_ADDITIONS } from '@shared/game/players/fifaIndex3000Expansion';
import { buildPlayerCatalog } from './playerCatalog';

const normalize = (value: string) => value
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

const additions = FIFAINDEX_3000_ADDITIONS;
const addedIds = new Set(additions.map(player => player.id));
const others = PLAYERS.filter(player => !addedIds.has(player.id));

describe('fifaindex 3000 additions', () => {
  it('has unique ids, an EA id and a local photo from the card edition', () => {
    expect(new Set(additions.map(player => player.id)).size).toBe(additions.length);
    expect(others.filter(player => addedIds.has(player.id))).toEqual([]);
    for (const player of additions) {
      expect(player.eaId, player.id).toBeGreaterThan(0);
      // /players/fifaindex-3000/<eaId>_<ano da edição>.webp
      const yy = player.season.slice(-2);
      expect(player.photoUrl, player.id).toBe(`/players/fifaindex-3000/${player.eaId}_${yy}.webp`);
      expect(existsSync(resolve(process.cwd(), 'client/public', player.photoUrl!.slice(1))), player.id).toBe(true);
    }
  });

  it('never repeats a version (same person at the same club)', () => {
    const versions = additions.map(player => `${player.eaId}@${clubIdForName(player.club)}`);
    expect(new Set(versions).size).toBe(versions.length);
    // Contra o catálogo: mesmo nome completo (ou EA ID) no mesmo clube canônico já é a mesma versão.
    const eaOf = (photoUrl?: string) => Number(photoUrl?.match(/\/(\d{3,})_\d{2}\.webp$/)?.[1]) || undefined;
    const existing = new Set(others.flatMap(player => {
      const club = clubIdForName(player.club);
      const ea = player.eaId ?? eaOf(player.photoUrl);
      return [`name:${normalize(player.fullName)}@${club}`, ...(ea ? [`ea:${ea}@${club}`] : [])];
    }));
    const clashes = additions.filter(player => {
      const club = clubIdForName(player.club);
      return existing.has(`name:${normalize(player.fullName)}@${club}`) || existing.has(`ea:${player.eaId}@${club}`);
    });
    expect(clashes.map(player => player.id)).toEqual([]);
  });

  it('keeps attributes in range and rarity derived from the overall', () => {
    for (const player of additions) {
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
