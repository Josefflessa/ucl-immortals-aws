// 🎓 Filosofia de Jogo on the screens: a node bought through the real seat rule must change the
// numbers Meu Time shows (squadEffectiveStats) and the player sheet (buildPlayerSheet), including
// the chemistry nodes, the Prime Assinatura and the competition counters behind Patrocínio.
import { describe, expect, it } from 'vitest';
import { applyApostadorWins, applyMercenarioProgress, generateBotTeam, stripVariant, type PlayerCard, type Team } from '@shared/game/gameEngine';
import { unlockMasteryNode, type PlayerSeat } from '@shared/game/seatRules';
import { teamEffectiveStats } from './squadEffectiveStats';
import { buildPlayerSheet } from '../components/game/player-sheet/playerSheetModel';
import { integratedTeamSourceValues, variantDetails, withIntegratedTraitBonuses } from '../components/game/BuffBreakdown';
import { getCardVariants, getPlayerCardVariantDescription } from '../components/game/PlayerCard';

const open = { shopOpen: true, roundKey: 'L1' };
const seat = (team: Team, points: number) =>
  ({ team, points, pendingPack: null, pendingPackReveal: null, pendingUniquePack: null } as PlayerSeat);
const withCard = (team: Team, index: number, patch: Partial<PlayerCard>): Team =>
  ({ ...team, players: team.players.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
function buy(team: Team, ...nodes: string[]): Team {
  let current = seat(team, 0);
  for (const node of nodes) {
    const result = unlockMasteryNode(current, open, node as never);
    if (!result.ok) throw new Error(`unlock ${node}`);
    current = result.seat;
  }
  return current.team;
}
const sheet = (team: Team, index: number) => buildPlayerSheet({
  player: team.players[index], players: team.players, index, coachId: team.coachId, formationId: team.formationId,
  captainId: team.captain,
  coachPrime: team.coachPrime, coachMastery: team.coachMastery, credits: team.credits,
});
function base(coachId: string): Team {
  const team = generateBotTeam('Filosofia FC', 0.7);
  return { ...team, isBot: false, coachId, credits: 0, philosophyRaw: 100, players: team.players.map(p => stripVariant(p)) };
}

describe('Filosofia on Meu Time and the player sheet', () => {
  it('descreve todas as derrotas da competição para Resiliente', () => {
    const team = withCard(base('klopp'), 11, { resiliente: true, resilienteDefeats: 2 });
    const model = sheet(team, 11);
    const variant = getCardVariants(model.player).find(item => item.key === 'resiliente')!;
    const details = variantDetails(variant, model, model.charBoost);
    expect(details.chips[0].text).toBe('+16 EM CADA ATRIBUTO');
    expect(details.description).toBe('Ganha +8 em todos os atributos por derrota do time na competição.');
  });

  it('a bought Princípio raises the card in Meu Time and keeps its delta linked to that characteristic', () => {
    const team = withCard(base('klopp'), 9, { goleador: true, goleadorGoals: 6 });
    const id = team.players[9].id;
    const after = buy(team, 'p_goleador');
    expect(teamEffectiveStats(after, false, 0)[id].overall).toBeGreaterThan(teamEffectiveStats(team, false, 0)[id].overall);
    const model = sheet(after, 9);
    expect(model.eff.overall).toBeGreaterThan(sheet(team, 9).eff.overall);
    expect(model.charBoost?.sources.some(source => source.type === 'maestria' && source.integratedTrait === 'goleador' && source.integratedForId === id)).toBe(true);
  });

  it('a chemistry node changes the team chemistry the sheet reads', () => {
    let team = withCard(base('guardiola'), 5, { improvisador: true });
    team = withCard(team, 0, { position: 'ST', secondaryPositions: [] });
    const after = buy(team, 'p_coringa', 'p_improvisador');
    expect(sheet(after, 5).chemBonuses.improvisador ?? 0).toBeGreaterThan(0);
    expect(after.totalChemistry).toBeGreaterThan(team.totalChemistry);
  });

  it('Banco Forte appears as +6 chemistry in the squad source and the 12º Homem player sheet', () => {
    let team = withCard(base('mourinho'), 11, { decimoHomem: true });
    team = buy(team, 'p_forasteiro', 'p_decimoHomem');
    const model = sheet(team, 11);
    expect(model.chemBonuses.decimoHomem).toBe(6);
    expect(model.chemistryPerTrait.decimoHomem).toBe(6);
    const variant = getCardVariants(model.player).find(item => item.key === 'decimoHomem')!;
    expect(variantDetails(variant, model, model.charBoost).chips.some(chip => chip.text === '+6 QUÍMICA GERAL')).toBe(true);
    expect(getPlayerCardVariantDescription(model.player, model.masteryNodes)).toContain('+6 de química geral');
  });

  it('Braçadeira reports the actual captain value in the player sheet (base ×3, plus ×1 per win)', () => {
    let team = withCard(base('mourinho'), 5, { capitaoNato: true });
    team = { ...team, captain: team.players[5].id };
    team = buy(team, 'p_forasteiro', 'p_decimoHomem', 'p_capitaoNato');
    const captainSheet = sheet(team, 5);
    expect(captainSheet.captain?.amount).toBe(9);
    expect(sheet(team, 0).captain?.amount).toBe(9);
    // Two wins as captain add ×2 to the multiplier (×3 → ×5).
    const veteran = withCard(team, 5, { capitaoNato: true, capitaoNatoWins: 2 });
    expect(sheet(veteran, 5).captain?.amount).toBe(15);
    expect(sheet(veteran, 0).captain?.amount).toBe(15);
  });

  it('Arca Cheia integrates Noé’s upgraded gain into the Noé source', () => {
    let team = withCard(base('mourinho'), 5, { noe: true });
    team = buy(team, 'p_humilde', 'p_noe');
    const model = sheet(team, 5);
    const noe = model.charBoost?.sources.find(source => source.type === 'noe' && source.fromId === model.player.id);
    const mastery = model.charBoost?.sources.find(source => source.type === 'maestria' && source.integratedTrait === 'noe' && source.integratedForId === model.player.id);
    expect(noe?.flatAll).toBeGreaterThan(0);
    expect(mastery?.flatAll).toBeGreaterThan(0);
    expect(model.charBoost?.sources.some(source => source.type === 'maestria' && source.fromName === 'Arca Cheia' && !source.integratedTrait)).toBe(false);
    const variant = getCardVariants(model.player).find(item => item.key === 'noe')!;
    const details = withIntegratedTraitBonuses(variant, variantDetails(variant, model, model.charBoost), model, model.charBoost);
    expect(details.chips.some(chip => chip.text === '+50 EM TUDO')).toBe(true);
    expect(getPlayerCardVariantDescription(model.player, model.masteryNodes)).toContain('+5 em todos os atributos');
  });

  it('Garçom chip count the node once and match the description', () => {
    const chip = (team: Team, key: string) => {
      const model = sheet(team, 9);
      const variant = getCardVariants(model.player).find(item => item.key === key)!;
      return withIntegratedTraitBonuses(variant, variantDetails(variant, model, model.charBoost), model, model.charBoost).chips[0].text;
    };
    const garcom = withCard(base('klopp'), 9, { garcom: true, garcomAssists: 4 });
    expect(chip(garcom, 'garcom')).toBe('+4 EM CADA ATRIBUTO');
    expect(chip(buy(garcom, 'p_garcom'), 'garcom')).toBe('+8 EM CADA ATRIBUTO');
  });

  it('shows Humilde’s team upgrade inside the matching incoming characteristic row', () => {
    let team = base('mourinho');
    team = withCard(team, 0, { humilde: true, rarity: 'bronze' });
    team = withCard(team, 1, { rarity: 'bronze' });
    team = withCard(team, 2, { rarity: 'silver' });
    team = { ...team, players: team.players.map((player, index) => index < 3 ? player : { ...player, rarity: 'gold' }) };
    team = buy(team, 'p_humilde');
    const model = sheet(team, 1);
    const humbleSource = model.charBoost?.sources.find(source => source.type === 'humilde' && source.fromId === team.players[0].id);
    const integrated = model.charBoost && humbleSource
      ? integratedTeamSourceValues(humbleSource, model.charBoost.sources, model.player.id)
      : null;
    expect(integrated?.flatAll).toBe(6);
    expect(model.charBoost?.sources.some(source => source.type === 'maestria' && source.fromName === 'Pés no Chão'
      && source.integratedTrait === 'humilde' && source.integratedForId === model.player.id && source.integratedFromId === team.players[0].id)).toBe(true);
  });

  it('a Conexão aparece na ficha e a Ponte só liga com os dois pilares em campo', () => {
    let team = withCard(base('klopp'), 9, { goleador: true });
    const without = buy(team, 'p_goleador', 'p_resiliente');
    const alone = buy(team, 'p_goleador', 'p_resiliente', 'fome_coletiva');
    // Sem Resiliente em campo, a Ponte Fome Coletiva não liga nada.
    expect(sheet(alone, 9).eff.overall).toBe(sheet(without, 9).eff.overall);
    team = withCard(team, 3, { resiliente: true });
    const linked = buy(team, 'p_goleador', 'p_resiliente', 'fome_coletiva');
    expect(sheet(linked, 9).eff.overall).toBeGreaterThan(sheet(buy(team, 'p_goleador', 'p_resiliente'), 9).eff.overall);
  });

  it('the Prime Assinatura shows on the sheet', () => {
    let team = withCard(base('klopp'), 9, { goleador: true });
    team = withCard(team, 10, { fominha: true });
    const prime = { ...team, coachPrime: true };
    const source = sheet(prime, 0).charBoost?.sources.find(s => s.type === 'maestria');
    expect(source?.fromName).toBe('Heavy Metal');
  });
});
