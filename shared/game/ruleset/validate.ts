// Registro e validação das regras do Modo Personalizado. A mesma função serve a tela (limites dos controles), o
// cliente (antes de iniciar) e o servidor (modo estrito). Erros bloqueiam, avisos só informam.
import { ALBUM_PICK_MINUTES, DRAFT_TURN_SECONDS } from '../../const';
import { AUCTION_DEFAULT_BUDGET, AUCTION_LOT_SECONDS } from '../auction';
import { createCompetitionFormat, reinforcementWindowLimit, validateCompetitionFormat, isCompetitionFormatId, type CompetitionFormat } from '../competition';
import {
  SHOP_ITEM_IDS, ALL_COACH_IDS, ALL_FORMATION_IDS, ALL_TACTIC_IDS, MIN_TACTICS, ALL_CREST_IDS, CREST_MODES, MIN_CRESTS, ALL_NATIONS, ALL_PROJECT_IDS, ALL_TRAIT_IDS, STANDARD_BENCH_LIMIT, squadSizeFor, INTENSITY_LEVELS, POOL_SOURCES, BOT_DIFFICULTIES, BOT_GROWTHS, ALL_CLUBS, BUILD_METHODS, DRAFT_STYLES, MIN_COACHES, MIN_FORMATIONS, REGULAR_RARITIES, RULESET_VERSION, STANDARD_RULES, cloneRuleSet, createStandardRules,
  type BotDifficulty, type BotGrowth, type BuildMethod, type CrestMode, type DraftStyle, type PoolSource, type IntensityLevel, type RegularRarity, type RuleSet,
} from './types';
import { albumPickFormations, buildPool, drawGroupStats, poolViability, styleSlice } from './pool';
import { crestChoicesFor, poolCrestIds } from './crestRules';
import { BOT_TRAIT_HARD_PCT, botTraitsAllowed } from './botTraits';
import { reshapeFormat } from './formatEdit';

export const MAX_RULESET_JSON_BYTES = 8 * 1024;
const MAX_ONLINE_HUMANS = 8;

/** Quantos humanos a sala suporta com estas regras: o menor entre 8, os times do formato e o que o pool aguenta. */
export function maxHumansFor(rules: RuleSet): number {
  // Com as cartas do Álbum cada jogador tem as dele (e a mesma carta pode estar em dois times), então não há pool único para repartir.
  if (usesAlbum(rules)) return Math.max(1, Math.min(MAX_ONLINE_HUMANS, rules.format.teamCount));
  return Math.max(1, Math.min(MAX_ONLINE_HUMANS, rules.format.teamCount, poolViability(rules).capacity));
}

/** As regras dependem do Álbum de quem joga (pool do Álbum ou escolher do Álbum). */
export const usesAlbum = (rules: Pick<RuleSet, 'pool' | 'build'>): boolean => rules.pool.source === 'album' || rules.build.method === 'album';

/** Controles numéricos: a tela e a validação leem daqui, então nunca discordam. */
export const NUMERIC_RULES = {
  startingPoints: { min: 0, max: 10000, step: 50, label: 'Créditos iniciais' },
  draftOptions: { min: 1, max: 9, step: 1, label: 'Cartas por escolha' },
  draftSeconds: { min: 10, max: 120, step: 5, label: 'Tempo por escolha' },
  albumPickMinutes: { min: 1, max: 15, step: 1, label: 'Prazo do Álbum na sala' },
  auctionBudget: { min: 300, max: 5000, step: 50, label: 'Orçamento do leilão' },
  auctionSeconds: { min: 6, max: 30, step: 2, label: 'Tempo por lote' },
  vetoes: { min: 0, max: 100, step: 1, label: 'Vetos no draft' },
  variantChancePct: { min: 0, max: 100, step: 5, label: 'Característica nas cartas do draft' },
  shopPricePct: { min: 0, max: 1000, step: 10, label: 'Preço da loja' },
  sellPricePct: { min: 0, max: 1000, step: 10, label: 'Valor da venda de reservas' },
  betCap: { min: 50, max: 10000, step: 50, label: 'Teto de palpites por rodada' },
  projectLevel: { min: 1, max: 5, step: 1, label: 'Nível dos projetos' },
  autoPicks: { min: 1, max: 17, step: 1, label: 'Cartas sorteadas no início' },
  reserves: { min: 0, max: 7, step: 1, label: 'Reservas no início' },
  benchLimit: { min: 0, max: 40, step: 1, label: 'Limite do banco' },
  philosophyMatchPoints: { min: 0, max: 10, step: 1, label: 'Pontos de filosofia por partida' },
  philosophyWinPoints: { min: 0, max: 20, step: 1, label: 'Pontos de filosofia por vitória' },
  botTraitChancePct: { min: 0, max: 100, step: 5, label: 'Característica nos bots' },
  minOverall: { min: 0, max: 95, step: 1, label: 'Nota mínima' },
  maxOverall: { min: 1, max: 99, step: 1, label: 'Nota máxima' },
} as const;
export type NumericRuleKey = keyof typeof NUMERIC_RULES;

export interface RuleSetIssue { path: string; message: string }
export interface RuleSetValidation { rules: RuleSet; errors: RuleSetIssue[]; warnings: RuleSetIssue[] }

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isInt = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

/** Regras do formato: as do jogo e times pares (com ímpar o círculo de rodadas deixa pares sem se enfrentar). */
function formatIssue(format: unknown): string | null {
  const base = validateCompetitionFormat(format);
  if (base) return base;
  const f = format as CompetitionFormat;
  if (f.id === 'groups_knockout' && f.teamsPerGroup % 2 !== 0) return 'Cada grupo precisa ter um número par de times.';
  if ((f.id === 'league' || f.id === 'league_knockout') && f.teamCount % 2 !== 0) return 'A liga precisa ter um número par de times.';
  return null;
}

function checkLevel(raw: unknown, path: string, message: string, errors: RuleSetIssue[]): IntensityLevel {
  if (!(INTENSITY_LEVELS as readonly unknown[]).includes(raw)) { errors.push({ path, message }); return 'normal'; }
  return raw as IntensityLevel;
}

function checkBool(raw: unknown, path: string, message: string, errors: RuleSetIssue[], fallback: boolean): boolean {
  if (typeof raw !== 'boolean') { errors.push({ path, message }); return fallback; }
  return raw;
}

/** Lista de ids sem repetição, todos conhecidos, com um mínimo. Devolve na ordem do catálogo. */
function checkIdList(raw: unknown, all: readonly string[], min: number, path: string, message: string, errors: RuleSetIssue[]): string[] | null {
  if (!Array.isArray(raw) || raw.length < min || raw.length > all.length || new Set(raw).size !== raw.length || raw.some(id => typeof id !== 'string' || !all.includes(id))) {
    errors.push({ path, message });
    return null;
  }
  return all.filter(id => raw.includes(id));
}

function checkNumber(raw: unknown, key: NumericRuleKey, path: string, errors: RuleSetIssue[], fallback: number): number {
  const spec = NUMERIC_RULES[key];
  if (!isInt(raw) || raw < spec.min || raw > spec.max || raw % spec.step !== 0) {
    errors.push({ path, message: spec.step > 1 ? `${spec.label} deve ficar entre ${spec.min} e ${spec.max}, de ${spec.step} em ${spec.step}.` : `${spec.label} deve ficar entre ${spec.min} e ${spec.max}.` });
    return fallback;
  }
  return raw;
}

