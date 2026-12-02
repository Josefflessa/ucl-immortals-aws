import { describe, expect, it } from 'vitest';
import { createCompetitionFormat, validateCompetitionFormat, type CompetitionFormat, type CompetitionFormatId } from '../competition';
import { GROUP_LAYOUTS, RULE_PRESETS, STANDARD_RULES, cloneRuleSet, reshapeFormat, switchFormatKind, teamCountOptions, validateRuleSet } from './index';

describe('modelos prontos', () => {
  it('todos validam, têm nome único e o Clássico é o jogo oficial', () => {
    expect(new Set(RULE_PRESETS.map(p => p.id)).size).toBe(RULE_PRESETS.length);
    for (const preset of RULE_PRESETS) expect(validateRuleSet(preset.rules).errors, preset.id).toEqual([]);
    expect(RULE_PRESETS[0].rules).toEqual(STANDARD_RULES);
  });
});

describe('edição do formato', () => {
  const ids: CompetitionFormatId[] = ['league', 'league_knockout', 'groups_knockout', 'knockout'];

  it('aceita até dois turnos nos grupos e ajusta quando há menos times', () => {
    const groups = createCompetitionFormat('groups_knockout');
    const twice = reshapeFormat({ ...groups, groupRounds: 6 });
    expect(twice.groupRounds).toBe(6);
    expect(validateCompetitionFormat(twice)).toBeNull();
    expect(reshapeFormat({ ...groups, groupRounds: 7 }).groupRounds).toBe(6);
  });

  it('toda opção oferecida pela tela forma um formato válido', () => {
    for (const id of ids) {
      const base = createCompetitionFormat(id);
      for (const teamCount of teamCountOptions(base)) {
        const shaped = reshapeFormat({ ...base, teamCount });
        const rules = cloneRuleSet(STANDARD_RULES);
        rules.format = shaped;
        expect(validateRuleSet(rules).errors, `${id} ${teamCount}`).toEqual([]);
      }
    }
    for (const layout of GROUP_LAYOUTS) {
      const shaped = reshapeFormat({ ...createCompetitionFormat('groups_knockout'), ...layout });
      expect(validateCompetitionFormat(shaped), JSON.stringify(layout)).toBeNull();
      expect(shaped.teamCount % 2).toBe(0);
    }
  });

  it('trocar o tipo e mexer em qualquer campo sempre devolve um formato válido', () => {
    let seed = 7;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000;
    let format: CompetitionFormat = createCompetitionFormat('league_knockout');
    for (let i = 0; i < 1500; i++) {
      const roll = rand();
      if (roll < 0.2) format = switchFormatKind(format, ids[Math.floor(rand() * ids.length)]);
      else if (roll < 0.4) format = reshapeFormat({ ...format, teamCount: Math.floor(rand() * 40) });
      else if (roll < 0.55) format = reshapeFormat({ ...format, leagueRounds: Math.floor(rand() * 60), qualifiedTeams: Math.floor(rand() * 30) });
      else if (roll < 0.7) format = reshapeFormat({ ...format, leagueLegs: rand() < 0.5 ? 1 : 2 });
      else if (roll < 0.85) format = reshapeFormat({ ...format, groupRounds: Math.floor(rand() * 9), rewards: { ...format.rewards, reinforcementUntilRound: Math.floor(rand() * 50) } });
      else format = reshapeFormat({ ...format, rewards: { ...format.rewards, reinforcement: (['off', 'round', 'stage', 'round_and_stage'] as const)[Math.floor(rand() * 4)] } });
      const rules = cloneRuleSet(STANDARD_RULES);
      rules.format = format;
      expect(validateRuleSet(rules).errors, JSON.stringify(format)).toEqual([]);
    }
  });
});

describe('playoff e fases de recrutamento', () => {
  it('a primeira fase com oferta nunca é o playoff quando ele não existe', () => {
    const base = createCompetitionFormat('league_knockout');
    const shaped = reshapeFormat({ ...base, qualifiedTeams: 16, rewards: { ...base.rewards, reinforcement: 'stage', reinforcementUntilRound: 1 } });
    expect(shaped.rewards.reinforcementUntilRound).toBe(2);
    const withPlayoff = reshapeFormat({ ...base, qualifiedTeams: 20, rewards: { ...base.rewards, reinforcement: 'stage', reinforcementUntilRound: 1 } });
    expect(withPlayoff.rewards.reinforcementUntilRound).toBe(1);
  });
});
