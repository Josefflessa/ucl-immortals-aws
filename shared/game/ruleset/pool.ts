// O pool de cartas de uma competição personalizada e a checagem de que ele aguenta um draft completo.
import { PLAYERS, FORMATIONS, effectiveSecondaries, type Player } from '../gameData';
import { canPlayDraftPosition } from '../engine/draft';
import { samePrimaryPosition, secondaryPositionMatches } from '../positions';
import { canonicalClubName } from '../crests';
import { squadSizeFor, type RuleSet } from './types';
import { getFormation } from '../formationVariants';

/** Chave dos filtros do pool, para os caches. */
export const poolKey = (rules: Pick<RuleSet, 'pool'>): string => `${rules.pool.rarities.join(',')}|${(rules.pool.nations ?? []).join(',')}|${(rules.pool.clubs ?? []).join(',')}|${rules.pool.minOverall}|${rules.pool.maxOverall}`;

/** Os filtros de país, clube e nota do pool (sem raridade e sem Álbum). Vale também para o que não é carta regular, como as Únicas. */
export function passesPoolFilters(rules: Pick<RuleSet, 'pool'>, player: Player): boolean {
  const { nations, clubs, minOverall, maxOverall } = rules.pool;
  return player.overall >= minOverall && player.overall <= maxOverall
    && (!nations || nations.length === 0 || nations.includes(player.nation))
    && (!clubs || clubs.length === 0 || clubs.includes(canonicalClubName(player.club)));
}

/** Cartas que passam nos filtros do pool. Sem filtro nenhum é o catálogo inteiro, na mesma ordem. */
/** Contratação emergencial no Modo Personalizado: respeita país, clube e nota das regras (a raridade é sempre prata ou bronze). */
export const emergencyCardFilter = (rules: Pick<RuleSet, 'pool'> | null | undefined): ((player: Player) => boolean) | undefined => (rules ? player => passesPoolFilters(rules, player) : undefined);

export function buildPool(rules: Pick<RuleSet, 'pool'>): Player[] {
  const { rarities, minOverall, maxOverall, source, albumIds, nations, clubs } = rules.pool;
  const onlyNations = nations && nations.length > 0 ? new Set(nations) : null;
  const onlyClubs = clubs && clubs.length > 0 ? new Set(clubs) : null;
  const owned = source === 'album' ? new Set(albumIds ?? []) : null;
  return PLAYERS.filter(p => (rarities as readonly string[]).includes(p.rarity) && p.overall >= minOverall && p.overall <= maxOverall && (!onlyNations || onlyNations.has(p.nation)) && (!onlyClubs || onlyClubs.has(canonicalClubName(p.club))) && (!owned || owned.has(p.id)));
}

/**
 * Dá para montar os 11 titulares da formação só com estas cartas, cada uma numa posição em que ela joga, e sobram ao menos
 * 2 para o banco? Emparelhamento exato (uma carta serve a várias posições), não só uma contagem por posição.
 */
export function canFillFormation(cards: readonly Player[], formationId: string, squadSize = 13): boolean {
  return canFillFormationWithRoles(cards, formationId, squadSize, new Map());
}

function canFillFormationWithRoles(cards: readonly Player[], formationId: string, squadSize: number, byRole: Map<string, Player[]>): boolean {
  const formation = getFormation(formationId);
  if (!formation || cards.length < squadSize) return false;
  const eligible = formation.positions.map(position => {
    let matches = byRole.get(position.role);
    if (!matches) {
      matches = cards.filter(card => canPlayDraftPosition(card, position.role));
      byRole.set(position.role, matches);
    }
    return matches;
  });
  if (eligible.some(list => list.length === 0)) return false;
  const owner = new Map<string, number>();
  const place = (slot: number, seen: Set<string>): boolean => {
    for (const card of eligible[slot]) {
      if (seen.has(card.id)) continue;
      seen.add(card.id);
      const current = owner.get(card.id);
      if (current === undefined || place(current, seen)) { owner.set(card.id, slot); return true; }
    }
    return false;
  };
  return formation.positions.every((_, slot) => place(slot, new Set()));
}

