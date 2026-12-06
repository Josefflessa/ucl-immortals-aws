import { describe, expect, it } from 'vitest';
import { COACHES, FORMATIONS } from './gameData';
import { NATIONAL_TEAM_CRESTS, PLAYABLE_CRESTS } from './crests';
import { STANDARD_RULES, cloneRuleSet } from './ruleset';
import { lastTeamNeedsAccountData, lastTeamSlot, normalizeLastTeam, normalizeLastTeams, resolveLastTeam, sameLastTeam, type LastTeam } from './lastTeam';

const regularCoaches = COACHES.filter(coach => !coach.eventOnly);
const eventCoach = COACHES.find(coach => coach.eventOnly);
const clubCrest = PLAYABLE_CRESTS[0].id;
const team: LastTeam = { teamName: 'Imortais FC', crestId: clubCrest, coachId: regularCoaches[0].id, formationId: FORMATIONS[0].id };
const open = { ruleSet: null, eventCoaches: [], unlockedCrests: [] };

describe('último time', () => {
  it('guarda o nome sem espaços nas pontas e recusa nome fora de 2 a 20 letras', () => {
    expect(normalizeLastTeam({ ...team, teamName: '  Imortais FC  ' })?.teamName).toBe('Imortais FC');
    expect(normalizeLastTeam({ ...team, teamName: 'A' })).toBeNull();
    expect(normalizeLastTeam({ ...team, teamName: 'x'.repeat(21) })).toBeNull();
  });

  it('recusa técnico ou formação desconhecidos e troca escudo desconhecido por nenhum', () => {
    expect(normalizeLastTeam({ ...team, coachId: 'nao-existe' })).toBeNull();
    expect(normalizeLastTeam({ ...team, formationId: 'nao-existe' })).toBeNull();
    expect(normalizeLastTeam({ ...team, crestId: 'nao-existe' })?.crestId).toBeNull();
    expect(normalizeLastTeam(null)).toBeNull();
  });

  it('separa as memórias oficial e personalizada e descarta a que for inválida', () => {
    expect(normalizeLastTeams({ official: team, custom: { ...team, coachId: 'x' } })).toEqual({ official: team });
    expect(normalizeLastTeams('lixo')).toEqual({});
    expect(lastTeamSlot(null)).toBe('official');
    expect(lastTeamSlot(STANDARD_RULES)).toBe('custom');
  });

  it('compara dois times campo a campo', () => {
    expect(sameLastTeam(team, { ...team })).toBe(true);
    expect(sameLastTeam(team, { ...team, formationId: FORMATIONS[1].id })).toBe(false);
    expect(sameLastTeam(undefined, team)).toBe(false);
  });

  it('devolve o time quando tudo ainda vale', () => {
    expect(resolveLastTeam(team, open)).toEqual(team);
  });

  it('usa as formações privadas da sala ao recuperar o último time do Álbum', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.method = 'album';
    rules.pool.source = 'album';
    delete rules.pool.albumIds;
    const context = { ...open, ruleSet: rules, playableFormations: [team.formationId] };
    expect(resolveLastTeam(team, context)).toEqual(team);
    expect(resolveLastTeam(team, { ...context, playableFormations: [] })).toBeNull();
  });

  it('só devolve técnico de evento a quem já o conquistou', () => {
    expect(eventCoach).toBeDefined();
    const withEvent = { ...team, coachId: eventCoach!.id };
    expect(resolveLastTeam(withEvent, open)).toBeNull();
    expect(resolveLastTeam(withEvent, { ...open, eventCoaches: [eventCoach!.id] })).toEqual(withEvent);
  });

  it('só espera os dados da conta quando o time usa escudo de seleção ou técnico de evento', () => {
    expect(lastTeamNeedsAccountData(team)).toBe(false);
    expect(lastTeamNeedsAccountData({ ...team, crestId: NATIONAL_TEAM_CRESTS[0].id })).toBe(true);
    expect(lastTeamNeedsAccountData({ ...team, coachId: eventCoach!.id })).toBe(true);
    expect(lastTeamNeedsAccountData(undefined)).toBe(false);
  });

  it('tira o escudo de seleção que a conta não tem mais, sem descartar o time', () => {
    const national = NATIONAL_TEAM_CRESTS[0].id;
    const withNational = { ...team, crestId: national };
    expect(resolveLastTeam(withNational, open)).toEqual({ ...team, crestId: null });
    expect(resolveLastTeam(withNational, { ...open, unlockedCrests: [national] })?.crestId).toBe(national);
  });

  it('respeita as regras do modelo: técnico ou formação bloqueados descartam o time, escudo fora da lista some', () => {
    const rules = cloneRuleSet(STANDARD_RULES);
    rules.build.coaches = [regularCoaches[1].id, regularCoaches[2].id];
    rules.build.formations = [FORMATIONS[0].id];
    rules.build.crestMode = 'chosen';
    rules.build.crests = [PLAYABLE_CRESTS[1].id];
    const custom = { ...open, ruleSet: rules };
    expect(resolveLastTeam(team, custom)).toBeNull();
    const coachOk = { ...team, coachId: regularCoaches[1].id };
    expect(resolveLastTeam(coachOk, custom)).toEqual({ ...coachOk, crestId: null });
    expect(resolveLastTeam({ ...coachOk, formationId: FORMATIONS[1].id }, custom)).toBeNull();
  });
});
