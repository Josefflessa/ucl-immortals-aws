// Modo Personalizado: o conjunto de regras de uma competição. O jogo oficial não tem RuleSet (fica null) e todo
// consumidor lê `ruleSet ?? STANDARD_RULES`, então o caminho oficial não muda. Ver docs/design/features/modo-personalizado*.md.
import { createCompetitionFormat, type CompetitionFormat } from '../competition';
import { ALBUM_PICK_MINUTES, DRAFT_TURN_SECONDS } from '../../const';
import { AUCTION_DEFAULT_BUDGET, AUCTION_DEFAULT_MIN_BIDS, AUCTION_DEFAULT_POOL_MULTIPLIER, AUCTION_LOT_SECONDS } from '../auction';
import { COACHES, FORMATIONS, PLAYERS, TACTICS, type Rarity } from '../gameData';
import { baseFormationId } from '../formationVariants';
import { DRAFT_VARIANT_POOL } from '../engine/draft';
import { BOT_GROWTH_IDS, type BotGrowth } from '../engine/difficultyCurve';
import { PLAYABLE_CRESTS, canonicalClubName } from '../crests';
import { CLUB_PROJECT_LEVELS, CLUB_PROJECT_ORDER } from '../clubProjects';
import type { SurvivalConfig } from '../survival';

export const RULESET_VERSION = 1;
export const REGULAR_RARITIES = ['bronze', 'silver', 'gold', 'legendary', 'immortal'] as const;
export type RegularRarity = (typeof REGULAR_RARITIES)[number];

