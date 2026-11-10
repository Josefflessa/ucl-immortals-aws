// Resumo da química do XI para o modal da legenda: nível, pontos e vínculos de cada titular.
// Usa o mesmo cálculo do motor (calculateChemistry + getChemistryLinks), sem regra própria.
import type { Player } from '@shared/game/gameData';
import {
  CHEMISTRY_LINK_POINTS, CHEMISTRY_POINTS_PER_LEVEL, getChemistryLinks, individualChemMultiplier,
  type ChemLinkType, type ChemistryBonuses,
} from '@shared/game/gameEngine';

export interface ChemistryLinkView { other: Player; type: ChemLinkType; points: number }

export interface PlayerChemistryRow {
  player: Player;
  level: number;          // 0–3, o nível que o motor aplica
  multiplier: number;     // ex.: 1.1 (+10%) antes da penalidade de posição
  points: number;         // soma dos vínculos que contam (0 fora de posição, exceto Coringa)
  nextLevelAt: number | null; // pontos necessários para o próximo nível (null no máximo)
  outOfPosition: boolean;
  secondary: boolean;
  links: ChemistryLinkView[];
}

export interface ChemistryPair { a: Player; b: Player; type: ChemLinkType; points: number }

export interface TeamChemistrySummary {
  rows: PlayerChemistryRow[];
  linkCounts: Record<ChemLinkType, number>;
  /** Cada dupla com vínculo, uma vez só (o motor já escolhe o vínculo mais forte). */
  pairs: ChemistryPair[];
  bonuses: ChemistryBonuses;
}

export function buildTeamChemistrySummary(
  starters: Player[],
  chemistry: { individual: Record<string, number>; outOfPosition: Record<string, boolean>; secondaryPos: Record<string, boolean>; bonuses: ChemistryBonuses },
): TeamChemistrySummary {
  const links = getChemistryLinks(starters);
  const linkCounts: Record<ChemLinkType, number> = { club: 0, nation: 0, country: 0 };
  links.forEach(link => { linkCounts[link.type] += 1; });

  const rows = starters.map((player, index) => {
    const outOfPosition = !!chemistry.outOfPosition[player.id];
    const level = chemistry.individual[player.id] ?? 0;
    const playerLinks: ChemistryLinkView[] = links
      .filter(link => link.aIndex === index || link.bIndex === index)
      .map(link => {
        const otherIndex = link.aIndex === index ? link.bIndex : link.aIndex;
        return { other: starters[otherIndex], type: link.type, points: CHEMISTRY_LINK_POINTS[link.type] };
      });
    // O motor zera a química individual de quem está fora de posição (Coringa é a exceção).
    const countsPoints = !outOfPosition || !!player.coringa;
    const points = countsPoints ? playerLinks.reduce((sum, link) => sum + link.points, 0) : 0;
    const nextLevel = level + 1;
    return {
      player,
      level,
      multiplier: individualChemMultiplier(level),
      points,
      nextLevelAt: level >= 3 ? null : nextLevel * CHEMISTRY_POINTS_PER_LEVEL,
      outOfPosition,
      secondary: !!chemistry.secondaryPos[player.id],
      links: playerLinks,
    };
  });

  const pairs: ChemistryPair[] = links
    .map(link => ({ a: starters[link.aIndex], b: starters[link.bIndex], type: link.type, points: CHEMISTRY_LINK_POINTS[link.type] }))
    .sort((x, y) => y.points - x.points);

  return { rows, linkCounts, pairs, bonuses: chemistry.bonuses };
}

export interface ChemistryGroup { type: ChemLinkType; members: Player[]; pairs: number; points: number }

/**
 * The pairs of one link type gathered by what they share (one club, one nation, one country of clubs):
 * six Brazilians read as one group of six instead of fifteen pairs. Members keep the lineup order of `pairs`.
 */
export function groupChemistryPairs(pairs: ChemistryPair[], type: ChemLinkType): ChemistryGroup[] {
  const groups: ChemistryGroup[] = [];
  const groupOf = new Map<string, ChemistryGroup>();
  pairs.filter(pair => pair.type === type).forEach(pair => {
    const a = groupOf.get(pair.a.id);
    const b = groupOf.get(pair.b.id);
    let group = a ?? b;
    if (!group) {
      group = { type, members: [], pairs: 0, points: pair.points };
      groups.push(group);
    }
    if (a && b && a !== b) {
      // Two groups that turn out to be the same one: fold b into a.
      b.members.forEach(member => { a.members.push(member); groupOf.set(member.id, a); });
      a.pairs += b.pairs;
      groups.splice(groups.indexOf(b), 1);
      group = a;
    }
    [pair.a, pair.b].forEach(player => {
      if (groupOf.get(player.id) !== group) { group!.members.push(player); groupOf.set(player.id, group!); }
    });
    group.pairs += 1;
  });
  return groups.sort((x, y) => y.members.length - x.members.length || y.pairs - x.pairs);
}