export function canFillSharedDraft(cards: readonly Player[], formationIds: readonly string[], squadSize: number, byRole = new Map<string, Player[]>()): boolean {
  const formations = formationIds.map(id => getFormation(id));
  if (formations.some(formation => !formation) || cards.length < formations.length * squadSize) return false;
  const slots = formations.flatMap(formation => formation!.positions.map(position => position.role));
  const eligible = slots.map(role => {
    let matches = byRole.get(role);
    if (!matches) { matches = cards.filter(card => canPlayDraftPosition(card, role)); byRole.set(role, matches); }
    return matches;
  });
  const owner = new Map<string, number>();
  const place = (slot: number, seen: Set<string>): boolean => {
    for (const card of eligible[slot]) {
      if (seen.has(card.id)) continue;
      seen.add(card.id);
      const current = owner.get(card.id);
      if (current === undefined || place(current, seen)) { owner.set(card.id, slot); return true; }
    }
    return false;
  };
  return slots.every((_, slot) => place(slot, new Set()));
}

/** Formações liberadas que o pool das regras consegue montar. É o que decide o que se pode escolher quando o elenco vem do Álbum. */
export function albumPickFormations(rules: Pick<RuleSet, 'pool' | 'build'>): string[] {
  const cards = buildPool(rules);
  const byRole = new Map<string, Player[]>();
  return rules.build.formations.filter(id => canFillFormationWithRoles(cards, id, squadSizeFor(rules), byRole));
}

/** Menor custo de completar as vagas sem repetir cartas. Infinity significa que não há elenco possível. */
export function minimumSquadCost(cards: readonly Player[], roles: readonly string[], reserves: number): number {
  const slots = [...roles, ...Array(Math.max(0, reserves)).fill('*') as string[]];
  if (slots.length === 0) return 0;
  const ordered = [...cards].sort((a, b) => a.overall - b.overall);
  const eligible = (card: Player, role: string) => role === '*' || canPlayDraftPosition(card, role);
  // Em uma solução com N vagas, nenhuma vaga precisa de uma carta além das N mais baratas
  // elegíveis: no máximo N−1 delas podem estar ocupadas pelas outras vagas.
  const candidates = new Map<string, Player>();
  for (const role of Array.from(new Set(slots))) {
    let count = 0;
    for (const card of ordered) {
      if (!eligible(card, role)) continue;
      candidates.set(card.id, card);
      if (++count === slots.length) break;
    }
  }
  const columns = Array.from(candidates.values());
  if (columns.length < slots.length) return Infinity;
  // Algoritmo húngaro para matriz retangular de custos (vagas × cartas).
  const n = slots.length, m = columns.length, inf = 1_000_000;
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), owner = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    owner[0] = i;
    let j0 = 0;
    const min = Array(m + 1).fill(inf), used = Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const row = owner[j0];
      let delta = inf, j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cost = eligible(columns[j - 1], slots[row - 1]) ? columns[j - 1].overall : inf;
        const current = cost - u[row] - v[j];
        if (current < min[j]) { min[j] = current; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      if (delta >= inf / 2) return Infinity;
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[owner[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      }
      j0 = j1;
    } while (owner[j0] !== 0);
    do { const j1 = way[j0]; owner[j0] = owner[j1]; j0 = j1; } while (j0 !== 0);
  }
  return -v[0];
}

function fitsRole(player: Player, role: string): boolean {
  if (role === 'GK') return player.position === 'GK';
  return player.position !== 'GK' && (samePrimaryPosition(player.position, role) || secondaryPositionMatches(effectiveSecondaries(player), role));
}

/** Os 40% de maior nota do pool (craques) ou os 50% de menor nota (azarão). O motor do draft e a validação usam a mesma fatia. */
export function styleSlice(pool: readonly Player[], style: 'strong' | 'modest'): Player[] {
  const sorted = [...pool].sort((a, b) => b.overall - a.overall);
  return style === 'strong' ? sorted.slice(0, Math.ceil(sorted.length * 0.4)) : sorted.slice(Math.floor(sorted.length * 0.5));
}

