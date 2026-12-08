// "Surpreenda-me": monta regras sorteadas que sempre validam. Só sorteia o que o editor oferece, nos mesmos limites.
// Cobre todas as seções do editor. Ficam de fora só as regras que dependem do Álbum da conta (fonte de cartas e escolha
// do Álbum), porque o sorteio não conhece as cartas de quem vai jogar.
import { createCompetitionFormat, reinforcementWindowLimit, type CompetitionFormatId } from '../competition';
import {
  SHOP_ITEM_IDS, ALL_CLUBS, ALL_COACH_IDS, ALL_CREST_IDS, ALL_FORMATION_IDS, ALL_NATIONS, ALL_PROJECT_IDS, ALL_TACTIC_IDS, ALL_TRAIT_IDS, BOT_DIFFICULTIES, BOT_GROWTHS,
  CREST_MODES, DRAFT_STYLES, INTENSITY_LEVELS, MIN_COACHES, MIN_CRESTS, MIN_FORMATIONS, MIN_TACTICS, REGULAR_RARITIES, createStandardRules, type RuleSet,
} from './types';
import { GROUP_LAYOUTS, reinforcementModes, reshapeFormat, teamCountOptions } from './formatEdit';
import { AUCTION_RARITIES } from '../auction';
import { BOT_TRAIT_HARD_PCT } from './botTraits';
import { NUMERIC_RULES, validateRuleSet } from './validate';

const FORMAT_IDS: CompetitionFormatId[] = ['league', 'league_knockout', 'groups_knockout', 'knockout'];

/** Tentativas com tudo sorteado antes de largar os filtros do pool (que são o que mais derruba uma combinação). */
const FULL_ATTEMPTS = 10;
const MAX_ATTEMPTS = 20;

