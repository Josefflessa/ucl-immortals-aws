// Time dos Sonhos da conta: XI fixado no Perfil com cartas do Álbum + montagem pronta para X1 Relâmpago.
// Reutiliza catálogos, formações, química e bônus de Álbum do motor oficial.
import { ALL_UNIQUE_CARDS, COACHES, FORMATIONS, PLAYERS, TACTICS, getCompetitionAlbumBonus, type Player } from './gameData';
import type { AlbumLevel } from './album';
import { PLAYABLE_CRESTS } from './crests';
import { samePrimaryPosition, secondaryPositionMatches } from './positions';
import { calculateChemistry, getPlayerEffectiveStats } from './engine/chemistry';
import { captainBoostFromStarters } from './engine/strength';
import { simulateMatch } from './engine/matchSim';
import type { PlayerCard, Team } from './engine/teamModel';

export type DreamTeamAlbumLevel = Exclude<AlbumLevel, 1>;

export interface DreamTeam {
  name: string;
  crestId?: string;
  formationId: string;
  coachId: string;
  playStyle: string;
  /** 11 IDs de cartas do Álbum, na ordem exata dos slots da formação. */
  playerIds: string[];
  captain?: string;
  penaltyTaker?: string;
  freeKickTaker?: string;
  /** Níveis de estrela (★2 a ★5) validados pelo servidor ao salvar. */
  albumLevels?: Partial<Record<string, DreamTeamAlbumLevel>>;
  updatedAt?: number;
}

export interface DreamTeamOwnerCosmetics {
  id: string;
  displayName: string;
  pitchKey?: string | null;
  goalSkinKey?: string | null;
  clashSkinKey?: string | null;
}

/** O X1 é uma final em campo neutro, inclusive na prorrogação e nos pênaltis. */
export function simulateDreamTeamDuel(playerTeam: Team, opponent: Team) {
  return simulateMatch(playerTeam, opponent, true, true);
}

const VALID_CRESTS = new Set(PLAYABLE_CRESTS.map(c => c.id));
const VALID_FORMATIONS = new Set(FORMATIONS.map(f => f.id));
const VALID_COACHES = new Set(COACHES.map(c => c.id));
const VALID_TACTICS = new Set(TACTICS.map(t => t.id));

let catalogByIdCache: Map<string, Player> | null = null;
export function dreamTeamCardById(id: string): Player | undefined {
  if (!catalogByIdCache) {
    catalogByIdCache = new Map<string, Player>();
    for (const p of PLAYERS) catalogByIdCache.set(p.id, p);
    for (const u of ALL_UNIQUE_CARDS) catalogByIdCache.set(u.id, u);
  }
  return catalogByIdCache.get(id);
}