/** Valida estritamente e devolve as regras já limpas (cópia). Com erros, `rules` traz o padrão nos campos inválidos. */
/** `forPlay`: as regras vão iniciar uma competição agora, então o pool do Álbum precisa trazer as cartas da conta. */
export function validateRuleSet(raw: unknown, options: { forPlay?: boolean } = {}): RuleSetValidation {
  const errors: RuleSetIssue[] = [];
  const warnings: RuleSetIssue[] = [];
  const rules = createStandardRules();
  if (!isRecord(raw)) return { rules, errors: [{ path: '', message: 'Regras inválidas.' }], warnings };
  try {
    // As cartas do Álbum, congeladas só em tempo de jogo, não contam no limite de tamanho dos modelos.
    const measured = isRecord(raw.pool) && 'albumIds' in raw.pool ? { ...raw, pool: { ...raw.pool, albumIds: undefined } } : raw;
    if (JSON.stringify(measured).length > MAX_RULESET_JSON_BYTES) return { rules, errors: [{ path: '', message: 'As regras são grandes demais.' }], warnings };
  } catch {
    return { rules, errors: [{ path: '', message: 'Regras inválidas.' }], warnings };
  }
  if (raw.version !== RULESET_VERSION) errors.push({ path: 'version', message: 'Versão de regras desconhecida.' });

  const formatError = formatIssue(raw.format);
  if (formatError) errors.push({ path: 'format', message: formatError });
  // Os campos que o motor lê e o editor deriva (classificados, rodadas) vêm sempre coerentes, mesmo num código de compartilhamento adulterado.
  else {
    rules.format = reshapeFormat(JSON.parse(JSON.stringify(raw.format)) as CompetitionFormat);
  }

  if (raw.tablePoints !== undefined) {
    const points = isRecord(raw.tablePoints) ? raw.tablePoints : {};
    const valid = ['win', 'draw', 'loss'].every(key => isInt(points[key]) && (points[key] as number) >= 0 && (points[key] as number) <= 10);
    if (!valid) errors.push({ path: 'format.tablePoints', message: 'Os pontos da tabela devem ficar entre 0 e 10.' });
    else rules.tablePoints = { win: points.win as number, draw: points.draw as number, loss: points.loss as number };
  }

  if (raw.tableTieBreak !== undefined) {
    if (raw.tableTieBreak !== 'goalDifference' && raw.tableTieBreak !== 'goalsFor' && raw.tableTieBreak !== 'wins') errors.push({ path: 'format.tableTieBreak', message: 'Escolha um critério de desempate válido.' });
    else rules.tableTieBreak = raw.tableTieBreak;
  }

  const economy = isRecord(raw.economy) ? raw.economy : {};
  rules.economy.startingPoints = checkNumber(economy.startingPoints, 'startingPoints', 'economy.startingPoints', errors, 0);
  rules.economy.bets = checkBool(economy.bets, 'economy.bets', 'Defina se os palpites ficam ligados.', errors, true);
  if (economy.shopItems !== undefined) rules.economy.shopItems = checkIdList(economy.shopItems, SHOP_ITEM_IDS, 0, 'economy.shopItems', 'Escolha itens válidos da loja, sem repetir.', errors) as RuleSet['economy']['shopItems'] ?? [...SHOP_ITEM_IDS];
  rules.economy.betCap = checkNumber(economy.betCap, 'betCap', 'economy.betCap', errors, 200);
  rules.economy.shopPricePct = economy.shopPricePct === undefined ? 100 : checkNumber(economy.shopPricePct, 'shopPricePct', 'economy.shopPricePct', errors, 100);
  rules.economy.sellPricePct = economy.sellPricePct === undefined ? 100 : checkNumber(economy.sellPricePct, 'sellPricePct', 'economy.sellPricePct', errors, 100);
  rules.economy.onlineMarket = economy.onlineMarket === undefined ? true : checkBool(economy.onlineMarket, 'economy.onlineMarket', 'Defina se o mercado online fica ligado.', errors, true);
  rules.economy.onlineTrades = economy.onlineTrades === undefined ? true : checkBool(economy.onlineTrades, 'economy.onlineTrades', 'Defina se as trocas online ficam ligadas.', errors, true);
  const match = isRecord(raw.match) ? raw.match : {};
  rules.match.injuries = checkLevel(match.injuries, 'match.injuries', 'Escolha a frequência das lesões.', errors);
  rules.match.cards = checkLevel(match.cards, 'match.cards', 'Escolha a frequência dos cartões.', errors);
  rules.match.suspensions = checkBool(match.suspensions, 'match.suspensions', 'Defina se as suspensões ficam ligadas.', errors, true);
  rules.match.extraTime = match.extraTime === undefined ? true : checkBool(match.extraTime, 'match.extraTime', 'Defina se o mata-mata tem prorrogação.', errors, true);
  rules.match.chemistry = match.chemistry === undefined ? true : checkBool(match.chemistry, 'match.chemistry', 'Defina se a química do time fica ligada.', errors, true);
  rules.match.playerGrowth = match.playerGrowth === undefined ? true : checkBool(match.playerGrowth, 'match.playerGrowth', 'Defina se a evolução dos jogadores fica ligada.', errors, true);
  if (raw.missionsEnabled !== undefined) rules.missionsEnabled = checkBool(raw.missionsEnabled, 'club.missionsEnabled', 'Defina se o mural de missões fica ligado.', errors, true);
  const club = isRecord(raw.club) ? raw.club : {};
  rules.club.projects = checkBool(club.projects, 'club.projects', 'Defina se os projetos do clube ficam ligados.', errors, true);
  const levels = (raw: unknown, path: string, fallback: Record<string, number>): Record<string, number> => {
    const source = isRecord(raw) ? raw : null;
    const out: Record<string, number> = {};
    for (const id of ALL_PROJECT_IDS) {
      const value = source?.[id];
      if (!isInt(value) || value < 1 || value > 5) { errors.push({ path, message: 'O nível de cada projeto deve ficar entre 1 e 5.' }); return fallback; }
      out[id] = value;
    }
    return out;
  };
  rules.club.start = levels(club.start, 'club.start', rules.club.start);
  rules.club.max = levels(club.max, 'club.max', rules.club.max);
  for (const id of ALL_PROJECT_IDS) {
    if (rules.club.start[id] > rules.club.max[id]) { errors.push({ path: 'club.start', message: 'O nível inicial de um projeto não pode passar do máximo dele.' }); break; }
  }
  const traits = isRecord(raw.traits) ? raw.traits : {};
  rules.traits.allowed = checkIdList(traits.allowed, ALL_TRAIT_IDS, 0, 'traits.allowed', 'Escolha só características que existem, sem repetir.', errors) ?? rules.traits.allowed;

  const pool = isRecord(raw.pool) ? raw.pool : {};
  if (!(POOL_SOURCES as readonly unknown[]).includes(pool.source)) errors.push({ path: 'pool.source', message: 'Escolha de onde vêm as cartas.' });
  else rules.pool.source = pool.source as PoolSource;
  if (pool.albumIds !== undefined) {
    if (!Array.isArray(pool.albumIds) || pool.albumIds.length > 8000 || pool.albumIds.some(id => typeof id !== 'string' || id.length > 80)) errors.push({ path: 'pool.albumIds', message: 'As cartas do Álbum são inválidas.' });
    else rules.pool.albumIds = Array.from(new Set(pool.albumIds as string[]));
  }
  if (pool.nations !== undefined) {
    if (!Array.isArray(pool.nations) || pool.nations.length > ALL_NATIONS.length || pool.nations.some(n => typeof n !== 'string' || !ALL_NATIONS.includes(n)) || new Set(pool.nations).size !== pool.nations.length) errors.push({ path: 'pool.nations', message: 'Escolha países que existem, sem repetir.' });
    else rules.pool.nations = ALL_NATIONS.filter(n => (pool.nations as string[]).includes(n));
  }
  if (pool.clubs !== undefined) {
    if (!Array.isArray(pool.clubs) || pool.clubs.length > ALL_CLUBS.length || pool.clubs.some(c => typeof c !== 'string' || !ALL_CLUBS.includes(c)) || new Set(pool.clubs).size !== pool.clubs.length) errors.push({ path: 'pool.clubs', message: 'Escolha clubes que existem, sem repetir.' });
    else rules.pool.clubs = ALL_CLUBS.filter(c => (pool.clubs as string[]).includes(c));
  }
  const rarities = Array.isArray(pool.rarities) ? pool.rarities as unknown[] : null;
  if (!rarities || rarities.length === 0 || rarities.length > REGULAR_RARITIES.length
    || rarities.some(r => !(REGULAR_RARITIES as readonly unknown[]).includes(r)) || new Set(rarities).size !== rarities.length) {
    errors.push({ path: 'pool.rarities', message: 'Escolha ao menos uma raridade, sem repetir.' });
  } else rules.pool.rarities = REGULAR_RARITIES.filter(r => rarities.includes(r)) as RegularRarity[];
  rules.pool.minOverall = checkNumber(pool.minOverall, 'minOverall', 'pool.minOverall', errors, 0);
  rules.pool.maxOverall = checkNumber(pool.maxOverall, 'maxOverall', 'pool.maxOverall', errors, 99);
  if (rules.pool.minOverall > rules.pool.maxOverall) errors.push({ path: 'pool.minOverall', message: 'A nota mínima não pode passar da máxima.' });

  const build = isRecord(raw.build) ? raw.build : {};
  rules.build.draftOptions = checkNumber(build.draftOptions, 'draftOptions', 'build.draftOptions', errors, 6);
  rules.build.draftSeconds = build.draftSeconds === undefined ? DRAFT_TURN_SECONDS : checkNumber(build.draftSeconds, 'draftSeconds', 'build.draftSeconds', errors, DRAFT_TURN_SECONDS);
  rules.build.albumPickMinutes = build.albumPickMinutes === undefined ? ALBUM_PICK_MINUTES : checkNumber(build.albumPickMinutes, 'albumPickMinutes', 'build.albumPickMinutes', errors, ALBUM_PICK_MINUTES);
  rules.build.auctionBudget = build.auctionBudget === undefined ? AUCTION_DEFAULT_BUDGET : checkNumber(build.auctionBudget, 'auctionBudget', 'build.auctionBudget', errors, AUCTION_DEFAULT_BUDGET);
  rules.build.auctionSeconds = build.auctionSeconds === undefined ? AUCTION_LOT_SECONDS : checkNumber(build.auctionSeconds, 'auctionSeconds', 'build.auctionSeconds', errors, AUCTION_LOT_SECONDS);
  rules.build.vetoes = checkNumber(build.vetoes, 'vetoes', 'build.vetoes', errors, 4);
  rules.build.variantChancePct = checkNumber(build.variantChancePct, 'variantChancePct', 'build.variantChancePct', errors, 25);
  if (!(BUILD_METHODS as readonly unknown[]).includes(build.method)) errors.push({ path: 'build.method', message: 'Escolha como montar o time.' });
  else rules.build.method = build.method as BuildMethod;
  if (build.draftStyle !== undefined && !(DRAFT_STYLES as readonly unknown[]).includes(build.draftStyle)) errors.push({ path: 'build.draftStyle', message: 'Escolha o estilo do draft.' });
  else if (build.draftStyle !== undefined) rules.build.draftStyle = build.draftStyle as DraftStyle;
  rules.build.overallCap = 0;
  rules.build.autoPicks = checkNumber(build.autoPicks, 'autoPicks', 'build.autoPicks', errors, 4);
  rules.build.reserves = build.reserves === undefined ? 2 : checkNumber(build.reserves, 'reserves', 'build.reserves', errors, 2);
  if (rules.build.method === 'hybrid' && rules.build.autoPicks >= squadSizeFor(rules)) errors.push({ path: 'build.autoPicks', message: 'No híbrido, deixe ao menos uma carta para escolher no draft.' });
  rules.build.benchLimit = build.benchLimit === undefined ? STANDARD_BENCH_LIMIT : checkNumber(build.benchLimit, 'benchLimit', 'build.benchLimit', errors, STANDARD_BENCH_LIMIT);
  if (rules.build.benchLimit < rules.build.reserves) errors.push({ path: 'build.benchLimit', message: 'O limite do banco não pode ser menor que as reservas do início.' });
  else if (rules.build.benchLimit < STANDARD_BENCH_LIMIT && (rules.traits.allowed as readonly string[]).includes('minimalista')) warnings.push({ path: 'build.benchLimit', message: 'O Minimalista conta as vagas vazias do banco até 20. Com o banco menor ele fica mais forte. Tire essa característica se não quiser isso.' });
  rules.build.formations = checkIdList(build.formations, ALL_FORMATION_IDS, MIN_FORMATIONS, 'build.formations', 'Escolha ao menos uma formação.', errors) ?? rules.build.formations;
  rules.build.coaches = checkIdList(build.coaches, ALL_COACH_IDS, MIN_COACHES, 'build.coaches', 'Escolha ao menos um técnico.', errors) ?? rules.build.coaches;
  if (build.crestMode !== undefined && !(CREST_MODES as readonly unknown[]).includes(build.crestMode)) errors.push({ path: 'build.crestMode', message: 'Escolha de onde vêm os escudos.' });
  else if (build.crestMode !== undefined) rules.build.crestMode = build.crestMode as CrestMode;
  if (build.crests !== undefined) rules.build.crests = checkIdList(build.crests, ALL_CREST_IDS, 0, 'build.crests', 'Escolha escudos que existem, sem repetir.', errors) ?? [];
  if (rules.build.crestMode === 'chosen' && rules.build.crests.length < MIN_CRESTS) errors.push({ path: 'build.crests', message: 'Escolha ao menos um escudo para o time.' });
  else if (rules.build.crestMode === 'pool' && poolCrestIds(rules).length === 0) warnings.push({ path: 'build.crestMode', message: 'Nenhum escudo combina com os países e clubes escolhidos, então todos os escudos ficam liberados.' });
  if (build.tactics !== undefined) rules.build.tactics = checkIdList(build.tactics, ALL_TACTIC_IDS, MIN_TACTICS, 'build.tactics', 'Escolha ao menos uma tática.', errors) ?? rules.build.tactics;
  if (build.coachPrime !== undefined && typeof build.coachPrime !== 'boolean') errors.push({ path: 'build.coachPrime', message: 'Defina se o técnico Prime vale.' });
  else if (typeof build.coachPrime === 'boolean') rules.build.coachPrime = build.coachPrime;
  if (build.philosophy !== undefined && typeof build.philosophy !== 'boolean') errors.push({ path: 'build.philosophy', message: 'Defina se a filosofia de jogo vale.' });
  else if (typeof build.philosophy === 'boolean') rules.build.philosophy = build.philosophy;
  rules.build.philosophyMatchPoints = build.philosophyMatchPoints === undefined ? 1 : checkNumber(build.philosophyMatchPoints, 'philosophyMatchPoints', 'build.philosophyMatchPoints', errors, 1);
  rules.build.philosophyWinPoints = build.philosophyWinPoints === undefined ? 2 : checkNumber(build.philosophyWinPoints, 'philosophyWinPoints', 'build.philosophyWinPoints', errors, 2);
  rules.build.albumBonuses = build.albumBonuses === undefined ? true : checkBool(build.albumBonuses, 'build.albumBonuses', 'Defina se os bônus do Álbum valem.', errors, true);
  if (rules.build.philosophy && rules.build.philosophyMatchPoints === 0 && rules.build.philosophyWinPoints === 0) warnings.push({ path: 'build.philosophyWinPoints', message: 'Com zero pontos por partida e por vitória, a filosofia fica ligada mas ninguém consegue comprar nada nela.' });
  else if (rules.build.philosophy && rules.build.philosophyWinPoints < rules.build.philosophyMatchPoints) warnings.push({ path: 'build.philosophyWinPoints', message: 'A vitória rende menos pontos de filosofia que uma partida qualquer. Isso é permitido, mas costuma ser engano.' });

  const albumPick = rules.build.method === 'album';
  if (albumPick && rules.pool.source !== 'album') errors.push({ path: 'build.method', message: 'Escolher do Álbum só funciona com as cartas do seu Álbum.' });

  const bots = isRecord(raw.bots) ? raw.bots : {};
  if (!(BOT_DIFFICULTIES as readonly unknown[]).includes(bots.difficulty)) errors.push({ path: 'bots.difficulty', message: 'Escolha a dificuldade dos bots.' });
  else rules.bots.difficulty = bots.difficulty as BotDifficulty;
  if (bots.growth !== undefined && !(BOT_GROWTHS as readonly unknown[]).includes(bots.growth)) errors.push({ path: 'bots.growth', message: 'Escolha como os bots evoluem.' });
  else if (bots.growth !== undefined) rules.bots.growth = bots.growth as BotGrowth;
  if (typeof bots.fromPool !== 'boolean') errors.push({ path: 'bots.fromPool', message: 'Defina de onde os bots recrutam.' });
  else rules.bots.fromPool = bots.fromPool;
  rules.bots.traitChancePct = checkNumber(bots.traitChancePct, 'botTraitChancePct', 'bots.traitChancePct', errors, 0);
  if (rules.bots.traitChancePct > 0 && botTraitsAllowed(rules.traits.allowed).length === 0) warnings.push({ path: 'bots.traitChancePct', message: 'Nenhuma das características liberadas serve para os bots (elas dependem de créditos, missões, banco ou escolhas do jogador). Eles ficam sem característica.' });
  else if (rules.bots.traitChancePct >= BOT_TRAIT_HARD_PCT && (rules.bots.difficulty === 'legendary' || rules.bots.difficulty === 'immortal')) warnings.push({ path: 'bots.traitChancePct', message: 'Bots lendários ou imortais com tantas características ficam muito difíceis. Cada característica deixa o bot bem mais forte.' });

  // Só confere o pool quando os campos dele estão bem formados.
  if (rules.pool.source === 'album' && rules.pool.albumIds === undefined && options.forPlay) errors.push({ path: 'pool', message: 'Não foi possível ler as cartas do seu Álbum. Tente de novo.' });
  // Um modelo com o Álbum como fonte só é conferido quando há cartas para conferir (no editor e ao iniciar).
  const skipPool = rules.pool.source === 'album' && rules.pool.albumIds === undefined;
  if (albumPick && !skipPool && !errors.some(e => e.path.startsWith('pool') || e.path === 'build.formations')) {
    const playable = albumPickFormations(rules);
    if (playable.length === 0) errors.push({ path: 'pool', message: 'Seu Álbum não tem cartas para montar nenhuma das formações liberadas. Libere mais raridades, países ou clubes, ou tire os filtros.' });
    else if (playable.length < rules.build.formations.length) warnings.push({ path: 'pool', message: `Seu Álbum só monta ${playable.length} de ${rules.build.formations.length} formações liberadas. As outras ficam bloqueadas na hora de escolher.` });
  }
  if (!albumPick && !skipPool && !errors.some(e => e.path.startsWith('pool') || e.path === 'build.formations')) {
    const viability = poolViability(rules);
    for (const problem of viability.problems) errors.push({ path: 'pool', message: problem });
    if (viability.ok && viability.size < 200) warnings.push({ path: 'pool', message: `O pool tem só ${viability.size} cartas. As escolhas vão repetir bastante.` });
  }
  // O estilo das opções só afasta cartas do sorteio. Se a combinação com o pool deixa a rodada sem opção, o jogo usa o pool inteiro
  // naquela escolha para nunca travar, então aqui o editor avisa (ou bloqueia, quando o estilo nunca poderia funcionar).
  if (!albumPick && rules.build.method !== 'auction' && !skipPool && !errors.some(e => e.path.startsWith('pool'))) {
    const style = rules.build.draftStyle;
    if (style === 'nation' || style === 'club') {
      const kind = style === 'nation' ? 'país' : 'clube';
      const plural = style === 'nation' ? 'países' : 'clubes';
      const stats = drawGroupStats(rules, style);
      const count = rules.build.method === 'random' ? 6 : rules.build.draftOptions;
      if (stats.usable === 0) errors.push({ path: 'build.draftStyle', message: `Nenhum ${kind} do pool tem ${count} cartas para uma escolha. Libere mais ${plural}, afrouxe a nota ou as raridades${rules.build.method === 'random' ? '' : ', ou diminua as cartas por escolha'}.` });
      else if (stats.usable < 5) warnings.push({ path: 'build.draftStyle', message: `Só ${stats.usable} ${stats.usable === 1 ? kind : plural} do pool ${stats.usable === 1 ? 'tem' : 'têm'} cartas para uma escolha, então o sorteio vai repetir. Libere mais ${plural} ou afrouxe a nota e as raridades.` });
    } else if (style === 'strong' || style === 'modest') {
      const slice = styleSlice(buildPool(rules), style);
      const check = poolViability(rules, slice);
      if (!check.ok) warnings.push({ path: 'build.draftStyle', message: `Com "${style === 'strong' ? 'Só as mais fortes' : 'Só as mais modestas'}" sobram só ${slice.length} cartas e faltam jogadores para algumas posições. Nessas escolhas o jogo usa o pool inteiro. Amplie o pool ou volte o estilo para Aleatório.` });
      else if (slice.length < (rules.build.method === 'random' ? 6 : rules.build.draftOptions) * 4) warnings.push({ path: 'build.draftStyle', message: `Esse estilo deixa só ${slice.length} cartas no sorteio, e as escolhas vão repetir muito.` });
    }
  }
  if (rules.format.id === 'league' && rules.format.teamCount > 30) warnings.push({ path: 'format', message: 'Uma liga grande tem muitas rodadas e demora para acabar.' });
  return { rules, errors, warnings };
}

