import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASCENSAO_GODS, ASCENSAO_PRIZES, ascensaoKey } from './ascensaoCatalog';
import { cosmeticInfo } from './cosmeticOrigin';
import { ascensaoGoal, ascensaoProgress, PANTEAO_GODS, PANTEAO_STARTS_AT, panteaoProgress, type PanteaoCompetition } from './panteao';
import { getFrameAvatarBackgroundStyle } from '../profileAppearance';

const PUBLIC = join(__dirname, '../../client/public');
const DAY = 86_400_000;
let counter = 0;
const competition = (patch: Partial<PanteaoCompetition> = {}): PanteaoCompetition => {
  counter += 1;
  return { id: `a${counter}`, completedAt: PANTEAO_STARTS_AT + 20 * DAY + counter * 1000, difficultyId: 'immortal', champion: false, goals: 100, goalsAgainst: 8, career: {}, ...patch };
};

describe('Ascensão dos Deuses', () => {
  it('cada deus tem as três peças, com arquivo e origem, e metas crescentes', () => {
    expect(ASCENSAO_GODS.map(god => god.id)).toEqual(PANTEAO_GODS.map(god => god.id));
    for (const god of ASCENSAO_GODS) {
      const key = ascensaoKey(god.id);
      expect(god.goals[0] < god.goals[1] && god.goals[1] < god.goals[2]).toBe(true);
      ASCENSAO_PRIZES.forEach((kinds, index) => kinds.forEach(kind => expect(cosmeticInfo(kind, key)?.origin).toBe(`Ascensão dos Deuses, nível ${['I', 'II', 'III'][index]}`)));
      for (const file of [`goal-skins/${key}-portrait.webp`, `goal-skins/${key}-wide.webp`, `frames/${key}.webp`, `profile-covers/${key}.webp`, `name-styles/ascensao/${god.id}.webp`, `profile-backgrounds/ascensao/${god.id}.webp`]) expect(existsSync(join(PUBLIC, file))).toBe(true);
      expect(JSON.stringify(getFrameAvatarBackgroundStyle(key))).toContain(`/profile-backgrounds/ascensao/${god.id}.webp`);
    }
  });

  it('Ápice de Prometeu: título perfeito no Imortal com 160 gols ou mais, sem Dobra', () => {
    const perfect = (goals: number, patch: Partial<PanteaoCompetition> = {}) => competition({ champion: true, goals, goalsAgainst: 0, career: { bestWinStreak: 15 }, ...patch });
    const peak = (competitions: PanteaoCompetition[]) => panteaoProgress(competitions).get('prometeu')!.peak;
    expect(peak([perfect(160)])).toBe(160);
    expect(peak([perfect(159), perfect(120)])).toBe(159);
    expect(peak([perfect(200, { goalsAgainst: 1 })])).toBe(0);
    expect(peak([perfect(200, { career: { bestWinStreak: 14 } })])).toBe(0);
    expect(peak([perfect(200, { amuletWeight: 2 })])).toBe(200);
  });

  it('a prova conta só depois da abertura e Deméter mede campanhas perfeitas', () => {
    const openedAt = PANTEAO_STARTS_AT + 20 * DAY + 5000;
    const before = competition({ completedAt: openedAt - 1, champion: true, career: { bestWinStreak: 15 } });
    const perfect = competition({ completedAt: openedAt + 1, champion: true, career: { bestWinStreak: 15 } });
    const loose = competition({ completedAt: openedAt + 2, champion: true, career: { bestWinStreak: 14 } });
    const progress = ascensaoProgress([before, perfect, loose], openedAt);
    expect(progress.demeter).toBeGreaterThanOrEqual(1);
    expect(progress.demeter).toBeLessThanOrEqual(2);
    expect(ascensaoProgress([before], openedAt).demeter).toBe(0);
    expect(ascensaoProgress([before, perfect, loose], openedAt).prometeu).toBeGreaterThanOrEqual(2);
  });

  it('o patrono pede 30% menos em cada nível', () => {
    expect(ascensaoGoal('zeus', 1)).toBe(200);
    expect(ascensaoGoal('zeus', 1, 'zeus')).toBe(140);
    expect(ascensaoGoal('hades', 1, 'hades')).toBe(11);
    expect(ascensaoGoal('zeus', 3, 'hades')).toBe(750);
  });
});
