import { describe, expect, it } from 'vitest';
import {
  PANTEAO_APEX_MILESTONES, PANTEAO_TIER_AMBROSIA, PANTEAO_GOD_BY_ID, panteaoGoal, PANTEAO_DAILY_AMBROSIA, PANTEAO_ENDS_AT, PANTEAO_GODS, PANTEAO_SEAL_MILESTONES, PANTEAO_STARTS_AT, panteaoApexCount, panteaoEarnedTiers, panteaoEligible, panteaoGodOfDay, panteaoGrants,
  panteaoProgress, panteaoSeals, type PanteaoCompetition,
} from './panteao';
import { GALA_MAIN_EVENT } from './mainEvents';
import { isEarnedReactionId } from '../reactions';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PATRON_AVATARS, normalizeProfileAvatarKey, profilePatronAvatarKey, profilePatronGodIdFromAvatarKey } from '../profileAvatars';
import { cosmeticInfo } from './cosmeticOrigin';
import { seasonBounds } from './seasons';

const DAY = 86_400_000;
let counter = 0;
function competition(patch: Partial<PanteaoCompetition> & { career?: PanteaoCompetition['career'] } = {}): PanteaoCompetition {
  counter += 1;
  return { id: `c${counter}`, completedAt: PANTEAO_STARTS_AT + 20 * DAY + counter * 1000, difficultyId: 'immortal', champion: false, goals: 100, goalsAgainst: 8, career: {}, ...patch };
}
const LATE = PANTEAO_STARTS_AT + 20 * DAY;

