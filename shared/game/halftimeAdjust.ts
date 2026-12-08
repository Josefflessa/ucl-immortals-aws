// Ajuste do intervalo (45'): a mesma regra no solo e no online. O servidor valida o pedido do cliente e monta o time.
import { rebuildTeamChemistry, type HalftimeSnapshot, type HalftimeSubstitution, type MatchEvent, type MatchResult, type PlayerCard, type Team } from './gameEngine';
import { getFormation } from './formationVariants';
import { TACTICS } from './gameData';
import { formationAllowed, tacticAllowed, type RuleSet } from './ruleset/types';

export const MAX_HALFTIME_SUBS = 5;

/** O que o jogador manda ao apertar Pronto: a ordem completa do elenco (11 primeiros em campo) e os ajustes. */
export interface HalftimeAdjustment {
  playerIds: string[];
  formationId: string;
  playStyle: string;
  captain: string | null;
  penaltyTaker: string | null;
  freeKickTaker: string | null;
}

export type HalftimeAdjustResult = { ok: true; team: Team; subs: HalftimeSubstitution[] } | { ok: false; error: string };

/** Expulsos e lesionados do 1º tempo, mais quem já não podia jogar no apito inicial. */
export function halftimeUnavailableIds(events: readonly MatchEvent[], teamId: string, kickoffUnavailable: readonly string[] = []): { out: Set<string>; red: Set<string> } {
  const red = new Set<string>();
  const out = new Set(kickoffUnavailable);
  for (const ev of events) {
    if (ev.teamId !== teamId || !ev.playerId) continue;
    if (ev.type === 'red') { red.add(ev.playerId); out.add(ev.playerId); }
    if (ev.type === 'injury') out.add(ev.playerId);
  }
  return { out, red };
}

const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 100;

/** Valida o pedido contra o time do apito inicial e devolve o time ajustado e as trocas (XI inicial × XI novo, na ordem). */
export function applyHalftimeAdjustment(
  team: Team, events: readonly MatchEvent[], kickoffUnavailable: readonly string[] | undefined, request: unknown, rules?: RuleSet | null,
): HalftimeAdjustResult {
  const fail = (error: string): HalftimeAdjustResult => ({ ok: false, error });
  const req = request as Partial<HalftimeAdjustment> | null;
  if (!req || !Array.isArray(req.playerIds) || !req.playerIds.every(isId)) return fail('Ajuste inválido.');
  const byId = new Map(team.players.map(card => [card.id, card]));
  if (req.playerIds.length !== team.players.length || new Set(req.playerIds).size !== req.playerIds.length || !req.playerIds.every(id => byId.has(id))) return fail('Elenco inválido.');

  const formationId = req.formationId ?? team.formationId;
  if (!isId(formationId) || !getFormation(formationId)) return fail('Formação inválida.');
  if (formationId !== team.formationId && !formationAllowed(rules, formationId)) return fail('Essa formação não está liberada nesta competição.');
  const playStyle = req.playStyle ?? team.playStyle ?? 'balanced';
  if (!TACTICS.some(tactic => tactic.id === playStyle)) return fail('Tática inválida.');
  if (playStyle !== (team.playStyle ?? 'balanced') && !tacticAllowed(rules, playStyle)) return fail('Essa tática não está liberada nesta competição.');

  const players = req.playerIds.map(id => byId.get(id)!);
  const startIds = new Set(team.players.slice(0, 11).map(card => card.id));
  const nowStart = players.slice(0, 11);
  const entering = nowStart.filter(card => !startIds.has(card.id));
  const leaving = team.players.slice(0, 11).filter(card => !nowStart.some(now => now.id === card.id));
  if (entering.length > MAX_HALFTIME_SUBS) return fail(`Só cabem ${MAX_HALFTIME_SUBS} trocas.`);
  const { out, red } = halftimeUnavailableIds(events, team.id, kickoffUnavailable);
  if (leaving.some(card => red.has(card.id))) return fail('Jogador expulso não pode ser substituído.');
  if (entering.some(card => out.has(card.id))) return fail('Jogador indisponível não pode entrar.');

  const holder = (value: unknown, outfieldOnly: boolean): string | undefined | false => {
    if (value == null) return undefined;
    return nowStart.find(card => card.id === value && (!outfieldOnly || card.position !== 'GK'))?.id ?? false;
  };
  const captain = holder(req.captain, false);
  const penaltyTaker = holder(req.penaltyTaker, true);
  const freeKickTaker = holder(req.freeKickTaker, true);
  if (captain === false || penaltyTaker === false || freeKickTaker === false) return fail('Função inválida.');

  const adjusted = rebuildTeamChemistry({ ...team, players, formationId, playStyle, captain, penaltyTaker, freeKickTaker });
  return { ok: true, team: adjusted, subs: entering.map((card, index) => ({ outId: leaving[index].id, inId: card.id })) };
}

/** Snapshot que cabe em JSON (o Map de lesões frágeis vira objeto) para viver na sala e ir ao cliente. */
export type SerializedHalftimeSnapshot = Omit<HalftimeSnapshot, 'fragilInjurySchedule'> & { fragilInjurySchedule: Record<string, number> };

export const serializeHalftimeSnapshot = (snapshot: HalftimeSnapshot): SerializedHalftimeSnapshot =>
  ({ ...snapshot, fragilInjurySchedule: Object.fromEntries(snapshot.fragilInjurySchedule) });

export const reviveHalftimeSnapshot = (snapshot: SerializedHalftimeSnapshot): HalftimeSnapshot =>
  ({ ...snapshot, fragilInjurySchedule: new Map(Object.entries(snapshot.fragilInjurySchedule ?? {})) });

/** O 2º tempo já jogado de uma partida do intervalo online: os times como entraram e o resultado completo. */
export interface HalftimeSecond { teams: [Team, Team]; result: MatchResult }

/** Visão de uma partida no intervalo online: todos veem quem está pronto; os dois donos recebem o 1º tempo para ajustar e, com os dois prontos, o 2º tempo. */
export interface HalftimeRoomView {
  homeTeamId: string;
  awayTeamId: string;
  readyTeamIds: string[];
  snapshot?: SerializedHalftimeSnapshot;
  second?: HalftimeSecond;
}

export interface HalftimeChanges {
  subs: Array<{ out: PlayerCard; in: PlayerCard }>;
  formation: { from: string; to: string } | null;
  playStyle: { from: string; to: string } | null;
}

/** O que mudou num time entre o apito do 1º tempo e o 2º tempo: trocas (XI antes × depois, na ordem), formação e tática. */
export function halftimeChanges(before: Team, after: Team): HalftimeChanges {
  const beforeXI = before.players.slice(0, 11);
  const afterXI = after.players.slice(0, 11);
  const entering = afterXI.filter(card => !beforeXI.some(b => b.id === card.id));
  const leaving = beforeXI.filter(card => !afterXI.some(a => a.id === card.id));
  const style = (team: Team) => team.playStyle ?? 'balanced';
  return {
    subs: entering.map((card, index) => ({ out: leaving[index], in: card })).filter(sub => sub.out),
    formation: before.formationId !== after.formationId ? { from: before.formationId, to: after.formationId } : null,
    playStyle: style(before) !== style(after) ? { from: style(before), to: style(after) } : null,
  };
}

export const hasHalftimeChanges = (changes: HalftimeChanges): boolean => changes.subs.length > 0 || !!changes.formation || !!changes.playStyle;
