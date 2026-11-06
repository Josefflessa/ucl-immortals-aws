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
