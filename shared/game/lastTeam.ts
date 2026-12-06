// Último time da conta: nome, escudo, técnico e formação da última competição iniciada.
// A tela de escudo oferece repetir esse time e ir direto ao draft (docs/design/features/ultimo-time.md).
// Duas memórias separadas: a competição oficial e a personalizada, porque as regras de um modelo podem
// limitar técnico, formação e escudo, e um modelo restrito não deve apagar o time de uso diário.
import { getCrest } from './crests';
import { COACHES, FORMATIONS } from './gameData';
import { getFormation } from './formationVariants';
import { coachAllowed, crestAllowed, formationPlayable, type RuleSet } from './ruleset';

export interface LastTeam {
  teamName: string;
  crestId: string | null;
  coachId: string;
  formationId: string;
}

export type LastTeamSlot = 'official' | 'custom';
export type LastTeams = Partial<Record<LastTeamSlot, LastTeam>>;

export const TEAM_NAME_MIN = 2;
export const TEAM_NAME_MAX = 20;

/** Competição com regras próprias usa a memória do Personalizado. */
export const lastTeamSlot = (rules: unknown): LastTeamSlot => (rules ? 'custom' : 'official');

/** Valida um time vindo de fora (cliente ou coluna do banco). Id desconhecido ou nome fora do limite invalida o time todo. */
export function normalizeLastTeam(raw: unknown): LastTeam | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const teamName = typeof value.teamName === 'string' ? value.teamName.trim() : '';
  if (teamName.length < TEAM_NAME_MIN || teamName.length > TEAM_NAME_MAX) return null;
  const coachId = typeof value.coachId === 'string' ? value.coachId : '';
  if (!COACHES.some(coach => coach.id === coachId)) return null;
  const formationId = typeof value.formationId === 'string' ? value.formationId : '';
  if (!getFormation(formationId)) return null;
  const crestId = typeof value.crestId === 'string' && getCrest(value.crestId) ? value.crestId : null;
  return { teamName, crestId, coachId, formationId };
}

export function normalizeLastTeams(raw: unknown): LastTeams {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const official = normalizeLastTeam(value.official);
  const custom = normalizeLastTeam(value.custom);
  return { ...(official ? { official } : {}), ...(custom ? { custom } : {}) };
}

export const sameLastTeam = (a: LastTeam | undefined, b: LastTeam): boolean =>
  !!a && a.teamName === b.teamName && a.crestId === b.crestId && a.coachId === b.coachId && a.formationId === b.formationId;

/** O time só depende do que a conta liberou (evento) se usa escudo de seleção ou técnico de evento. Os demais podem aparecer de imediato. */
export function lastTeamNeedsAccountData(team: LastTeam | null | undefined): boolean {
  if (!team) return false;
  return getCrest(team.crestId)?.teamType === 'national-team' || !!COACHES.find(coach => coach.id === team.coachId)?.eventOnly;
}

export interface LastTeamContext {
  ruleSet: RuleSet | null | undefined;
  /** Técnicos de evento que a conta já conquistou. */
  eventCoaches: readonly string[];
  /** Escudos de seleção liberados por evento. */
  unlockedCrests: readonly string[];
  /** Formações calculadas pelo servidor para o Álbum privado da sala. */
  playableFormations?: readonly string[];
}

/**
 * Confere o time salvo contra as regras da competição e o que a conta tem hoje. Devolve null quando o técnico ou a formação
 * não valem mais (o atalho simplesmente não aparece). Escudo que não vale mais vira "sem escudo", porque é só visual.
 */
export function resolveLastTeam(saved: LastTeam | null | undefined, context: LastTeamContext): LastTeam | null {
  const team = normalizeLastTeam(saved);
  if (!team) return null;
  const { ruleSet, eventCoaches, unlockedCrests } = context;
  const coach = COACHES.find(item => item.id === team.coachId);
  if (!coach || (coach.eventOnly && !eventCoaches.includes(coach.id)) || !coachAllowed(ruleSet, coach.id)) return null;
  if (!formationPlayable(ruleSet, team.formationId, context.playableFormations)) return null;
  const crest = getCrest(team.crestId);
  const crestUsable = !!crest && crestAllowed(ruleSet, crest.id) && (crest.teamType !== 'national-team' || unlockedCrests.includes(crest.id));
  return { ...team, crestId: crestUsable ? team.crestId : null };
}