/** Valida e limpa o payload do Time dos Sonhos. Devolve null se faltarem campos essenciais ou 11 cartas válidas únicas. */
export function normalizeDreamTeam(raw: unknown): DreamTeam | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  if (name.length < 2) return null;
  const formationId = typeof obj.formationId === 'string' && VALID_FORMATIONS.has(obj.formationId) ? obj.formationId : null;
  const coachId = typeof obj.coachId === 'string' && VALID_COACHES.has(obj.coachId) ? obj.coachId : null;
  if (!formationId || !coachId) return null;
  const playStyle = typeof obj.playStyle === 'string' && VALID_TACTICS.has(obj.playStyle) ? obj.playStyle : 'balanced';
  const crestId = typeof obj.crestId === 'string' && VALID_CRESTS.has(obj.crestId) ? obj.crestId : undefined;

  if (!Array.isArray(obj.playerIds) || obj.playerIds.length !== 11) return null;
  const playerIds: string[] = [];
  const seen = new Set<string>();
  for (const id of obj.playerIds) {
    if (typeof id !== 'string' || seen.has(id) || !dreamTeamCardById(id)) return null;
    seen.add(id);
    playerIds.push(id);
  }

  const pickRole = (value: unknown) => (typeof value === 'string' && seen.has(value) ? value : undefined);
  const captain = pickRole(obj.captain);
  const penaltyTaker = pickRole(obj.penaltyTaker);
  const freeKickTaker = pickRole(obj.freeKickTaker);

  let albumLevels: Partial<Record<string, DreamTeamAlbumLevel>> | undefined;
  if (obj.albumLevels && typeof obj.albumLevels === 'object' && !Array.isArray(obj.albumLevels)) {
    const clean: Partial<Record<string, DreamTeamAlbumLevel>> = {};
    for (const [cardId, lvl] of Object.entries(obj.albumLevels as Record<string, unknown>)) {
      if (seen.has(cardId) && (lvl === 2 || lvl === 3 || lvl === 4 || lvl === 5)) clean[cardId] = lvl;
    }
    if (Object.keys(clean).length > 0) albumLevels = clean;
  }

  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? Math.floor(obj.updatedAt) : undefined;
  return {
    name,
    ...(crestId ? { crestId } : {}),
    formationId,
    coachId,
    playStyle,
    playerIds,
    ...(captain ? { captain } : {}),
    ...(penaltyTaker ? { penaltyTaker } : {}),
    ...(freeKickTaker ? { freeKickTaker } : {}),
    ...(albumLevels ? { albumLevels } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

/** Resolve as 11 cartas do Time dos Sonhos com o nível de estrela do Álbum embutido para exibição e simulação. */
export function resolveDreamTeamPlayers(dream: DreamTeam): Player[] {
  return dream.playerIds
    .map(id => {
      const base = dreamTeamCardById(id);
      if (!base) return null;
      const lvl = dream.albumLevels?.[id];
      return lvl ? { ...base, competitionAlbumLevel: lvl } : { ...base };
    })
    .filter((p): p is Player => p !== null);
}

/** Constrói um `Team` completo do motor para rodar o X1 Relâmpago (LivePitch + simulateMatch). */
export function buildDreamTeamForMatch(dream: DreamTeam, owner: DreamTeamOwnerCosmetics, isBot: boolean): Team {
  const players = resolveDreamTeamPlayers(dream);
  const formation = FORMATIONS.find(f => f.id === dream.formationId) ?? FORMATIONS[0];
  const roles = formation.positions.map(pos => pos.role);
  const chem = calculateChemistry(players, dream.coachId, roles, dream.formationId);
  const cards: PlayerCard[] = players.map(p => ({
    ...p,
    chemistryScore: chem.individual[p.id] ?? 0,
    isOOP: chem.outOfPosition[p.id] ?? false,
  }));
  return {
    id: `dream:${owner.id}`,
    name: dream.name,
    crestId: dream.crestId,
    coachId: dream.coachId,
    formationId: dream.formationId,
    playStyle: dream.playStyle,
    players: cards,
    albumLevels: dream.albumLevels,
    captain: dream.captain,
    penaltyTaker: dream.penaltyTaker,
    freeKickTaker: dream.freeKickTaker,
    totalChemistry: chem.total,
    isBot,
    pitchKey: owner.pitchKey ?? undefined,
    goalSkinKey: owner.goalSkinKey ?? undefined,
    clashSkinKey: owner.clashSkinKey ?? undefined,
  };
}

/** Métricas rápidas do Time dos Sonhos para o cartão no Perfil (overall efetivo médio e química). */
export function dreamTeamSummary(dream: DreamTeam): { overall: number; chemistry: number; formationName: string; coachName: string } {
  const players = resolveDreamTeamPlayers(dream);
  const formation = FORMATIONS.find(f => f.id === dream.formationId) ?? FORMATIONS[0];
  const coach = COACHES.find(c => c.id === dream.coachId) ?? COACHES[0];
  const roles = formation.positions.map(pos => pos.role);
  const chem = calculateChemistry(players, dream.coachId, roles, dream.formationId);
  const captainBoost = captainBoostFromStarters(players, dream.captain) ?? undefined;
  const overall = players.length > 0
    ? Math.round(players.reduce((sum, p, idx) => {
      const eff = getPlayerEffectiveStats(p, chem.individual[p.id] ?? 0, chem.outOfPosition[p.id] ?? false, dream.coachId, chem.total, dream.playStyle, {
        captainBoost,
        formationId: dream.formationId,
        role: roles[idx] ?? p.position,
        isSecondary: chem.secondaryPos[p.id] ?? false,
      });
      return sum + eff.overall;
    }, 0) / players.length)
    : 0;
  return { overall, chemistry: chem.total, formationName: formation.name, coachName: coach.name };
}

/**
 * Monta automaticamente o melhor XI possível a partir das cartas do Álbum para uma formação:
 * prioriza posição natural, depois posição secundária, e maior overall efetivo (base + bônus de estrela).
 */
export function autoPickDreamTeamIds(
  ownedCardIds: readonly string[],
  formationId: string,
  albumLevels?: Partial<Record<string, DreamTeamAlbumLevel>>,
): string[] {
  const formation = FORMATIONS.find(f => f.id === formationId) ?? FORMATIONS[0];
  const pool = ownedCardIds
    .map(id => dreamTeamCardById(id))
    .filter((p): p is Player => !!p);
  const score = (p: Player) => p.overall + (albumLevels?.[p.id] ? getCompetitionAlbumBonus({ competitionAlbumLevel: albumLevels[p.id] }) : 0);
  const sorted = [...pool].sort((a, b) => score(b) - score(a));

  const picked: string[] = [];
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();

  for (const pos of formation.positions) {
    const isGk = pos.role === 'GK';
    const free = (p: Player) => !usedIds.has(p.id) && !usedNames.has(p.shortName) && (isGk ? p.position === 'GK' : p.position !== 'GK');
    const chosen = sorted.find(p => free(p) && samePrimaryPosition(p.position, pos.role))
      ?? sorted.find(p => free(p) && secondaryPositionMatches(p.secondaryPositions ?? [], pos.role))
      ?? sorted.find(free)
      ?? sorted.find(p => !usedIds.has(p.id));
    if (!chosen) break;
    picked.push(chosen.id);
    usedIds.add(chosen.id);
    usedNames.add(chosen.shortName);
  }
  return picked;
}