/** Quantos países (ou clubes) do pool têm cartas para encher uma escolha do draft, que é o que o sorteio por país ou clube precisa. */
export function drawGroupStats(rules: Pick<RuleSet, 'pool' | 'build'>, kind: 'nation' | 'club', pool: readonly Player[] = buildPool(rules)): { total: number; usable: number } {
  const counts = new Map<string, number>();
  for (const p of pool) { const key = kind === 'nation' ? p.nation : canonicalClubName(p.club); counts.set(key, (counts.get(key) ?? 0) + 1); }
  const count = rules.build.method === 'random' ? 6 : rules.build.draftOptions;
  return { total: counts.size, usable: Array.from(counts.values()).filter(n => n >= count).length };
}

/** Cartas a mais, além das vagas, para o draft sempre ter opção em cada rodada. */
const SPARE_PER_ROLE = 3;
const MIN_POOL_SIZE = 30;

export interface PoolViability { ok: boolean; size: number; problems: string[]; /** Quantos humanos o pool aguenta no mesmo draft (sem repetir carta). */ capacity: number }

/**
 * O jogador escolhe a formação depois, então o pool precisa servir TODAS: para cada função, vagas + folga de cartas,
 * e goleiros para o titular, o banco e as opções. Também vale para os bots (11 titulares e um goleiro reserva).
 */
const viabilityCache = new Map<string, PoolViability>();

export function poolViability(rules: Pick<RuleSet, 'pool'> & { build?: Pick<RuleSet['build'], 'formations'> & Partial<Pick<RuleSet['build'], 'reserves'>> }, pool?: readonly Player[]): PoolViability {
  const allowed = rules.build?.formations;
  const formations = allowed ? FORMATIONS.filter(f => allowed.includes(f.id)) : FORMATIONS;
  // O pool do Álbum depende das cartas da conta, então não entra no cache.
  const key = pool || rules.pool.source === 'album' ? null : `${poolKey(rules)}|${formations.map(f => f.id).join(',')}|${rules.build?.reserves ?? 2}`;
  const cached = key ? viabilityCache.get(key) : undefined;
  if (cached) return cached;
  const cards = pool ?? buildPool(rules);
  const problems: string[] = [];
  if (cards.length < MIN_POOL_SIZE) problems.push(`O pool tem poucas cartas (${cards.length}). Afrouxe a nota, as raridades, os países ou os clubes.`);
  const roles = new Set(formations.flatMap(formation => formation.positions.map(pos => pos.role)));
  const have = new Map<string, number>();
  for (const role of Array.from(roles)) have.set(role, cards.filter(p => fitsRole(p, role)).length);
  const missing = new Set<string>();
  let capacity = Math.min(8, Math.floor(cards.length / (11 + (rules.build?.reserves ?? 2))));
  for (const formation of formations) {
    const slots: Record<string, number> = {};
    for (const pos of formation.positions) slots[pos.role] = (slots[pos.role] ?? 0) + 1;
    for (const [role, count] of Object.entries(slots)) {
      const available = have.get(role) ?? 0;
      if (available < count + SPARE_PER_ROLE) missing.add(role === 'GK' ? 'goleiros' : role);
      // Cada humano leva `count` cartas dessa função e o draft precisa sobrar opções.
      capacity = Math.min(capacity, Math.floor((available - SPARE_PER_ROLE) / count));
    }
  }
  if (missing.size > 0) problems.push(`Faltam cartas para as posições: ${Array.from(missing).join(', ')}. Afrouxe a nota, as raridades, os países ou os clubes.`);
  if (problems.length === 0) {
    const byRole = new Map<string, Player[]>();
    const size = 11 + (rules.build?.reserves ?? 2);
    if (formations.some(formation => !canFillFormationWithRoles(cards, formation.id, size, byRole))) {
      problems.push('As cartas não completam todas as posições das formações liberadas. Amplie o pool ou ajuste as formações.');
      capacity = 0;
    } else {
      capacity = Math.min(capacity, ...formations.map(formation => {
        let teams = 0;
        while (teams < capacity && canFillSharedDraft(cards, Array(teams + 1).fill(formation.id), size, byRole)) teams += 1;
        return teams;
      }));
    }
  }
  const result = { ok: problems.length === 0, size: cards.length, problems, capacity: Math.max(0, capacity) };
  if (key) {
    if (viabilityCache.size > 256) viabilityCache.clear();
    viabilityCache.set(key, result);
  }
  return result;
}
