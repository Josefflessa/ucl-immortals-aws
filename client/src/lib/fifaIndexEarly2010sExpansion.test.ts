import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { crestIdForClub } from '@shared/game/crests';
import { rarityForBaseOverall } from '@shared/game/rarity';
import { FIFAINDEX_EARLY_2010S_ADDITIONS } from '@shared/game/players/fifaIndexEarly2010sExpansion';
import { FIFAINDEX_FAMOUS_CLUBS_ADDITIONS } from '@shared/game/players/fifaIndexFamousClubsExpansion';
import { buildPlayerCatalog } from './playerCatalog';

const ALL = [...FIFAINDEX_EARLY_2010S_ADDITIONS, ...FIFAINDEX_FAMOUS_CLUBS_ADDITIONS];

describe('fifaindex famous additions', () => {
  it('has unique ids, a local photo, a registered crest and a rarity derived from the overall', () => {
    expect(new Set(ALL.map(player => player.id)).size).toBe(ALL.length);
    for (const player of ALL) {
      expect(player.eaId, player.id).toBeGreaterThan(0);
      expect(player.rarity, player.id).toBe(rarityForBaseOverall(player.overall));
      expect(crestIdForClub(player.club), player.id).not.toBeNull();
      expect(existsSync(resolve(process.cwd(), 'client/public', player.photoUrl!.slice(1))), player.id).toBe(true);
    }
    expect(() => buildPlayerCatalog()).not.toThrow();
  });
});
