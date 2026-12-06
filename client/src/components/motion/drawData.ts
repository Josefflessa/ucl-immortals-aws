// Monta, a partir da chave real (`createKnockoutBracket`), as faixas que a animação do sorteio (`KnockoutDraw`) conta, e diz quais cenas
// o formato tem. Quem liga a animação ao jogo usa só `drawScenesFor`.
import type { DrawBand, DrawTeam } from './KnockoutDraw';

/** O que a animação precisa saber de um time: o escudo, o nome e se é o do jogador. */
export interface DrawTeamInfo { crestId: string; name: string; mine?: boolean }
export type ResolveTeam = (teamId: string) => DrawTeamInfo;

interface TieLike { homeTeamId: string; awayTeamId: string; homeSeed?: number; awaySeed?: number }
interface BracketLike { playoffs?: TieLike[]; round16?: TieLike[]; r16DrawPending?: boolean }

/** Os quatro pares de cabeças das oitavas, na ordem da transmissão (7º/8º primeiro), e a faixa de playoff que cada um enfrenta. */
const R16_PAIRS: { seeds: number[]; label: string }[] = [
  { seeds: [7, 8], label: '7–8 × 9–24' },
  { seeds: [5, 6], label: '5–6 × 11–22' },
  { seeds: [3, 4], label: '3–4 × 13–20' },
  { seeds: [1, 2], label: '1–2 × 15–18' },
];

/** Uma faixa a partir dos duelos dela: o cabeça é o lado de menor posição na tabela. Null se faltar time ou posição. */
function bandOf(ties: TieLike[], resolve: ResolveTeam, label?: string): DrawBand | null {
  const entries: { seed: DrawTeam; opp: DrawTeam }[] = [];
  for (const tie of ties) {
    if (!tie.homeTeamId || !tie.awayTeamId || tie.homeSeed === undefined || tie.awaySeed === undefined) return null;
    const homeIsSeed = tie.homeSeed < tie.awaySeed;
    const seedId = homeIsSeed ? tie.homeTeamId : tie.awayTeamId;
    const oppId = homeIsSeed ? tie.awayTeamId : tie.homeTeamId;
    entries.push({
      seed: { ...resolve(seedId), rank: Math.min(tie.homeSeed, tie.awaySeed) },
      opp: { ...resolve(oppId), rank: Math.max(tie.homeSeed, tie.awaySeed) },
    });
  }
  if (entries.length === 0) return null;
  entries.sort((a, b) => a.seed.rank - b.seed.rank);
  const pool = entries.map(entry => entry.opp).sort((a, b) => a.rank - b.rank);
  return {
    seeds: entries.map(entry => entry.seed),
    pool,
    pairs: entries.map(entry => pool.findIndex(team => team.rank === entry.opp.rank)),
    ...(label ? { label } : {}),
  };
}

/** Sorteio dos playoffs. Formato padrão (oito duelos): quatro faixas de dois. Modo Personalizado (17 a 23 classificados): uma faixa só. */
export function playoffDrawBands(bracket: BracketLike, resolve: ResolveTeam): DrawBand[] {
  const ties = bracket.playoffs ?? [];
  if (ties.length === 0) return [];
  const groups = ties.length === 8 ? [0, 2, 4, 6].map(start => ties.slice(start, start + 2)) : [ties];
  const bands = groups.map(group => bandOf(group, resolve));
  return bands.every((band): band is DrawBand => band !== null) ? bands : [];
}

/** Sorteio das oitavas (só no formato padrão, depois que os playoffs terminam e o sorteio saiu). */
export function round16DrawBands(bracket: BracketLike, resolve: ResolveTeam): DrawBand[] {
  if ((bracket.playoffs?.length ?? 0) !== 8 || bracket.r16DrawPending) return [];
  const ties = bracket.round16 ?? [];
  const bands = R16_PAIRS.map(({ seeds, label }) => bandOf(ties.filter(tie => seeds.includes(Math.min(tie.homeSeed ?? 99, tie.awaySeed ?? 99))), resolve, label));
  return bands.every((band): band is DrawBand => band !== null && band.seeds.length === 2) ? bands : [];
}

/**
 * Quais cenas de sorteio o formato tem. Eliminatória direta (4, 8, 16 ou 32 times) tem chave fixa por posição e não sorteia nada:
 * nesse caso as duas listas vêm vazias e o jogo vai direto à chave.
 */
export function drawScenesFor(bracket: BracketLike, formatId: string, resolve: ResolveTeam): { playoffs: DrawBand[]; round16: DrawBand[] } {
  if (formatId === 'knockout') return { playoffs: [], round16: [] };
  return { playoffs: playoffDrawBands(bracket, resolve), round16: round16DrawBands(bracket, resolve) };
}