/** O que a carta pode esconder enquanto o elenco é montado (draft, sorteio e leilão): só a tela muda, o jogo segue igual. */
export const HIDEABLE_CARD_INFO = { overall: 'Overall e atributos', club: 'Clube', nation: 'País', position: 'Posição', rarity: 'Raridade' } as const;
export type CardInfoKey = keyof typeof HIDEABLE_CARD_INFO;
export const CARD_INFO_KEYS = Object.keys(HIDEABLE_CARD_INFO) as CardInfoKey[];
export const BOT_DIFFICULTIES = ['bronze', 'silver', 'gold', 'legendary', 'immortal'] as const;
export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number];
/** Como o elenco do jogador nasce: draft, sorteado, híbrido, escolhido do Álbum ou leilão ao vivo (online). */
export const BUILD_METHODS = ['draft', 'random', 'hybrid', 'album', 'auction'] as const;
export type BuildMethod = (typeof BUILD_METHODS)[number];
/** Países com cartas no catálogo, em ordem alfabética. */
export const ALL_NATIONS: readonly string[] = Array.from(new Set(PLAYERS.map(p => p.nation))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
/** Clubes com cartas no catálogo (pelo nome do escudo), em ordem alfabética. */
export const ALL_CLUBS: readonly string[] = Array.from(new Set(PLAYERS.map(p => canonicalClubName(p.club)))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
/** Como a força dos bots cresce ao longo da competição: constante, tardia (só aperta no mata-mata), padrão ou rápida. */
export const BOT_GROWTHS = BOT_GROWTH_IDS;
export type { BotGrowth };
/** Que tipo de carta o draft oferece: qualquer uma, só as de nota mais alta do pool ou só as de nota mais baixa. 'nation' sorteia um país a cada escolha e oferece só jogadores dele. */
export const DRAFT_STYLES = ['free', 'strong', 'modest', 'nation', 'club'] as const;
export type DraftStyle = (typeof DRAFT_STYLES)[number];
export const POOL_SOURCES = ['catalog', 'album'] as const;
export type PoolSource = (typeof POOL_SOURCES)[number];
/** Frequência de lesões e cartões numa partida. Só muda com que frequência acontecem, nunca o que cada projeto faz. */
export const INTENSITY_LEVELS = ['off', 'low', 'normal', 'high', 'extreme'] as const;
export type IntensityLevel = (typeof INTENSITY_LEVELS)[number];
/** Duração padrão (em segundos) do relógio dos 90 minutos no campo ao vivo (20s → 222 ms/min). */
export const DEFAULT_MATCH_CLOCK_SECONDS = 20;
export const matchClockTickMs = (clockSeconds?: number): number =>
  Math.round(((clockSeconds ?? DEFAULT_MATCH_CLOCK_SECONDS) * 1000) / 90);
export const SHOP_ITEM_IDS = ['playerPacks', 'uniqueChoice', 'scout', 'coach', 'turbinar', 'removeVariant'] as const;
export type CustomShopItem = (typeof SHOP_ITEM_IDS)[number];
export const INTENSITY_SCALE: Record<IntensityLevel, number> = { off: 0, low: 0.5, normal: 1, high: 2, extreme: 3 };

export interface RuleSet {
  version: typeof RULESET_VERSION;
  /** Formato com as recompensas próprias (recrutamento e créditos por partida). */
  format: CompetitionFormat;
  /** Pontos da tabela, separados dos créditos por partida. Ausente em modelos antigos. */
  tablePoints?: { win: number; draw: number; loss: number };
  tableTieBreak?: 'goalDifference' | 'goalsFor' | 'wins';
  economy: {
    /** Créditos da competição com que o time começa. Nunca moedas da conta. */
    startingPoints: number;
    /** Palpites nas partidas (com créditos da competição). */
    bets: boolean;
    /** Teto de créditos apostados por rodada (o bônus do projeto de palpites soma por cima). */
    betCap: number;
    /** Preço da loja em % (técnico, pacotes, Única, Caça-Talentos, Turbinar, Remover). 100 = o do jogo. */
    shopPricePct: number;
    /** Itens liberados na loja. Ausente em modelos antigos libera todos. */
    shopItems?: CustomShopItem[];
    /** Valor da venda de reservas em %. 100 = o do jogo. */
    sellPricePct: number;
    /** Venda de reservas ao banco. Desligada, a aba de venda some. Ausente em modelos antigos = ligada. */
    sellPlayers?: boolean;
    /** Mercado P2P (anúncios entre humanos em salas online). Ausente em modelos antigos = ligado. */
    onlineMarket?: boolean;
    /** Trocas diretas entre humanos em salas online. Ausente em modelos antigos = ligado. */
    onlineTrades?: boolean;
  };
  match: {
    /** Com que frequência alguém se lesiona. A duração e o Departamento Médico seguem como no jogo. */
    injuries: IntensityLevel;
    /** Com que frequência saem cartões amarelos e vermelhos. */
    cards: IntensityLevel;
    /** Suspensões por vermelho e por três amarelos. */
    suspensions: boolean;
    /** Mata-mata empatado depois dos 90 minutos: com prorrogação (padrão) ou direto nos pênaltis. */
    extraTime: boolean;
    /** Química do time (entrosamento por país e clube). Ausente = ligado. */
    chemistry?: boolean;
    /** Plano de jogo: trocas automáticas de tática durante a partida. Ausente = ligado. */
    tacticalPlan?: boolean;
    /** Evolução de atributos e especializações durante a competição. Ausente = ligado. */
    playerGrowth?: boolean;
    /** Duração do relógio dos 90 minutos em segundos (5–90, fora pausas de lances). Ausente = 20s (padrão). */
    clockSeconds?: number;
    /** Intervalo tático aos 45' (solo e liga online): pausa no intervalo para substituições e ajustes de formação/tática. Ausente = false. */
    halftimePause?: boolean;
    /** Acompanhar todas as partidas da rodada de uma vez, com relógio, placar e lances em cada card, em vez de abrir só a sua. Não convive com o intervalo tático. Ausente = false. */
    watchAllMatches?: boolean;
  };
  /** Mural de missões da competição. Ausente em modelos antigos significa ligado. */
  missionsEnabled?: boolean;
  /** Características especiais que podem aparecer (draft, recrutamento, bots) e ser compradas na loja. */
  traits: {
    allowed: string[];
  };
  club: {
    /** Projetos do clube (Centro de Recrutamento, Departamento Médico, e os outros). */
    projects: boolean;
    /** Nível com que cada projeto começa (1 a 5). */
    start: Record<string, number>;
    /** Nível máximo que cada projeto pode alcançar (1 a 5, nunca abaixo do inicial). */
    max: Record<string, number>;
  };
  /** Quais cartas aparecem no draft, no recrutamento e nos bots. */
  pool: {
    /** De onde vêm as cartas: o catálogo, ou o Álbum de quem joga. */
    source: PoolSource;
    rarities: RegularRarity[];
    /** Só jogadores destes países. Vazio, todos os países. */
    nations: string[];
    /** Só jogadores destes clubes (nome do escudo). Vazio, todos os clubes. Combina com os países. */
    clubs: string[];
    minOverall: number;
    maxOverall: number;
    /**
     * Só em tempo de jogo, quando `source` é o Álbum: as cartas que a conta tem naquele momento (congeladas ao iniciar).
     * Nunca vai para os modelos salvos nem para o servidor.
     */
    albumIds?: string[];
  };
  build: {
    /** Cartas oferecidas por rodada do draft. */
    draftOptions: number;
    /** Tempo por escolha, em segundos. Ausente em modelos antigos usa o padrão. */
    draftSeconds?: number;
    /** Prazo da escolha do Álbum em salas, em minutos. */
    albumPickMinutes?: number;
    /** Orçamento inicial de cada jogador no leilão ao vivo (moeda própria do leilão). */
    auctionBudget?: number;
    /** Tempo de cada lote no leilão ao vivo, em segundos. */
    auctionSeconds?: number;
    /** Lance mínimo de cada raridade no leilão ao vivo. */
    auctionMinBids?: Record<Rarity, number>;
    /** Chance (em %) de cada raridade nos lotes do leilão, somando 100. Ausente = o pool como ele é. */
    auctionRarityOdds?: Record<Rarity, number>;
    /** Multiplicador do baralho do leilão: quantas vezes o necessário entra em cada posição (1 = exato, 2 = dobro...). */
    auctionPoolMultiplier?: number;
    /** Mostrar na tela do leilão quantas cartas ainda vêm por setor (GOL, DEF, MEI, ATA). Ausente = ligado. */
    auctionShowRemaining?: boolean;
    /** Informações da carta escondidas até a revisão do elenco. */
    hiddenCardInfo?: CardInfoKey[];
    /** Vetos (trocar as opções) por draft. */
    vetoes: number;
    /** Chance (em %) de uma carta do draft vir com característica especial. */
    variantChancePct: number;
    method: BuildMethod;
    /** Campo legado, mantido desativado para modelos antigos. */
    overallCap: number;
    /** Estilo das opções do draft (muda só quais cartas do pool entram no sorteio). */
    draftStyle: DraftStyle;
    /** No híbrido, quantas das primeiras cartas saem sorteadas antes de você escolher o resto. */
    autoPicks: number;
    /** Reservas com que o time começa (o elenco tem 11 titulares mais estas). Padrão do jogo: 2. */
    reserves: number;
    /** Máximo de reservas no banco durante a competição, contando as contratadas. Acima disso a rodada não começa até vender. Padrão do jogo: 20. */
    benchLimit: number;
    /** Formações que o time pode usar (no mínimo 1). */
    formations: string[];
    /** Técnicos que o time pode usar (no mínimo 1). */
    coaches: string[];
    /** De onde vêm os escudos do time: todos, os que seguem os países e clubes do pool, ou a lista `crests`. */
    crestMode: CrestMode;
    /** Escudos liberados quando `crestMode` é 'chosen' (no mínimo 1). Guardada mesmo em outros modos. */
    crests: string[];
    /** Táticas que o time pode usar (no mínimo 1), no time e nos gatilhos da partida. */
    tactics: string[];
    /** Técnico Prime (evoluir o técnico por 5 vitórias e créditos). Desligado, ninguém evolui o técnico. */
    coachPrime: boolean;
    /** Filosofia de Jogo do técnico (a árvore de melhorias). Desligada, a aba some e nada é comprado nem rende pontos. */
    philosophy: boolean;
    /** Pontos de filosofia por partida jogada e a mais por vitória (o jogo ajusta ao tamanho da competição, como no padrão). */
    philosophyMatchPoints: number;
    philosophyWinPoints: number;
    /** Bônus de estrelas (★2–★5) e páginas completas do Álbum nas cartas. Ausente = ligado. */
    albumBonuses?: boolean;
  };
  bots: {
    difficulty: BotDifficulty;
    /** Como a força dos bots cresce até a final (a curva oficial é 'standard'). */
    growth: BotGrowth;
    /** Overall alvo do elenco base dos bots (65–95). Ausente = padrão da dificuldade. */
    baseOverall?: number;
    /** Quanto os bots buscam entrosamento e técnico compatível (0–100%). Ausente = padrão da dificuldade. */
    chemPct?: number;
    /** Força inicial dos bots em % (60–200). Ausente = padrão da dificuldade. */
    startPct?: number;
    /** Força final dos bots em % (60–250). Ausente = padrão da dificuldade. */
    endPct?: number;
    /** Bots recrutam só do mesmo pool filtrado. Desligado, usam o catálogo inteiro. */
    fromPool: boolean;
    /** Chance (em %) de cada titular dos bots ter uma característica especial. */
    traitChancePct: number;
    /** Quantas cartas Únicas (overall 99) entram no time titular de cada bot (0–11). Ausente = 0. */
    uniques?: number;
  };
  /** Modo Sobrevivência (solo): corrida infinita de ondas progressivas e Chefes. */
  survival?: SurvivalConfig;
}

/** Igual a MAX_RESERVE_PLAYERS do motor (um teste confere). Fica aqui para as regras não importarem o motor. */
export const STANDARD_BENCH_LIMIT = 20;

export function createStandardRules(): RuleSet {
  return {
    version: RULESET_VERSION,
    format: createCompetitionFormat('league_knockout'),
    tablePoints: { win: 3, draw: 1, loss: 0 },
    tableTieBreak: 'goalDifference',
    economy: { startingPoints: 0, bets: true, betCap: 200, shopPricePct: 100, sellPricePct: 100, sellPlayers: true, shopItems: [...SHOP_ITEM_IDS], onlineMarket: true, onlineTrades: true },
    match: { injuries: 'normal', cards: 'normal', suspensions: true, extraTime: true, chemistry: true, tacticalPlan: true, playerGrowth: true },
    missionsEnabled: true,
    traits: { allowed: [...DRAFT_VARIANT_POOL] },
    club: { projects: true, start: Object.fromEntries(CLUB_PROJECT_ORDER.map(id => [id, 1])), max: Object.fromEntries(CLUB_PROJECT_ORDER.map(id => [id, CLUB_PROJECT_LEVELS])) },
    pool: { source: 'catalog', nations: [], clubs: [], rarities: [...REGULAR_RARITIES], minOverall: 0, maxOverall: 99 },
    build: { draftOptions: 6, draftSeconds: DRAFT_TURN_SECONDS, albumPickMinutes: ALBUM_PICK_MINUTES, auctionBudget: AUCTION_DEFAULT_BUDGET, auctionSeconds: AUCTION_LOT_SECONDS, auctionMinBids: { ...AUCTION_DEFAULT_MIN_BIDS }, auctionPoolMultiplier: AUCTION_DEFAULT_POOL_MULTIPLIER, auctionShowRemaining: true, hiddenCardInfo: [], vetoes: 4, variantChancePct: 25, method: 'draft', draftStyle: 'free', overallCap: 0, autoPicks: 4, reserves: 2, benchLimit: STANDARD_BENCH_LIMIT, formations: FORMATIONS.map(f => f.id), coaches: COACHES.filter(c => !c.eventOnly).map(c => c.id), crestMode: 'all', crests: [], tactics: TACTICS.map(t => t.id), coachPrime: true, philosophy: true, philosophyMatchPoints: 1, philosophyWinPoints: 2, albumBonuses: true },
    bots: { difficulty: 'gold', growth: 'standard', fromPool: true, traitChancePct: 0 },
  };
}

/** Os valores de hoje. Quem quiser alterar clona com createStandardRules(). */
export const ALL_FORMATION_IDS: readonly string[] = FORMATIONS.map(f => f.id);
// Técnicos de evento só aparecem para quem os ganhou, então a regra vale para os do catálogo normal.
export const ALL_COACH_IDS: readonly string[] = COACHES.filter(c => !c.eventOnly).map(c => c.id);
const EVENT_COACH_IDS = new Set(COACHES.filter(c => c.eventOnly).map(c => c.id));

/** Sem regras (jogo oficial) tudo é permitido. */
export const coachAllowed = (rules: Pick<RuleSet, 'build'> | null | undefined, coachId: string): boolean =>
  !rules || EVENT_COACH_IDS.has(coachId) || rules.build.coaches.includes(coachId);
export const formationAllowed = (rules: Pick<RuleSet, 'build'> | null | undefined, formationId: string): boolean =>
  !rules || rules.build.formations.includes(baseFormationId(formationId));
/** Sem regras (jogo oficial) toda tática é permitida. */
export const tacticAllowed = (rules: Pick<RuleSet, 'build'> | null | undefined, tacticId: string): boolean =>
  !rules || rules.build.tactics.includes(tacticId);
/** A tática de quem começa: o Equilíbrio, se estiver liberado, senão a primeira liberada. */
export const defaultTacticFor = (rules: Pick<RuleSet, 'build'> | null | undefined): string =>
  !rules || rules.build.tactics.includes('balanced') ? 'balanced' : rules.build.tactics[0];
/** O técnico Prime existe? Sem regras (jogo oficial), sempre. */
export const coachPrimeAllowed = (rules: Pick<RuleSet, 'build'> | null | undefined): boolean => !rules || rules.build.coachPrime;
export const ALL_TRAIT_IDS: readonly string[] = [...DRAFT_VARIANT_POOL];
export const ALL_PROJECT_IDS: readonly string[] = CLUB_PROJECT_ORDER;
export const CREST_MODES = ['all', 'pool', 'chosen'] as const;
export type CrestMode = (typeof CREST_MODES)[number];
export const ALL_CREST_IDS: readonly string[] = PLAYABLE_CRESTS.map(c => c.id);
export const MIN_CRESTS = 1;
export const ALL_TACTIC_IDS: readonly string[] = TACTICS.map(t => t.id);
export const MIN_TACTICS = 1;
export const MIN_FORMATIONS = 1;
export const MIN_COACHES = 1;

export const STANDARD_RULES: Readonly<RuleSet> = createStandardRules();

/** Quantas cartas do elenco saem sorteadas: nenhuma no draft, todas no sorteio, as primeiras no híbrido. */
/** Cartas do elenco inicial: 11 titulares mais as reservas das regras (sem regras, 13 como no jogo oficial). */
export const squadSizeFor = (rules: Pick<RuleSet, 'build'> | null | undefined): number => 11 + (rules?.build.reserves ?? 2);

/** Reservas que o banco comporta. Sem regras (jogo oficial), o padrão do jogo. */
export const reserveLimitFor = (rules: Pick<RuleSet, 'build'> | null | undefined): number => rules?.build.benchLimit ?? STANDARD_BENCH_LIMIT;

export const autoPicksFor = (rules: Pick<RuleSet, 'build'>): number => (rules.build.method === 'random' ? squadSizeFor(rules) : rules.build.method === 'hybrid' ? rules.build.autoPicks : 0);

export function cloneRuleSet(rules: RuleSet): RuleSet {
  return JSON.parse(JSON.stringify(rules)) as RuleSet;
}

/** Um modelo salvo na conta. `adjusted` lista o que foi corrigido ao abrir um modelo de versão antiga. */
export interface SavedRuleModel { id: string; name: string; rules: RuleSet; adjusted: string[]; createdAt: number; updatedAt: number }

/** Modelos salvos por conta e tamanho do nome. */
export const MAX_RULE_MODELS = 20;
export const RULE_MODEL_NAME_MAX = 40;