/** `rand` devolve [0, 1). Tenta algumas vezes e, se nada validar, devolve o padrão (nunca regras inválidas). */
export function surpriseRuleSet(rand: () => number = Math.random): RuleSet {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const between = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  /** Quantos itens de uma lista com mínimo: a lista inteira com boa chance, senão um número entre o mínimo e o total. */
  const howMany = (min: number, total: number) => (rand() < 0.4 ? total : between(Math.min(min, total), total));
  const stepped = (key: keyof typeof NUMERIC_RULES, lo: number = NUMERIC_RULES[key].min, hi: number = NUMERIC_RULES[key].max) => {
    const { step, min } = NUMERIC_RULES[key];
    const first = Math.ceil((lo - min) / step), last = Math.floor((hi - min) / step);
    return min + (first + Math.floor(rand() * (last - first + 1))) * step;
  };

  /** Formato: tipo, tamanho, rodadas, confrontos, recrutamento e créditos por partida. */
  const surpriseFormat = (): RuleSet['format'] => {
    let f = createCompetitionFormat(pick(FORMAT_IDS));
    if (f.id === 'groups_knockout') {
      const layout = pick(GROUP_LAYOUTS);
      f.groupCount = layout.groupCount;
      f.teamsPerGroup = layout.teamsPerGroup;
      f.groupRounds = between(1, (layout.teamsPerGroup - 1) * 2);
    } else {
      f.teamCount = pick(teamCountOptions(f));
    }
    if (f.id === 'league') f.leagueLegs = pick([1, 2] as const);
    if (f.id === 'league_knockout') {
      f.leagueRounds = between(Math.min(6, f.teamCount - 1), Math.min(14, f.teamCount - 1));
      f.qualifiedTeams = between(16, Math.min(24, f.teamCount));
    }
    if (f.id !== 'league') {
      f.knockoutLegs = pick([1, 2] as const);
      f.finalSingleLeg = rand() < 0.75;
    }
    f = reshapeFormat(f);
    const mode = pick(reinforcementModes(f));
    f.rewards.reinforcement = mode;
    f.rewards.reinforcementOptions = between(3, 6);
    f.rewards.reinforcementUntilRound = mode === 'off' ? null : between(1, reinforcementWindowLimit(f, mode));
    f.rewards.pointsEnabled = rand() < 0.9;
    if (f.id !== 'league') f.rewards.knockoutPointsEnabled = rand() < 0.8;
    const win = 5 * between(10, 40);
    f.rewards.points = { ...f.rewards.points, win, draw: Math.round(win * (0.2 + rand() * 0.4) / 5) * 5, loss: Math.round(win * rand() * 0.2 / 5) * 5, goal: between(0, 10), goalDifference: between(0, 25), cleanSheet: 5 * between(0, 8) };
    return reshapeFormat(f);
  };

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Depois de algumas tentativas sem sucesso, o sorteio deixa de filtrar o pool por país, clube e nota.
    const lenient = attempt >= FULL_ATTEMPTS;
    const r = createStandardRules();
    r.format = surpriseFormat();
    r.tablePoints = { win: between(2, 5), draw: between(0, 2), loss: between(0, 1) };
    r.tableTieBreak = pick(['goalDifference', 'goalsFor', 'wins'] as const);

    r.missionsEnabled = rand() < 0.85;

    r.economy.shopItems = drawSubset(SHOP_ITEM_IDS, howMany(0, SHOP_ITEM_IDS.length), rand);

    // Economia
    r.economy.bets = rand() < 0.8;
    r.economy.startingPoints = stepped('startingPoints', 0, 600);
    if (r.economy.bets) r.economy.betCap = stepped('betCap');
    r.economy.shopPricePct = stepped('shopPricePct', 70, 150);
    r.economy.sellPricePct = stepped('sellPricePct', 70, 150);
    r.economy.sellPlayers = rand() < 0.9;
    r.economy.onlineMarket = rand() < 0.85;
    r.economy.onlineTrades = rand() < 0.85;

    // Partida
    r.match.injuries = pick(INTENSITY_LEVELS);
    r.match.cards = pick(INTENSITY_LEVELS);
    r.match.suspensions = rand() < 0.8;
    r.match.extraTime = rand() < 0.75;
    r.match.chemistry = rand() < 0.85;
    r.match.tacticalPlan = rand() < 0.9;
    r.match.playerGrowth = rand() < 0.85;

    // Clube: projetos ligados quase sempre, com nível inicial e máximo que nunca se cruzam.
    r.club.projects = rand() < 0.85;
    for (const id of ALL_PROJECT_IDS) {
      r.club.start[id] = between(1, 3);
      r.club.max[id] = between(r.club.start[id], 5);
    }

    // Características: umas liberadas, todas ou, raramente, nenhuma (e então nem o draft nem os bots sorteiam).
    const noTraits = rand() < 0.08;
    r.traits.allowed = noTraits ? [] : rand() < 0.35 ? [...ALL_TRAIT_IDS] : drawSubset(ALL_TRAIT_IDS, between(6, ALL_TRAIT_IDS.length), rand);

    // Jogadores
    r.pool.rarities = REGULAR_RARITIES.filter(() => rand() < 0.75);
    if (r.pool.rarities.length === 0) r.pool.rarities = [pick(REGULAR_RARITIES)];
    if (!lenient) {
      // Países ou clubes, nunca os dois (a interseção esvaziaria o pool), e uma faixa de nota de vez em quando.
      const filter = rand();
      if (filter < 0.2) r.pool.nations = drawSubset(ALL_NATIONS, between(8, Math.min(20, ALL_NATIONS.length)), rand);
      else if (filter < 0.4) r.pool.clubs = drawSubset(ALL_CLUBS, between(25, Math.min(60, ALL_CLUBS.length)), rand);
      if (rand() < 0.2) r.pool.minOverall = stepped('minOverall', 50, 80);
      if (rand() < 0.15) r.pool.maxOverall = stepped('maxOverall', 88, 99);
    }

    // Montagem
    const method = rand();
    r.build.method = method < 0.55 ? 'draft' : method < 0.75 ? 'random' : 'hybrid';
    r.build.draftOptions = stepped('draftOptions');
    r.build.draftSeconds = stepped('draftSeconds');
    r.build.vetoes = stepped('vetoes');
    r.build.variantChancePct = noTraits ? 0 : stepped('variantChancePct');
    r.build.draftStyle = pick(DRAFT_STYLES);
    r.build.autoPicks = stepped('autoPicks');
    r.build.reserves = stepped('reserves');
    r.build.auctionBudget = stepped('auctionBudget');
    r.build.auctionSeconds = stepped('auctionSeconds');
    r.build.auctionPoolMultiplier = stepped('auctionPoolMultiplier', 1, 4);
    r.build.auctionShowRemaining = rand() < 0.7;
    for (const rarity of AUCTION_RARITIES) r.build.auctionMinBids![rarity] = stepped('auctionMinBid', 10, 400);
    r.build.albumBonuses = rand() < 0.85;
    r.build.benchLimit = between(Math.max(r.build.reserves, 8), NUMERIC_RULES.benchLimit.max);
    r.build.formations = drawSubset(ALL_FORMATION_IDS, howMany(MIN_FORMATIONS, ALL_FORMATION_IDS.length), rand);
    r.build.coaches = drawSubset(ALL_COACH_IDS, howMany(MIN_COACHES, ALL_COACH_IDS.length), rand);
    r.build.tactics = drawSubset(ALL_TACTIC_IDS, howMany(MIN_TACTICS, ALL_TACTIC_IDS.length), rand);
    r.build.crestMode = pick(CREST_MODES);
    r.build.crests = drawSubset(ALL_CREST_IDS, between(Math.max(MIN_CRESTS, 6), Math.min(20, ALL_CREST_IDS.length)), rand);
    r.build.coachPrime = rand() < 0.85;
    r.build.philosophy = rand() < 0.85;
    r.build.philosophyMatchPoints = stepped('philosophyMatchPoints', 0, 3);
    r.build.philosophyWinPoints = stepped('philosophyWinPoints', Math.max(1, r.build.philosophyMatchPoints), 6);

    // Bots: difícil demais com tudo no máximo não tem graça, então os níveis altos recebem menos características.
    r.bots.difficulty = pick(BOT_DIFFICULTIES);
    r.bots.growth = pick(BOT_GROWTHS);
    r.bots.fromPool = rand() < 0.75;
    const hard = r.bots.difficulty === 'legendary' || r.bots.difficulty === 'immortal';
    r.bots.traitChancePct = noTraits ? 0 : stepped('botTraitChancePct', 0, hard ? BOT_TRAIT_HARD_PCT - 5 : NUMERIC_RULES.botTraitChancePct.max);

    const checked = validateRuleSet(r);
    if (checked.errors.length === 0) return checked.rules;
  }
  return createStandardRules();
}

/** Sorteia `count` itens da lista sem repetir e devolve na ordem original da lista (é a ordem que as regras guardam). `rand` devolve [0, 1). */
export function drawSubset<T>(items: readonly T[], count: number, rand: () => number = Math.random): T[] {
  const wanted = Math.max(0, Math.min(items.length, Math.floor(count)));
  const order = items.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, wanted).sort((a, b) => a - b).map(index => items[index]);
}
