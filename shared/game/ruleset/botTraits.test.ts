import { describe, expect, it } from 'vitest';
import { VARIANT_FLAGS, type VariantFlag } from '../engine/draft';
import { positionGroup } from '../traits';
import { seededRandom, withRandomSource } from '../random';
import { BOT_TRAIT_IGNORED, botTeamFor, botStrengthFor, botTraitWeight, botTraitsAllowed, createStandardRules, validateRuleSet, surpriseRuleSet, ALL_TRAIT_IDS, BOT_DIFFICULTIES, type RuleSet } from './index';

const flagsOf = (player: unknown): string[] => VARIANT_FLAGS.filter(flag => (player as Record<string, unknown>)[flag]);

const botStarters = (rules: RuleSet, teams: number, seed: number) => withRandomSource(seededRandom(seed), () =>
  Array.from({ length: teams }, (_, i) => botTeamFor(rules, `Bot ${i}`).players.slice(0, 11)));

describe('características dos bots', () => {
  it('mantém a força definida pela dificuldade escolhida', () => {
    for (const difficulty of BOT_DIFFICULTIES) {
      const rules = createStandardRules();
      rules.bots.difficulty = difficulty;
      const bots = withRandomSource(seededRandom(81), () => Array.from({ length: 2 }, (_, i) => botTeamFor(rules, `Bot ${i}`)));
      expect(bots.every(bot => bot.botStrength === botStrengthFor(rules))).toBe(true);
    }
  });
  it('permite 100% quando a característica liberada serve para todas as posições', () => {
    const rules = createStandardRules();
    rules.bots.traitChancePct = 100;
    rules.traits.allowed = ['idolo'];
    expect(validateRuleSet(rules).errors).toEqual([]);
    for (const player of botStarters(rules, 3, 81).flat()) expect(flagsOf(player).length).toBeGreaterThan(0);
  });
  it('nunca sorteia uma que o bot não aproveita, nem gol em goleiro ou defensor', () => {
    const rules = createStandardRules();
    rules.bots.traitChancePct = 50;
    for (const team of botStarters(rules, 30, 11)) {
      for (const player of team) {
        for (const flag of flagsOf(player)) {
          expect(BOT_TRAIT_IGNORED.has(flag), `${flag} em ${player.name}`).toBe(false);
          expect(botTraitWeight(flag, player.position), `${flag} em ${player.position}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('respeita a chance, a lista liberada e dá no máximo uma característica por titular comum', () => {
    const rules = createStandardRules();
    rules.bots.traitChancePct = 30;
    rules.traits.allowed = ['goleador', 'garcom', 'noe'];
    const starters = botStarters(rules, 40, 5).flat();
    const marked = starters.filter(player => flagsOf(player).length > 0);
    expect(marked.length / starters.length).toBeGreaterThan(0.15);
    expect(marked.length / starters.length).toBeLessThan(0.4);
    for (const player of marked) {
      expect(flagsOf(player).length).toBeLessThanOrEqual(player.rarity === 'unique' ? 2 : 1);
      for (const flag of flagsOf(player)) expect(rules.traits.allowed).toContain(flag);
    }
    // Goleador só em quem joga na frente ou no meio.
    for (const player of starters.filter(p => flagsOf(p).includes('goleador'))) expect(['GK', 'DEF']).not.toContain(positionGroup(player.position));
  });

  it('o time não repete a mesma característica quando há outras para sortear', () => {
    const rules = createStandardRules();
    rules.bots.traitChancePct = 50;
    const counts = botStarters(rules, 20, 3).map(team => {
      const seen = new Map<string, number>();
      for (const player of team) for (const flag of flagsOf(player)) seen.set(flag, (seen.get(flag) ?? 0) + 1);
      return Math.max(0, ...seen.values());
    });
    expect(Math.max(...counts)).toBeLessThan(5);
  });

  it('sem nenhuma característica útil para bot, o time sai sem marca', () => {
    const rules = createStandardRules();
    rules.bots.traitChancePct = 50;
    rules.traits.allowed = ['magnata', 'apostador'];
    expect(botTraitsAllowed(rules.traits.allowed)).toEqual([]);
    for (const team of botStarters(rules, 8, 2)) expect(team.every(player => flagsOf(player).length === 0)).toBe(true);
  });
});

describe('Sortear regras usa tudo o que o editor oferece', () => {
  const leaves = (value: unknown, path = ''): Array<[string, string]> => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value).flatMap(([key, inner]) => leaves(inner, path ? `${path}.${key}` : key))
    : [[path, JSON.stringify(value)]];
  // Fixas de propósito: versão, opções do Álbum da conta e lance da Única (fora do leilão), que o sorteio não conhece.
  const FIXED = new Set(['version', 'pool.source', 'pool.albumIds', 'build.albumPickMinutes', 'build.overallCap', 'build.auctionMinBids.unique', 'build.hiddenCardInfo']);

  it('mexe em todas as regras (menos as fixas) e sempre valida', () => {
    const seen = new Map<string, Set<string>>();
    for (let seed = 1; seed <= 300; seed += 1) {
      const rules = surpriseRuleSet(seededRandom(seed));
      expect(validateRuleSet(rules).errors, `semente ${seed}`).toHaveLength(0);
      for (const [path, value] of leaves(rules)) {
        if (!seen.has(path)) seen.set(path, new Set());
        seen.get(path)!.add(value);
      }
    }
    const constant = Array.from(seen).filter(([path, values]) => values.size < 2 && !FIXED.has(path)).map(([path]) => path);
    expect(constant).toEqual([]);
  });

  it('sorteia de tudo: método, estilo de escudos, características e filtros do pool', () => {
    const rules = Array.from({ length: 300 }, (_, i) => surpriseRuleSet(seededRandom(i + 1)));
    // Cair no padrão é o último recurso: quase nunca deve acontecer.
    const standard = JSON.stringify(createStandardRules());
    expect(rules.filter(r => JSON.stringify(r) === standard).length).toBeLessThanOrEqual(2);
    expect(new Set(rules.map(r => r.build.method))).toEqual(new Set(['draft', 'random', 'hybrid']));
    expect(new Set(rules.map(r => r.build.crestMode)).size).toBe(3);
    expect(rules.some(r => r.pool.nations.length > 0)).toBe(true);
    expect(rules.some(r => r.pool.clubs.length > 0)).toBe(true);
    expect(rules.some(r => r.traits.allowed.length === 0)).toBe(true);
    expect(rules.some(r => r.traits.allowed.length === ALL_TRAIT_IDS.length)).toBe(true);
    // Sem características liberadas, nem o draft nem os bots sorteiam.
    for (const r of rules.filter(x => x.traits.allowed.length === 0)) expect([r.build.variantChancePct, r.bots.traitChancePct]).toEqual([0, 0]);
    // Níveis altos de bots não somam o máximo de características.
    for (const r of rules.filter(x => x.bots.difficulty === 'legendary' || x.bots.difficulty === 'immortal')) expect(r.bots.traitChancePct).toBeLessThanOrEqual(25);
  });

  it('o nome das características liberadas existe no jogo', () => {
    const known = new Set<string>(VARIANT_FLAGS as readonly VariantFlag[]);
    for (let seed = 1; seed <= 40; seed += 1) for (const id of surpriseRuleSet(seededRandom(seed)).traits.allowed) expect(known.has(id)).toBe(true);
  });
});
