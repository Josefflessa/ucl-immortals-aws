import { describe, expect, it } from 'vitest';
import { advanceKnockoutBracket, createKnockoutBracket } from '@shared/game/gameEngine';
import { DEFAULT_COMPETITION_FORMAT } from '@shared/game/competition';
import { drawScenesFor, playoffDrawBands, round16DrawBands, type ResolveTeam } from './drawData';

const standings = Array.from({ length: 36 }, (_, i) => ({
  teamId: `T${i + 1}`, teamName: `Team ${i + 1}`, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0,
}));
const resolve: ResolveTeam = id => ({ crestId: id.toLowerCase(), name: `Time ${id.slice(1)}`, mine: id === 'T11' });
const rankOf = (id: string) => Number(id.slice(1));

/** Fecha os playoffs com o mandante da ida vencendo e avança, o que faz o sorteio das oitavas sair. */
function playedBracket(qualifiedTeams = 24) {
  const bracket: any = createKnockoutBracket(standings, { ...DEFAULT_COMPETITION_FORMAT, qualifiedTeams });
  for (const tie of bracket.playoffs) { tie.played = true; tie.result = { winner: tie.homeTeamId }; }
  advanceKnockoutBracket(bracket);
  return bracket;
}

describe('draw scenes from the real bracket', () => {
  it('standard format: four playoff bands of two, matching the drawn ties', () => {
    const bracket: any = createKnockoutBracket(standings);
    const bands = playoffDrawBands(bracket, resolve);
    expect(bands).toHaveLength(4);
    expect(bands.map(band => band.seeds.map(team => team.rank))).toEqual([[9, 10], [11, 12], [13, 14], [15, 16]]);
    expect(bands.map(band => band.pool.map(team => team.rank))).toEqual([[23, 24], [21, 22], [19, 20], [17, 18]]);
    bands.forEach(band => {
      expect([...band.pairs].sort()).toEqual([0, 1]);
      band.seeds.forEach((seed, i) => {
        const opp = band.pool[band.pairs[i]];
        // The drawn opponent really is the opponent in the bracket.
        expect(bracket.playoffs.some((tie: any) => [tie.homeTeamId, tie.awayTeamId].sort().join() === [`T${seed.rank}`, `T${opp.rank}`].sort().join())).toBe(true);
      });
    });
    expect(bands[1].seeds[0].mine).toBe(true);
  });

  it('custom qualification line (20 teams): one band of four', () => {
    const bracket: any = createKnockoutBracket(standings, { ...DEFAULT_COMPETITION_FORMAT, qualifiedTeams: 20 });
    const bands = playoffDrawBands(bracket, resolve);
    expect(bands).toHaveLength(1);
    expect(bands[0].seeds.map(team => team.rank)).toEqual([13, 14, 15, 16]);
    expect(bands[0].pool.map(team => team.rank)).toEqual([17, 18, 19, 20]);
    expect([...bands[0].pairs].sort()).toEqual([0, 1, 2, 3]);
  });

  it('no playoff line (16 teams) and direct knockout have nothing to draw', () => {
    const bracket16: any = createKnockoutBracket(standings, { ...DEFAULT_COMPETITION_FORMAT, qualifiedTeams: 16 });
    expect(drawScenesFor(bracket16, 'league_knockout', resolve)).toEqual({ playoffs: [], round16: [] });
    const bracket: any = createKnockoutBracket(standings);
    expect(drawScenesFor(bracket, 'knockout', resolve)).toEqual({ playoffs: [], round16: [] });
  });

  it('round of 16: four pairs in broadcast order, only after the draw', () => {
    const pending: any = createKnockoutBracket(standings);
    expect(round16DrawBands(pending, resolve)).toEqual([]);
    const bracket = playedBracket();
    const bands = round16DrawBands(bracket, resolve);
    expect(bands.map(band => band.seeds.map(team => team.rank))).toEqual([[7, 8], [5, 6], [3, 4], [1, 2]]);
    expect(bands.map(band => band.label)).toEqual(['7–8 × 9–24', '5–6 × 11–22', '3–4 × 13–20', '1–2 × 15–18']);
    bands.forEach(band => {
      band.seeds.forEach((seed, i) => {
        const opp = band.pool[band.pairs[i]];
        expect(bracket.round16.some((tie: any) => [tie.homeTeamId, tie.awayTeamId].sort().join() === [`T${seed.rank}`, `T${opp.rank}`].sort().join())).toBe(true);
        expect(rankOf(`T${opp.rank}`)).toBeGreaterThan(8);
      });
    });
  });

  it('round of 16 draw is not offered for other qualification lines', () => {
    expect(round16DrawBands(playedBracket(20), resolve)).toEqual([]);
  });
});