describe('Panteão do Olimpo', () => {
  it('as reações e os cosméticos dos marcos existem e dizem de onde vêm', () => {
    const items = PANTEAO_SEAL_MILESTONES.flatMap(milestone => milestone.cosmetics ?? []);
    for (const item of items) expect(cosmeticInfo(item.kind, item.key)?.origin).toMatch(/^Panteão do Olimpo, \d+ selos$/);
    expect(items.filter(item => item.kind === 'reaction').map(item => item.key)).toEqual(['minotauro', 'medusa']);
    expect(isEarnedReactionId('minotauro') && isEarnedReactionId('medusa')).toBe(true);
  });

  it('abre quando a Bola de Ouro fecha e termina junto do passe (fim da Temporada 1)', () => {
    expect(PANTEAO_ENDS_AT).toBe(seasonBounds(1).end);
    expect(PANTEAO_STARTS_AT).toBe(GALA_MAIN_EVENT.endsAt);
  });

  it('só conta Lendário e Imortal, completas e dentro da janela', () => {
    expect(panteaoEligible(competition())).toBe(true);
    expect(panteaoEligible(competition({ difficultyId: 'gold' }))).toBe(false);
    expect(panteaoEligible(competition({ partial: true }))).toBe(false);
    expect(panteaoEligible(competition({ completedAt: PANTEAO_STARTS_AT - 1 }))).toBe(false);
    expect(panteaoEligible(competition({ completedAt: PANTEAO_ENDS_AT }))).toBe(false);
  });

  it('soma os gols de longe e mede o pico de uma só competição (Zeus)', () => {
    const list = [competition({ career: { longRangeGoals: 10 } }), competition({ career: { longRangeGoals: 29 } })];
    const zeus = panteaoProgress(list).get('zeus')!;
    expect(zeus.peak).toBe(29);
    expect(zeus.value).toBeGreaterThanOrEqual(39);
  });

  it('o dia do deus dobra toda a prova dele, inclusive títulos, sequência e Ápice', () => {
    const day = PANTEAO_STARTS_AT + 3 * DAY + 3600_000;
    const god = panteaoGodOfDay(day);
    expect(PANTEAO_GODS.map(item => item.id)).toContain(god.id);
    const other = PANTEAO_GODS.find(item => item.id === 'zeus' && item.id !== god.id) ?? PANTEAO_GODS[1];
    const zeusDay = Array.from({ length: 12 }, (_, i) => PANTEAO_STARTS_AT + i * DAY + 3600_000).find(time => panteaoGodOfDay(time).id === 'zeus')!;
    const offDay = Array.from({ length: 12 }, (_, i) => PANTEAO_STARTS_AT + i * DAY + 3600_000).find(time => panteaoGodOfDay(time).id !== 'zeus')!;
    expect(other).toBeTruthy();
    expect(panteaoProgress([competition({ completedAt: zeusDay, career: { longRangeGoals: 10 } })]).get('zeus')!.value).toBe(20);
    expect(panteaoProgress([competition({ completedAt: offDay, career: { longRangeGoals: 10 } })]).get('zeus')!.value).toBe(10);
    const hadesDay = Array.from({ length: 12 }, (_, i) => PANTEAO_STARTS_AT + i * DAY + 3600_000).find(time => panteaoGodOfDay(time).id === 'hades')!;
    const demeterDay = Array.from({ length: 12 }, (_, i) => PANTEAO_STARTS_AT + i * DAY + 3600_000).find(time => panteaoGodOfDay(time).id === 'demeter')!;
    const hermesDay = Array.from({ length: 12 }, (_, i) => PANTEAO_STARTS_AT + i * DAY + 3600_000).find(time => panteaoGodOfDay(time).id === 'hermes')!;
    expect(panteaoProgress([competition({ completedAt: hadesDay, champion: true, goalsAgainst: 0 })]).get('hades')).toEqual({ value: 2, peak: 2 });
    expect(panteaoProgress([competition({ completedAt: hadesDay, champion: true, goalsAgainst: 0, amuletWeight: 2 })]).get('hades')).toEqual({ value: 3, peak: 3 });
    expect(panteaoProgress([competition({ completedAt: demeterDay, champion: true })]).get('demeter')).toEqual({ value: 2, peak: 2 });
    expect(panteaoProgress([competition({ completedAt: hermesDay, goalsAgainst: 1, career: { bestWinStreak: 8 } })]).get('hermes')!.peak).toBe(16);
  });

  it('Hades pede título sofrendo até 3 gols e o Ápice é título sem sofrer gol', () => {
    const a = panteaoProgress([competition({ champion: true, goalsAgainst: 3 }), competition({ champion: true, goalsAgainst: 4 }), competition({ champion: false, goalsAgainst: 0 })]).get('hades')!;
    expect(a.value).toBe(1);
    expect(a.peak).toBe(0);
    expect(panteaoProgress([competition({ champion: true, goalsAgainst: 0 })]).get('hades')!.peak).toBe(1);
  });

  it('Atena soma as vitórias de virada, Dionísio os jogos com 3 assistências de um craque e Deméter a melhor sequência de títulos', () => {
    const list = [
      competition({ champion: true, completedAt: LATE, career: { comebackWins: 3, tripleAssistMatches: 6 } }), competition({ champion: true, completedAt: LATE + 1000 }),
      competition({ champion: false, completedAt: LATE + 2000, career: { comebackWins: 2 } }), competition({ champion: true, completedAt: LATE + 3000 }),
    ];
    const progress = panteaoProgress(list);
    expect(progress.get('atena')).toEqual({ value: 5, peak: 3 });
    expect(progress.get('dionisio')!.peak).toBe(6);
    expect(progress.get('demeter')!.value).toBe(2);
  });

  it('todos os deuses valem desde o começo, e Prometeu só abre com 8 Oferendas dos outros', () => {
    const many = Array.from({ length: 12 }, () => competition({ champion: true, career: { longRangeGoals: 30, headerGoals: 60 } }));
    const earned = panteaoEarnedTiers(panteaoProgress(many));
    expect(earned.find(item => item.godId === 'prometeu')).toBeUndefined();
    expect(earned.some(item => item.godId === 'zeus')).toBe(true);
    // 8 Oferendas de deuses diferentes liberam Prometeu e ele passa a contar os títulos no Imortal.
    const rich = Array.from({ length: 30 }, () => competition({ champion: true, goals: 100, career: {
      longRangeGoals: 20, headerGoals: 40, winsBy5: 12, hatTricks: 20, counterAttackGoals: 20, lateWinningMatches: 1, threeScorerMatches: 6, setPieceGoals: 10, comebackWins: 1, tripleAssistMatches: 6,
    } }));
    const full = panteaoEarnedTiers(panteaoProgress(rich));
    expect(full.filter(item => item.tier === 'offering' && item.godId !== 'prometeu').length).toBeGreaterThanOrEqual(8);
    expect(full.find(item => item.godId === 'prometeu' && item.tier === 'offering')).toBeTruthy();
  });

  it('o Ápice não vale selo e a Ambrosia do patrono vale o dobro', () => {
    const comp = competition({ career: { longRangeGoals: 30 } });
    expect(PANTEAO_GOD_BY_ID.get('zeus')!.goals.apex).toBeLessThanOrEqual(30);
    const earned = panteaoEarnedTiers(panteaoProgress([comp]));
    expect(earned).toEqual([{ godId: 'zeus', tier: 'apex' }]);
    expect(panteaoSeals(earned)).toBe(0);
    expect(panteaoApexCount(earned)).toBe(1);
    const plain = panteaoGrants([comp]).find(grant => grant.key === 'trial:zeus:apex')!;
    const patron = panteaoGrants([comp], 'zeus').find(grant => grant.key === 'trial:zeus:apex')!;
    expect(plain.ambrosia).toBe(PANTEAO_TIER_AMBROSIA.apex);
    expect(patron.ambrosia).toBe(PANTEAO_TIER_AMBROSIA.apex * 2);
  });

  it('paga a atividade da competição e o extra do título, com chaves únicas', () => {
    const grants = panteaoGrants([competition(), competition({ champion: true })]);
    const activity = grants.filter(grant => grant.key.startsWith('competition:'));
    expect(activity.map(grant => grant.ambrosia).sort((a, b) => a - b)).toEqual([48, 73]); // 15 + 33 de gols (100 gols, 1 a cada 3), e o título soma 25
    expect(new Set(grants.map(grant => grant.key)).size).toBe(grants.length);
  });

  it('paga o presente do dia uma vez por dia de Brasília, na primeira competição elegível', () => {
    const dayOne = PANTEAO_STARTS_AT + 3_600_000;
    const grants = panteaoGrants([
      competition({ completedAt: dayOne }), competition({ completedAt: dayOne + 60_000 }),
      competition({ completedAt: dayOne + 2 * DAY }), competition({ completedAt: dayOne + 2 * DAY, difficultyId: 'gold' }),
    ]);
    const daily = grants.filter(grant => grant.tier === 'daily');
    expect(daily).toHaveLength(2);
    expect(daily.every(grant => grant.ambrosia === PANTEAO_DAILY_AMBROSIA && grant.key.startsWith('daily:'))).toBe(true);
    expect(panteaoGrants([competition({ difficultyId: 'gold' })]).some(grant => grant.tier === 'daily')).toBe(false);
  });

  it('os prêmios por Domínios entregam cosméticos que existem e dizem de onde vêm', () => {
    const items = PANTEAO_APEX_MILESTONES.flatMap(milestone => milestone.cosmetics ?? []);
    expect(items.map(item => item.key)).toEqual(['olimpo-trono', 'olimpo-panteao', 'coracao-olimpo-divino']);
    for (const item of items) expect(cosmeticInfo(item.kind, item.key)?.origin).toMatch(/^Panteão do Olimpo, \d+ Domínios$/);
  });

  it('as metas de cada deus sobem de Oferenda para Bênção e para o Ápice sem inverter', () => {
    for (const god of PANTEAO_GODS) {
      expect(god.goals.blessing, god.id).toBeGreaterThan(god.goals.offering);
      if (god.apexBy === 'value') expect(god.goals.apex, god.id).toBeGreaterThan(god.goals.blessing);
    }
  });

  it('o patrono baixa 30% a Oferenda e a Bênção do deus, e só dele, sem mexer no Ápice', () => {
    const zeus = PANTEAO_GOD_BY_ID.get('zeus')!;
    expect(panteaoGoal(zeus, 'offering')).toBe(170);
    expect(panteaoGoal(zeus, 'offering', 'zeus')).toBe(120);
    expect(panteaoGoal(zeus, 'blessing', 'zeus')).toBe(365);
    expect(panteaoGoal(zeus, 'apex', 'zeus')).toBe(zeus.goals.apex);
    expect(panteaoGoal(zeus, 'offering', 'ares')).toBe(170);
    // Sete competições com 20 gols de longe: 140 passa da meta do patrono (120) e não da normal (170).
    const comps = Array.from({ length: 7 }, (_, index) => competition({ completedAt: LATE + index * 1000, career: { longRangeGoals: 20 } }));
    const progress = panteaoProgress(comps);
    expect(progress.get('zeus')!.value).toBe(140);
    expect(panteaoEarnedTiers(progress, 'zeus').some(item => item.godId === 'zeus' && item.tier === 'offering')).toBe(true);
    expect(panteaoEarnedTiers(progress, null).some(item => item.godId === 'zeus' && item.tier === 'offering')).toBe(false);
  });

  it('Hermes conta competições com 12 vitórias seguidas, e o Ápice é a maior sequência de uma competição só', () => {
    const hermes = PANTEAO_GOD_BY_ID.get('hermes')!;
    expect(hermes.goals).toMatchObject({ offering: 29, blessing: 40, apex: 15 });
    const comps = [11, 12, 14, 15].map((streak, index) => competition({ completedAt: LATE + index * 1000, goalsAgainst: 2, career: { bestWinStreak: streak } }));
    const hermesProgress = panteaoProgress(comps).get('hermes')!;
    expect(hermesProgress.value).toBe(3);
    expect(hermesProgress.peak).toBe(15);
    expect(panteaoEarnedTiers(panteaoProgress(comps)).some(item => item.godId === 'hermes' && item.tier === 'apex')).toBe(true);
    expect(panteaoProgress([competition({ completedAt: LATE, goalsAgainst: 2, career: { bestWinStreak: 14 } })]).get('hermes')!.peak).toBe(14);
    // O Ápice só conta no Imortal.
    expect(panteaoProgress([competition({ completedAt: LATE, difficultyId: 'legendary', career: { bestWinStreak: 15 } })]).get('hermes')!.peak).toBe(0);
    // E pede uma campanha limpa: sofrer mais de 3 gols tira o Ápice, mesmo com a sequência.
    expect(panteaoProgress([competition({ completedAt: LATE, goalsAgainst: 6, career: { bestWinStreak: 15 } })]).get('hermes')!.peak).toBe(0);
    expect(panteaoProgress([competition({ completedAt: LATE, goalsAgainst: 3, career: { bestWinStreak: 15 } })]).get('hermes')!.peak).toBe(15);
  });

  it('o Progresso em Dobro multiplica toda prova, inclusive o Ápice, que continua só no Imortal', () => {
    const at = LATE;
    const plain = panteaoProgress([competition({ completedAt: at, career: { longRangeGoals: 10 } })]).get('zeus')!;
    const doubled = panteaoProgress([competition({ completedAt: at, amuletWeight: 2, career: { longRangeGoals: 10 } })]).get('zeus')!;
    expect(doubled.value).toBe(plain.value * 2);
    expect(doubled.peak).toBe(plain.peak * 2);
    const titles = (weight: number) => panteaoProgress([competition({ completedAt: at, champion: true, goalsAgainst: 1, amuletWeight: weight })]).get('hades')!.value;
    expect(titles(2)).toBe(titles(1) * 2);
    expect(panteaoProgress([competition({ completedAt: at, champion: true, goalsAgainst: 0, amuletWeight: 2 })]).get('hades')!.peak).toBe(2);
    expect(panteaoProgress([competition({ completedAt: at, champion: true, amuletWeight: 2 })]).get('demeter')!.value).toBe(2);
    expect(panteaoProgress([competition({ completedAt: at, goalsAgainst: 1, amuletWeight: 2, career: { bestWinStreak: 8 } })]).get('hermes')!.peak).toBe(16);
    const legendary = panteaoProgress([competition({ completedAt: at, difficultyId: 'legendary', career: { longRangeGoals: 40 } })]).get('zeus')!;
    expect(legendary.value).toBeGreaterThan(0);
    expect(legendary.peak).toBe(0);
  });

  it('cada deus que pode ser patrono tem a sua foto de perfil, e só as chaves dos doze valem', () => {
    const patrons = PANTEAO_GODS.filter(god => god.id !== 'prometeu').map(god => god.id);
    expect(PATRON_AVATARS.map(avatar => avatar.godId)).toEqual(patrons);
    for (const avatar of PATRON_AVATARS) {
      const key = profilePatronAvatarKey(avatar.godId);
      expect(profilePatronGodIdFromAvatarKey(key)).toBe(avatar.godId);
      expect(normalizeProfileAvatarKey(key)).toBe(key);
      expect(existsSync(join(__dirname, '../../client/public/avatars/olimpo', `${avatar.godId}.webp`)), avatar.godId).toBe(true);
    }
    expect(profilePatronGodIdFromAvatarKey('olimpo:prometeu')).toBeNull();
    expect(profilePatronGodIdFromAvatarKey('olimpo:../zeus')).toBeNull();
    expect(normalizeProfileAvatarKey('olimpo:qualquer')).not.toBe('olimpo:qualquer');
  });

  it('o desconto do patrono fica perto de 30% em todos os deuses, nunca zera e nunca sobe a meta', () => {
    for (const god of PANTEAO_GODS.filter(item => item.id !== 'prometeu')) {
      for (const tier of ['offering', 'blessing'] as const) {
        const base = god.goals[tier];
        const withPatron = panteaoGoal(god, tier, god.id)!;
        expect(withPatron, `${god.id} ${tier}`).toBeGreaterThanOrEqual(1);
        expect(withPatron, `${god.id} ${tier}`).toBeLessThan(base);
        // Metas pequenas arredondam para o inteiro mais perto (no pior caso 0,5 de diferença), as grandes de 5 em 5.
        const cut = 1 - withPatron / base;
        expect(cut, `${god.id} ${tier} ${base} -> ${withPatron}`).toBeGreaterThan(0.2);
        expect(cut, `${god.id} ${tier} ${base} -> ${withPatron}`).toBeLessThan(0.4);
      }
      expect(panteaoGoal(god, 'apex', god.id)).toBe(god.goals.apex);
    }
  });
});