/** O aviso de que as regras não combinavam e tudo voltou ao padrão. As telas e o reducer o reconhecem por aqui. */
export const RULES_RESET_NOTICE = 'Algumas regras não combinavam e tudo voltou ao padrão.';

/**
 * Modo gentil para modelos antigos ou campos novos: completa o que falta com o padrão e puxa para a faixa o que saiu
 * dela. Devolve `adjusted` com o que mudou, para a tela avisar. Se nem assim valida, volta ao padrão.
 */
export function normalizeRuleSet(raw: unknown): { rules: RuleSet; adjusted: string[] } {
  const adjusted: string[] = [];
  const base = createStandardRules();
  if (!isRecord(raw)) return { rules: base, adjusted: ['As regras salvas estavam inválidas e voltaram ao padrão.'] };
  const merged = cloneRuleSet(base);
  const clamp = (value: unknown, key: NumericRuleKey, current: number): number => {
    const spec = NUMERIC_RULES[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      if (value !== undefined) adjusted.push(`${spec.label} voltou ao padrão.`);
      return current;
    }
    const snapped = Math.min(spec.max, Math.max(spec.min, Math.round(value / spec.step) * spec.step));
    if (snapped !== value) adjusted.push(`${spec.label} foi ajustado para ${snapped}.`);
    return snapped;
  };
  if (formatIssue(raw.format) === null) {
    merged.format = JSON.parse(JSON.stringify(raw.format)) as CompetitionFormat;
  } else if (raw.format !== undefined) {
    const id = isRecord(raw.format) ? raw.format.id : undefined;
    merged.format = isCompetitionFormatId(id) ? createCompetitionFormat(id) : base.format;
    adjusted.push('O formato voltou ao padrão do tipo escolhido.');
  }
  if (isRecord(raw.tablePoints)) {
    const points = raw.tablePoints;
    const number = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(10, Math.max(0, Math.round(value))) : fallback;
    merged.tablePoints = { win: number(points.win, 3), draw: number(points.draw, 1), loss: number(points.loss, 0) };
  }
  if (raw.tableTieBreak === 'goalDifference' || raw.tableTieBreak === 'goalsFor' || raw.tableTieBreak === 'wins') merged.tableTieBreak = raw.tableTieBreak;
  const economy = isRecord(raw.economy) ? raw.economy : {};
  merged.economy.startingPoints = clamp(economy.startingPoints, 'startingPoints', 0);
  if (typeof economy.bets === 'boolean') merged.economy.bets = economy.bets;
  if (Array.isArray(economy.shopItems)) merged.economy.shopItems = SHOP_ITEM_IDS.filter(id => (economy.shopItems as unknown[]).includes(id));
  merged.economy.betCap = clamp(economy.betCap, 'betCap', 200);
  merged.economy.shopPricePct = clamp(economy.shopPricePct, 'shopPricePct', 100);
  merged.economy.sellPricePct = clamp(economy.sellPricePct, 'sellPricePct', 100);
  if (typeof economy.onlineMarket === 'boolean') merged.economy.onlineMarket = economy.onlineMarket;
  if (typeof economy.onlineTrades === 'boolean') merged.economy.onlineTrades = economy.onlineTrades;
  const match = isRecord(raw.match) ? raw.match : {};
  // Modelos antigos guardavam lesões como liga e desliga.
  const levelOf = (value: unknown): IntensityLevel | null => (typeof value === 'boolean' ? (value ? 'normal' : 'off') : (INTENSITY_LEVELS as readonly unknown[]).includes(value) ? value as IntensityLevel : null);
  merged.match.injuries = levelOf(match.injuries) ?? 'normal';
  merged.match.cards = levelOf(match.cards) ?? 'normal';
  if (typeof match.suspensions === 'boolean') merged.match.suspensions = match.suspensions;
  if (typeof match.extraTime === 'boolean') merged.match.extraTime = match.extraTime;
  if (typeof match.chemistry === 'boolean') merged.match.chemistry = match.chemistry;
  if (typeof match.playerGrowth === 'boolean') merged.match.playerGrowth = match.playerGrowth;
  if (typeof raw.missionsEnabled === 'boolean') merged.missionsEnabled = raw.missionsEnabled;
  const club = isRecord(raw.club) ? raw.club : {};
  if (typeof club.projects === 'boolean') merged.club.projects = club.projects;
  // Modelos antigos tinham um nível máximo só, para todos os projetos.
  const legacyMax = typeof club.maxLevel === 'number' ? clamp(club.maxLevel, 'projectLevel', 5) : null;
  for (const id of ALL_PROJECT_IDS) {
    const max = isRecord(club.max) && typeof club.max[id] === 'number' ? clamp(club.max[id], 'projectLevel', 5) : legacyMax ?? 5;
    const start = isRecord(club.start) && typeof club.start[id] === 'number' ? clamp(club.start[id], 'projectLevel', 1) : 1;
    merged.club.max[id] = max;
    merged.club.start[id] = Math.min(start, max);
  }
  const traits = isRecord(raw.traits) ? raw.traits : {};
  if (Array.isArray(traits.allowed)) merged.traits.allowed = ALL_TRAIT_IDS.filter(id => (traits.allowed as unknown[]).includes(id));
  const pool = isRecord(raw.pool) ? raw.pool : {};
  if (Array.isArray(pool.rarities)) {
    const kept = REGULAR_RARITIES.filter(r => (pool.rarities as unknown[]).includes(r));
    if (kept.length > 0) merged.pool.rarities = [...kept];
    if (kept.length !== (pool.rarities as unknown[]).length) adjusted.push('As raridades foram ajustadas.');
  }
  if (Array.isArray(pool.nations)) merged.pool.nations = ALL_NATIONS.filter(n => (pool.nations as unknown[]).includes(n));
  if (Array.isArray(pool.clubs)) merged.pool.clubs = ALL_CLUBS.filter(c => (pool.clubs as unknown[]).includes(c));
  merged.pool.source = (POOL_SOURCES as readonly unknown[]).includes(pool.source) ? pool.source as PoolSource : 'catalog';
  // Campanha salva com o Álbum como fonte: as cartas congeladas ao iniciar continuam valendo.
  if (merged.pool.source === 'album' && Array.isArray(pool.albumIds)) merged.pool.albumIds = Array.from(new Set((pool.albumIds as unknown[]).filter((id): id is string => typeof id === 'string')));
  merged.pool.minOverall = clamp(pool.minOverall, 'minOverall', 0);
  merged.pool.maxOverall = clamp(pool.maxOverall, 'maxOverall', 99);
  if (merged.pool.minOverall > merged.pool.maxOverall) {
    merged.pool.minOverall = 0;
    merged.pool.maxOverall = 99;
    adjusted.push('A faixa de notas voltou ao padrão.');
  }
  const build = isRecord(raw.build) ? raw.build : {};
  merged.build.draftOptions = clamp(build.draftOptions, 'draftOptions', 6);
  merged.build.draftSeconds = clamp(build.draftSeconds, 'draftSeconds', DRAFT_TURN_SECONDS);
  merged.build.albumPickMinutes = clamp(build.albumPickMinutes, 'albumPickMinutes', ALBUM_PICK_MINUTES);
  merged.build.auctionBudget = clamp(build.auctionBudget, 'auctionBudget', AUCTION_DEFAULT_BUDGET);
  merged.build.auctionSeconds = clamp(build.auctionSeconds, 'auctionSeconds', AUCTION_LOT_SECONDS);
  merged.build.vetoes = clamp(build.vetoes, 'vetoes', 4);
  merged.build.variantChancePct = clamp(build.variantChancePct, 'variantChancePct', 25);
  if ((BUILD_METHODS as readonly unknown[]).includes(build.method)) merged.build.method = build.method as BuildMethod;
  if ((DRAFT_STYLES as readonly unknown[]).includes(build.draftStyle)) merged.build.draftStyle = build.draftStyle as DraftStyle;
  merged.build.overallCap = 0;
  if (typeof build.overallCap === 'number' && build.overallCap > 0) adjusted.push('O teto de nota do elenco foi removido do Modo Personalizado.');
  merged.build.autoPicks = clamp(build.autoPicks, 'autoPicks', 4);
  merged.build.reserves = clamp(build.reserves, 'reserves', 2);
  merged.build.benchLimit = clamp(build.benchLimit, 'benchLimit', STANDARD_BENCH_LIMIT);
  if (merged.build.benchLimit < merged.build.reserves) merged.build.benchLimit = merged.build.reserves;
  // Ids que saíram do catálogo são descartados. Se sobrar menos que o mínimo, volta tudo ao padrão.
  const keepIds = (raw: unknown, all: readonly string[], min: number, label: string) => {
    if (!Array.isArray(raw)) return [...all];
    const kept = all.filter(id => raw.includes(id));
    if (kept.length < min) { adjusted.push(`${label} voltaram ao padrão.`); return [...all]; }
    if (kept.length !== raw.length) adjusted.push(`${label} foram ajustados.`);
    return kept;
  };
  merged.build.formations = keepIds(build.formations, ALL_FORMATION_IDS, MIN_FORMATIONS, 'As formações');
  merged.build.coaches = keepIds(build.coaches, ALL_COACH_IDS, MIN_COACHES, 'Os técnicos');
  if ((CREST_MODES as readonly unknown[]).includes(build.crestMode)) merged.build.crestMode = build.crestMode as CrestMode;
  merged.build.crests = Array.isArray(build.crests) ? ALL_CREST_IDS.filter(id => (build.crests as unknown[]).includes(id)) : [];
  if (merged.build.crestMode === 'chosen' && merged.build.crests.length < MIN_CRESTS) { merged.build.crestMode = 'all'; adjusted.push('Os escudos liberados voltaram ao padrão.'); }
  if (build.tactics !== undefined) merged.build.tactics = keepIds(build.tactics, ALL_TACTIC_IDS, MIN_TACTICS, 'As táticas');
  if (typeof build.coachPrime === 'boolean') merged.build.coachPrime = build.coachPrime;
  if (typeof build.philosophy === 'boolean') merged.build.philosophy = build.philosophy;
  merged.build.philosophyMatchPoints = clamp(build.philosophyMatchPoints, 'philosophyMatchPoints', 1);
  merged.build.philosophyWinPoints = clamp(build.philosophyWinPoints, 'philosophyWinPoints', 2);
  if (typeof build.albumBonuses === 'boolean') merged.build.albumBonuses = build.albumBonuses;
  const bots = isRecord(raw.bots) ? raw.bots : {};
  if ((BOT_DIFFICULTIES as readonly unknown[]).includes(bots.difficulty)) merged.bots.difficulty = bots.difficulty as BotDifficulty;
  if ((BOT_GROWTHS as readonly unknown[]).includes(bots.growth)) merged.bots.growth = bots.growth as BotGrowth;
  if (typeof bots.fromPool === 'boolean') merged.bots.fromPool = bots.fromPool;
  merged.bots.traitChancePct = clamp(bots.traitChancePct, 'botTraitChancePct', 0);
  // Escolher do Álbum só existe com as cartas do Álbum.
  if (merged.build.method === 'album') merged.pool.source = 'album';
  if (merged.build.method === 'hybrid' && merged.build.autoPicks >= squadSizeFor(merged)) merged.build.autoPicks = squadSizeFor(merged) - 1;
  if (validateRuleSet(merged).errors.length > 0) {
    adjusted.push(RULES_RESET_NOTICE);
    return { rules: createStandardRules(), adjusted };
  }
  return { rules: merged, adjusted };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export type RuleGroup = 'format' | 'economy' | 'match' | 'club' | 'traits' | 'pool' | 'build' | 'bots';

/** Os grupos de regras que diferem do padrão, para os pontos de "alterado" e o "restaurar". */
export function diffFromStandard(rules: RuleSet): RuleGroup[] {
  const out: RuleGroup[] = [];
  if (!same(rules.format, STANDARD_RULES.format) || !same(rules.tablePoints ?? STANDARD_RULES.tablePoints, STANDARD_RULES.tablePoints) || (rules.tableTieBreak ?? 'goalDifference') !== 'goalDifference') out.push('format');
  if (!same(rules.economy, STANDARD_RULES.economy)) out.push('economy');
  if (!same(rules.match, STANDARD_RULES.match)) out.push('match');
  if (!same(rules.club, STANDARD_RULES.club) || (rules.missionsEnabled ?? true) !== true) out.push('club');
  if (!same(rules.traits, STANDARD_RULES.traits)) out.push('traits');
  if (!same(rules.pool, STANDARD_RULES.pool)) out.push('pool');
  if (!same({ ...rules.build, overallCap: 0 }, STANDARD_RULES.build)) out.push('build');
  if (rules.bots.growth !== STANDARD_RULES.bots.growth || rules.bots.fromPool !== STANDARD_RULES.bots.fromPool || rules.bots.traitChancePct !== STANDARD_RULES.bots.traitChancePct) out.push('bots');
  return out;
}

/**
 * O servidor decide sozinho: igual às regras oficiais não é personalizada (a dificuldade dos bots não conta, no oficial
 * ela é escolha livre). Qualquer outra diferença é, mesmo que o cliente diga o contrário.
 */
export function isCustomRuleSet(rules: RuleSet | null | undefined): boolean {
  return !!rules && diffFromStandard(rules).length > 0;
}

/** Máximo de jogos do time do jogador, se ele for até o fim. */
export function maxPlayerGames(format: CompetitionFormat): number {
  const knockout = (rounds: number) => Math.max(0, rounds - 1) * format.knockoutLegs + (format.finalSingleLeg ? 1 : 2);
  if (format.id === 'league') return format.leagueRounds;
  if (format.id === 'knockout') return knockout(Math.round(Math.log2(format.teamCount)));
  const playoff = format.id === 'league_knockout' && format.qualifiedTeams > 16 ? format.knockoutLegs : 0;
  const stage = format.id === 'groups_knockout' ? format.groupRounds : format.leagueRounds;
  return stage + playoff + knockout(4);
}

const FORMAT_NAMES = { league: 'Pontos corridos', league_knockout: 'Liga + mata-mata', groups_knockout: 'Grupos + mata-mata', knockout: 'Mata-mata direto' } as const;
const GROWTH_NAMES: Record<BotGrowth, string> = { flat: 'sempre do mesmo tamanho', late: 'só apertam no mata-mata', standard: '', early: 'ficam fortes cedo' };
const DIFFICULTY_NAMES: Record<BotDifficulty, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendário', immortal: 'Imortal' };

function clubLines(rules: RuleSet): string[] {
  if (!rules.club.projects) return ['Sem projetos do clube'];
  const out: string[] = [];
  if (ALL_PROJECT_IDS.some(id => rules.club.max[id] < 5)) out.push('Projetos com nível máximo limitado');
  if (ALL_PROJECT_IDS.some(id => rules.club.start[id] > 1)) out.push('Projetos já começam evoluídos');
  return out;
}

const LEVEL_NAMES: Record<IntensityLevel, string> = { off: 'sem', low: 'raras', normal: 'normais', high: 'frequentes', extreme: 'muito frequentes' };
function matchLines(rules: RuleSet): string[] {
  const out: string[] = [];
  if (rules.match.injuries !== 'normal') out.push(rules.match.injuries === 'off' ? 'Sem lesões' : `Lesões ${LEVEL_NAMES[rules.match.injuries]}`);
  if (rules.match.cards !== 'normal') out.push(rules.match.cards === 'off' ? 'Sem cartões' : `Cartões ${LEVEL_NAMES[rules.match.cards]}`);
  if (rules.match.cards !== 'off' && !rules.match.suspensions) out.push('Sem suspensões');
  if (rules.format.id !== 'league' && !rules.match.extraTime) out.push('Mata-mata empatado vai direto aos pênaltis');
  if (rules.match.chemistry === false) out.push('Sem química do time');
  if (rules.match.playerGrowth === false) out.push('Sem evolução dos jogadores');
  return out;
}

export interface RuleSummaryRow { label: string; value: string; changed: boolean }
export interface RuleSummarySection { id: string; title: string; rows: RuleSummaryRow[] }

const RARITY_NAMES: Record<RegularRarity, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal' };
const BUILD_NAMES: Record<BuildMethod, string> = { draft: 'Draft', random: 'Elenco sorteado', hybrid: 'Híbrido', album: 'Escolher do Álbum', auction: 'Leilão' };
const STYLE_NAMES: Record<DraftStyle, string> = { free: 'Aleatório', strong: 'Só as mais fortes', modest: 'Só as mais modestas', nation: 'País sorteado', club: 'Clube sorteado' };
const REINFORCEMENT_NAMES = { off: 'Sem ofertas', round: 'A cada rodada', stage: 'A cada fase do mata-mata', round_and_stage: 'A cada rodada e fase' } as const;
const INTENSITY_NAMES: Record<IntensityLevel, string> = { off: 'Desligadas', low: 'Raras', normal: 'Normais', high: 'Frequentes', extreme: 'Muito frequentes' };

/** Resumo das regras em seções de rótulo e valor, com a marca do que difere das regras padrão. Alimenta o resumo da tela. */
export function describeRuleSections(rules: RuleSet): RuleSummarySection[] {
  const std = STANDARD_RULES;
  const f = rules.format;
  const row = (label: string, value: string, changed: boolean): RuleSummaryRow => ({ label, value, changed });
  const list = (items: string[], max: number, all: string) => (items.length === 0 ? all : items.length <= max ? items.join(', ') : `${items.length} escolhidos`);
  const rarities = rules.pool.rarities.length === REGULAR_RARITIES.length ? 'Todas' : rules.pool.rarities.map(r => RARITY_NAMES[r]).join(', ');
  const diffs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  const officialFormat = createCompetitionFormat(f.id);
  const officialRewards = officialFormat.rewards;
  const reinforcementOn = f.rewards.reinforcement !== 'off';
  const stageNames: Record<number, string> = { 1: 'o playoff', 2: 'as oitavas', 3: 'as quartas', 4: 'a semifinal' };
  const windowEnd = f.rewards.reinforcementUntilRound ?? reinforcementWindowLimit(f);
  const build: RuleSummaryRow[] = [row('Como monta o time', BUILD_NAMES[rules.build.method], rules.build.method !== std.build.method)];
  if (rules.build.method === 'draft' || rules.build.method === 'hybrid') {
    if (rules.build.method === 'hybrid') build.push(row('Cartas sorteadas no início', String(rules.build.autoPicks), true));
    build.push(
      row('Cartas por escolha', String(rules.build.draftOptions), rules.build.draftOptions !== std.build.draftOptions),
      row('Vetos', String(rules.build.vetoes), rules.build.vetoes !== std.build.vetoes),
      row('Tempo por escolha', `${rules.build.draftSeconds ?? DRAFT_TURN_SECONDS} s`, (rules.build.draftSeconds ?? DRAFT_TURN_SECONDS) !== DRAFT_TURN_SECONDS),
      row('Opções do draft', STYLE_NAMES[rules.build.draftStyle], rules.build.draftStyle !== std.build.draftStyle),
    );
  }
  if (rules.build.method === 'album') build.push(row('Prazo do Álbum na sala', `${rules.build.albumPickMinutes ?? ALBUM_PICK_MINUTES} min`, (rules.build.albumPickMinutes ?? ALBUM_PICK_MINUTES) !== ALBUM_PICK_MINUTES));
  if (rules.build.method === 'auction') {
    const budget = rules.build.auctionBudget ?? AUCTION_DEFAULT_BUDGET;
    const seconds = rules.build.auctionSeconds ?? AUCTION_LOT_SECONDS;
    build.push(
      row('Orçamento do leilão', String(budget), budget !== AUCTION_DEFAULT_BUDGET),
      row('Tempo por lote', `${seconds} s`, seconds !== AUCTION_LOT_SECONDS),
    );
  }
  if (rules.build.method === 'random') build.push(row('Estilo do sorteio', STYLE_NAMES[rules.build.draftStyle], rules.build.draftStyle !== std.build.draftStyle));
  if (rules.build.method !== 'album' && rules.traits.allowed.length > 0) build.push(row('Cartas com característica', `${rules.build.variantChancePct}%`, rules.build.variantChancePct !== std.build.variantChancePct));
  build.push(
    row('Reservas no início', String(rules.build.reserves), rules.build.reserves !== std.build.reserves),
    row('Limite do banco', `${rules.build.benchLimit} ${rules.build.benchLimit === 1 ? 'reserva' : 'reservas'}`, rules.build.benchLimit !== std.build.benchLimit),
    row('Formações', `${rules.build.formations.length} de ${ALL_FORMATION_IDS.length}`, diffs(rules.build.formations, std.build.formations)),
    row('Técnicos', `${rules.build.coaches.length} de ${ALL_COACH_IDS.length}`, diffs(rules.build.coaches, std.build.coaches)),
    row('Escudos do time', rules.build.crestMode === 'chosen' ? `${rules.build.crests.length} escolhidos` : rules.build.crestMode === 'pool' ? (crestChoicesFor(rules) ? `Seguem o pool (${poolCrestIds(rules).length})` : 'Todos') : 'Todos', rules.build.crestMode !== std.build.crestMode),
    row('Táticas', `${rules.build.tactics.length} de ${ALL_TACTIC_IDS.length}`, diffs(rules.build.tactics, std.build.tactics)),
    row('Técnico Prime', rules.build.coachPrime ? 'Ligado' : 'Desligado', rules.build.coachPrime !== std.build.coachPrime),
    row('Filosofia de jogo', rules.build.philosophy ? 'Ligada' : 'Desligada', rules.build.philosophy !== std.build.philosophy),
    ...(rules.build.philosophy ? [row('Pontos de filosofia', `${rules.build.philosophyMatchPoints} por partida, ${rules.build.philosophyWinPoints} por vitória`, rules.build.philosophyMatchPoints !== std.build.philosophyMatchPoints || rules.build.philosophyWinPoints !== std.build.philosophyWinPoints)] : []),
    row('Bônus do Álbum', rules.build.albumBonuses !== false ? 'Ligados' : 'Desligados', rules.build.albumBonuses === false),
  );
  const clubProjects = !rules.club.projects ? 'Desligados' : ALL_PROJECT_IDS.some(id => rules.club.max[id] < 5 || rules.club.start[id] > 1) ? 'Com níveis ajustados' : 'Ligados';
  return [
    { id: 'format', title: 'Competição', rows: [
      row('Formato', FORMAT_NAMES[f.id], f.id !== std.format.id),
      row('Times', String(f.teamCount), f.teamCount !== std.format.teamCount),
      ...(f.id !== 'knockout' ? [row('Pontos da tabela', `${rules.tablePoints?.win ?? 3} por vitória, ${rules.tablePoints?.draw ?? 1} por empate, ${rules.tablePoints?.loss ?? 0} por derrota`, diffs(rules.tablePoints ?? std.tablePoints, std.tablePoints))] : []),
      ...(f.id !== 'knockout' ? [row('Desempate', ({ goalDifference: 'Saldo de gols', goalsFor: 'Gols marcados', wins: 'Vitórias' } as const)[rules.tableTieBreak ?? 'goalDifference'], (rules.tableTieBreak ?? 'goalDifference') !== 'goalDifference')] : []),
      row('Seus jogos', `até ${maxPlayerGames(f)}`, diffs(f, std.format)),
      ...(f.id === 'groups_knockout' ? [
        row('Grupos', `${f.groupCount} grupos de ${f.teamsPerGroup}`, f.id !== std.format.id || f.groupCount !== officialFormat.groupCount || f.teamsPerGroup !== officialFormat.teamsPerGroup),
        row('Rodadas dos grupos', String(f.groupRounds), f.id !== std.format.id || f.groupRounds !== officialFormat.groupRounds),
      ] : []),
      ...(f.id === 'league_knockout' ? [
        row('Rodadas da liga', String(f.leagueRounds), f.id !== std.format.id || f.leagueRounds !== officialFormat.leagueRounds),
        row('Playoff', f.qualifiedTeams > 16 ? `${f.qualifiedTeams - 16} ${f.qualifiedTeams - 16 === 1 ? 'confronto' : 'confrontos'}` : 'Sem playoff', f.id !== std.format.id || f.qualifiedTeams !== officialFormat.qualifiedTeams),
      ] : []),
      ...(f.id === 'league' ? [row('Turnos', f.leagueLegs === 2 ? 'Ida e volta' : 'Turno único', f.leagueLegs !== std.format.leagueLegs)]
        : [row('Mata-mata', `${f.knockoutLegs === 2 ? 'Ida e volta' : 'Jogo único'}, final ${f.finalSingleLeg ? 'em jogo único' : 'em ida e volta'}`, f.knockoutLegs !== std.format.knockoutLegs || f.finalSingleLeg !== std.format.finalSingleLeg)]),
    ] },
    { id: 'build', title: 'Montagem do time', rows: build },
    { id: 'pool', title: 'Cartas disponíveis', rows: [
      row('Origem', rules.pool.source === 'album' ? 'Meu Álbum' : 'Catálogo do jogo', rules.pool.source !== std.pool.source),
      row('Cartas no pool', String(poolViability(rules).size), diffs(rules.pool, std.pool)),
      row('Notas', `${rules.pool.minOverall} a ${rules.pool.maxOverall}`, rules.pool.minOverall !== std.pool.minOverall || rules.pool.maxOverall !== std.pool.maxOverall),
      row('Raridades', rarities, diffs(rules.pool.rarities, std.pool.rarities)),
      row('Países', list(rules.pool.nations, 3, 'Todos'), rules.pool.nations.length > 0),
      row('Clubes', list(rules.pool.clubs, 2, 'Todos'), rules.pool.clubs.length > 0),
      row('Características especiais', rules.traits.allowed.length === ALL_TRAIT_IDS.length ? 'Todas' : rules.traits.allowed.length === 0 ? 'Nenhuma' : `${rules.traits.allowed.length} de ${ALL_TRAIT_IDS.length}`, diffs(rules.traits, std.traits)),
    ] },
    { id: 'match', title: 'Partidas', rows: [
      row('Lesões', INTENSITY_NAMES[rules.match.injuries], rules.match.injuries !== std.match.injuries),
      row('Cartões', INTENSITY_NAMES[rules.match.cards], rules.match.cards !== std.match.cards),
      ...(rules.match.cards !== 'off' ? [row('Suspensões', rules.match.suspensions ? 'Ligadas' : 'Desligadas', rules.match.suspensions !== std.match.suspensions)] : []),
      ...(f.id !== 'league' ? [row('Prorrogação no mata-mata', rules.match.extraTime ? 'Ligada' : 'Direto nos pênaltis', rules.match.extraTime !== std.match.extraTime)] : []),
      row('Química do time', rules.match.chemistry !== false ? 'Ligada' : 'Desligada', rules.match.chemistry === false),
      row('Evolução dos jogadores', rules.match.playerGrowth !== false ? 'Ligada' : 'Desligada', rules.match.playerGrowth === false),
    ] },
    { id: 'economy', title: 'Créditos e clube', rows: [
      row('Créditos iniciais', String(rules.economy.startingPoints), rules.economy.startingPoints !== std.economy.startingPoints),
      row('Palpites', rules.economy.bets ? `Até ${rules.economy.betCap} por rodada` : 'Desligados', rules.economy.bets !== std.economy.bets || rules.economy.betCap !== std.economy.betCap),
      row('Créditos por partida', f.rewards.pointsEnabled ? `Vitória ${f.rewards.points.win}, empate ${f.rewards.points.draw}, derrota ${f.rewards.points.loss}` : 'Desligados', diffs([f.rewards.points.win, f.rewards.points.draw, f.rewards.points.loss, f.rewards.pointsEnabled], [officialRewards.points.win, officialRewards.points.draw, officialRewards.points.loss, officialRewards.pointsEnabled])),
      ...(f.rewards.pointsEnabled ? [
        row('Bônus por partida', `Gol ${f.rewards.points.goal}, saldo positivo ${f.rewards.points.goalDifference}, sem sofrer gol ${f.rewards.points.cleanSheet}`, diffs([f.rewards.points.goal, f.rewards.points.goalDifference, f.rewards.points.cleanSheet], [officialRewards.points.goal, officialRewards.points.goalDifference, officialRewards.points.cleanSheet])),
        ...(f.id !== 'league' ? [row('Créditos no mata-mata', f.rewards.knockoutPointsEnabled ? 'Ligados' : 'Desligados', f.rewards.knockoutPointsEnabled !== officialRewards.knockoutPointsEnabled)] : []),
      ] : []),
      row('Recrutamento', f.rewards.reinforcement === 'off' ? 'Sem ofertas' : `${REINFORCEMENT_NAMES[f.rewards.reinforcement]}, ${f.rewards.reinforcementOptions} cartas por oferta`, f.rewards.reinforcement !== officialRewards.reinforcement || f.rewards.reinforcementOptions !== officialRewards.reinforcementOptions || f.rewards.reinforcementUntilRound !== officialRewards.reinforcementUntilRound),
      ...(reinforcementOn ? [row('Ofertas até', f.rewards.reinforcement === 'stage' ? (f.id === 'knockout' ? `Até a fase ${windowEnd}` : stageNames[windowEnd] ? `Até ${stageNames[windowEnd]}` : `Fase ${windowEnd}`) : `Até a rodada ${windowEnd}`, f.rewards.reinforcementUntilRound !== officialRewards.reinforcementUntilRound)] : []),
      row('Itens da loja', (rules.economy.shopItems ?? SHOP_ITEM_IDS).length === SHOP_ITEM_IDS.length ? 'Todos' : `${(rules.economy.shopItems ?? SHOP_ITEM_IDS).length} de ${SHOP_ITEM_IDS.length}`, diffs(rules.economy.shopItems ?? SHOP_ITEM_IDS, SHOP_ITEM_IDS)),
      row('Preço da loja', `${rules.economy.shopPricePct}%`, rules.economy.shopPricePct !== std.economy.shopPricePct),
      row('Venda de reservas', `${rules.economy.sellPricePct}%`, rules.economy.sellPricePct !== std.economy.sellPricePct),
      row('Mercado entre jogadores', rules.economy.onlineMarket !== false ? 'Ligado' : 'Desligado', rules.economy.onlineMarket === false),
      row('Trocas entre jogadores', rules.economy.onlineTrades !== false ? 'Ligadas' : 'Desligadas', rules.economy.onlineTrades === false),
      row('Projetos do clube', clubProjects, diffs(rules.club, std.club)),
      row('Missões da competição', rules.missionsEnabled === false ? 'Desligadas' : 'Ligadas', rules.missionsEnabled === false),
    ] },
    { id: 'bots', title: 'Adversários', rows: [
      row('Dificuldade', DIFFICULTY_NAMES[rules.bots.difficulty], rules.bots.difficulty !== std.bots.difficulty),
      row('Força ao longo da copa', rules.bots.growth === 'standard' ? 'Padrão do jogo' : GROWTH_NAMES[rules.bots.growth].replace(/^./, c => c.toUpperCase()), rules.bots.growth !== std.bots.growth),
      row('Cartas dos bots', rules.bots.fromPool ? 'Do mesmo pool' : 'Catálogo inteiro', rules.bots.fromPool !== std.bots.fromPool),
      ...(botTraitsAllowed(rules.traits.allowed).length > 0 ? [row('Bots com característica', `${rules.bots.traitChancePct}%`, rules.bots.traitChancePct !== std.bots.traitChancePct)] : []),
    ] },
  ];
}

export function describeRuleSet(rules: RuleSet): { lines: string[]; maxGames: number } {
  const f = rules.format;
  return {
    maxGames: maxPlayerGames(f),
    lines: [
      `${FORMAT_NAMES[f.id]} com ${f.teamCount} times`,
      rules.build.method === 'album' ? `Você escolhe as ${squadSizeFor(rules)} cartas do seu Álbum, posição por posição` : rules.build.method === 'auction' ? `Leilão ao vivo com orçamento de ${rules.build.auctionBudget ?? AUCTION_DEFAULT_BUDGET} (sala online)` : rules.build.method === 'random' ? `Elenco sorteado, sem draft${rules.build.draftStyle === 'free' ? '' : ` (${STYLE_NAMES[rules.build.draftStyle]})`}` : rules.build.method === 'hybrid' ? `As ${rules.build.autoPicks} primeiras cartas sorteadas e o resto no draft` : `${rules.build.draftOptions} cartas por escolha${rules.build.draftStyle === 'strong' ? ' (só as de nota mais alta)' : rules.build.draftStyle === 'modest' ? ' (só as de nota mais baixa)' : rules.build.draftStyle === 'nation' ? ' (um país sorteado a cada escolha)' : rules.build.draftStyle === 'club' ? ' (um clube sorteado a cada escolha)' : ''} e ${rules.build.vetoes} vetos`,
      ...(rules.pool.clubs.length > 0 ? [`Só jogadores de ${rules.pool.clubs.length <= 2 ? rules.pool.clubs.join(' e ') : `${rules.pool.clubs.length} clubes`}`] : []),
      ...(rules.pool.nations.length > 0 ? [`Só jogadores de ${rules.pool.nations.length <= 3 ? rules.pool.nations.join(', ') : `${rules.pool.nations.length} países`}`] : []),
      `${poolViability(rules).size} cartas no pool, notas de ${rules.pool.minOverall} a ${rules.pool.maxOverall}`,
      ...matchLines(rules),
      ...clubLines(rules),
      ...(rules.traits.allowed.length === ALL_TRAIT_IDS.length ? [] : [rules.traits.allowed.length === 0 ? 'Sem características especiais' : `${rules.traits.allowed.length} características especiais liberadas`]),
      ...(rules.economy.bets ? [] : ['Sem palpites']),
      ...(crestChoicesFor(rules) ? [`${crestChoicesFor(rules)!.length} escudos para o time escolher`] : []),
      ...(rules.build.tactics.length === ALL_TACTIC_IDS.length ? [] : [`${rules.build.tactics.length} táticas liberadas`]),
      ...(rules.build.coachPrime ? [] : ['Sem técnico Prime']),
      ...(rules.build.philosophy ? [] : ['Sem filosofia de jogo dos técnicos']),
      rules.economy.startingPoints > 0 ? `Começa com ${rules.economy.startingPoints} créditos` : 'Começa sem créditos',
      ...(rules.economy.shopPricePct !== 100 ? [`Loja a ${rules.economy.shopPricePct}% do preço`] : []),
      ...(rules.economy.sellPricePct !== 100 ? [`Venda de reservas a ${rules.economy.sellPricePct}%`] : []),
      `Bots ${DIFFICULTY_NAMES[rules.bots.difficulty]}${rules.bots.fromPool ? ', do mesmo pool' : ', do catálogo inteiro'}${rules.bots.traitChancePct > 0 && botTraitsAllowed(rules.traits.allowed).length > 0 ? `, ${rules.bots.traitChancePct}% com característica` : ''}${rules.bots.growth !== 'standard' ? `, ${GROWTH_NAMES[rules.bots.growth]}` : ''}`,
    ],
  };
}
