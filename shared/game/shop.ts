import { SINTONIA_BOOST_PER_STARTER, LINHAGEM_BOOST_PER_STARTER } from './traitBalance';
// UCL Immortals — Shop & points economy.
// Pure data + formulas (no React, no engine cycle): how many points a league match awards,
// what each shop item costs, and the escalating cost of training a player. The reducer in
// GameContext applies the effects; the generators (star pack / scout) live in gameEngine
// (they need the player pool). Designed to be a balanced points SINK, not a snowball.
import type { MatchResult } from './gameEngine';
import type { CompetitionPointsConfig } from './competition';
import { DECIMO_HOMEM_CHEM_BONUS } from './gameData';
import { activeMasteryNodes, hasPrinciple, MASTERY, type CoachMasteryBook } from './coachMastery';
import { IDOLO_STAT_BOOST, PADRINHO_AFILHADO_BOOST, PADRINHO_GOALS_PER_BOOST, PADRINHO_BOOST_PER_MILESTONE, AGREGADOR_STAT_BOOST_PER_TRAIT, MIDIATICO_CREDITS_PER_GOAL, PIPOQUEIRO_LEAGUE_BOOST, PIPOQUEIRO_KO_PENALTY, FORASTEIRO_STAT_BOOST, FORASTEIRO_CHEM_PENALTY_PER_PLAYER, TODOS_POR_UM_STAT_BOOST, TODOS_POR_UM_CHEM_BONUS, CAPITAO_NATO_BASE_MULTIPLIER, FRAGIL_STAT_BOOST, PRODIGIO_BOOST_PER_START, RESILIENTE_DEFEAT_BOOST, GARCOM_ASSISTS_PER_BOOST, PACIENTE_FREE_STARTS, PACIENTE_STAT_BOOST_PER_START, PACIENTE_CHEM_PER_START, ENCOSTADO_BOOST_PER_BENCH_GAME, MINIMALISTA_BOOST_PER_EMPTY_SLOT } from './traitBalance';
export const PLAYER_PACK_RARITIES = ['bronze', 'silver', 'gold', 'legendary', 'immortal', 'unique'] as const;
export type PlayerPackRarity = typeof PLAYER_PACK_RARITIES[number];
export type RegularPlayerPackRarity = Exclude<PlayerPackRarity, 'unique'>;

export const PLAYER_PACK_META: Record<PlayerPackRarity, {
  label: string;
  icon: string;
  color: string;
  description: string;
}> = {
  bronze: { label: 'BRONZE', icon: '🥉', color: '#CD7F32', description: 'A base do elenco, com jogadores de raridade Bronze.' },
  silver: { label: 'PRATA', icon: '🥈', color: '#A8A8B8', description: 'Peças confiáveis para fortalecer o time.' },
  gold: { label: 'OURO', icon: '🥇', color: '#C9A84C', description: 'Jogadores de alto nível para dar qualidade ao elenco.' },
  legendary: { label: 'LENDÁRIA', icon: '🔥', color: '#FF8C00', description: 'Cartas históricas de raridade Lendária.' },
  immortal: { label: 'IMORTAL', icon: '👑', color: '#FFD700', description: 'Ícones raros de raridade Imortal.' },
  unique: { label: 'ÚNICA', icon: '⭐', color: '#F0E6C0', description: 'Cartas especiais de overall 99 e até duas características.' },
};

// ── Points earned per league match (performance-based, with catch-up for losses) ──
const WIN_PTS = 100;
const DRAW_PTS = 45;
const LOSS_PTS = 15;          // even a loss pays a little so you're never stuck
const GD_PTS = 12;            // per goal of POSITIVE margin
const GOAL_PTS = 3;           // per goal scored (rewards attacking)
const CLEAN_SHEET_PTS = 20;   // not conceding

export interface MatchPoints {
  /** Stable match identity used to acknowledge the reward exactly once in the UI. */
  matchKey?: string;
  total: number;
  outcome: 'win' | 'draw' | 'loss';
  goalsFor: number;
  goalsAgainst: number;
  gd: number;
  cleanSheet: boolean;
  base: number;
  gdBonus: number;
  goalsBonus: number;
  csBonus: number;
  /** Optional post-match modifiers, populated after the project/variant bonuses are applied. */
  baseTotal?: number;
  supportersBonus?: number;
  supportersPercent?: number;
  supportersVenue?: 'home' | 'away' | 'neutral';
  magnataBonus?: number;
  magnataPercent?: number;
  /** 📺 Midiático — credits from its goals. */
  midiaticoBonus?: number;
  /** 🔥 Recuperação — extra credits paid on a loss, scaled by the CURRENT losing streak. */
  lossStreakBonus?: number;
  lossStreakAfter?: number;
}

// Points the PLAYER earns from one finished league match (from their perspective).
export function computeMatchPoints(result: MatchResult, playerTeamId: string): MatchPoints {
  return computeMatchPointsWithConfig(result, playerTeamId, {
    win: WIN_PTS,
    draw: DRAW_PTS,
    loss: LOSS_PTS,
    goalDifference: GD_PTS,
    goal: GOAL_PTS,
    cleanSheet: CLEAN_SHEET_PTS,
  });
}

/** Same breakdown as the current economy, with values supplied by the format preset. */
export function computeMatchPointsWithConfig(result: MatchResult, playerTeamId: string, config: CompetitionPointsConfig): MatchPoints {
  const isHome = result.homeTeamId === playerTeamId;
  const goalsFor = isHome ? result.homeGoals : result.awayGoals;
  const goalsAgainst = isHome ? result.awayGoals : result.homeGoals;
  const gd = goalsFor - goalsAgainst;
  const outcome: MatchPoints['outcome'] = gd > 0 ? 'win' : gd < 0 ? 'loss' : 'draw';

  const base = outcome === 'win' ? config.win : outcome === 'draw' ? config.draw : config.loss;
  const gdBonus = Math.max(0, gd) * config.goalDifference;
  const goalsBonus = goalsFor * config.goal;
  const csBonus = goalsAgainst === 0 ? config.cleanSheet : 0;

  return { total: base + gdBonus + goalsBonus + csBonus, outcome, goalsFor, goalsAgainst, gd, cleanSheet: goalsAgainst === 0, base, gdBonus, goalsBonus, csBonus };
}

// ── 🔥 Recuperação — catch-up bonus for teams stuck on a losing streak ──
// Every loss still pays LOSS_PTS as usual; on TOP of that, each consecutive loss
// beyond the first adds another step, capped so it never reaches WIN_PTS. A win
// or a draw resets the streak back to zero.
export const LOSS_STREAK_BONUS_STEP = 15;
export const LOSS_STREAK_BONUS_MAX_STEPS = 5; // 6th+ loss in a row caps the bonus

/** `priorLossStreak` is how many losses in a row happened BEFORE this match. */
export function lossStreakBonus(outcome: MatchPoints['outcome'], priorLossStreak: number): number {
  if (outcome !== 'loss') return 0;
  const steps = Math.min(Math.max(0, Math.floor(priorLossStreak)), LOSS_STREAK_BONUS_MAX_STEPS);
  return steps * LOSS_STREAK_BONUS_STEP;
}

/** Next streak value to persist on the team after this match's outcome. */
export function nextLossStreak(outcome: MatchPoints['outcome'], priorLossStreak: number): number {
  return outcome === 'loss' ? Math.max(0, Math.floor(priorLossStreak)) + 1 : 0;
}

// ── Fixed item costs ──
export const SHOP_COSTS = {
  changeCoach: 250,
  turbinar: 300,
  playerPack: {
    bronze: 60,
    silver: 100,
    gold: 160,
    legendary: 300,
    immortal: 450,
    unique: 850,
  } satisfies Record<PlayerPackRarity, number>,
  playerPackReroll: 150,
  scout: 220,
  removeVariant: 150, // 🧹 remove a característica de um jogador (pra poder aplicar outra)
  uniqueCard: 850,    // ⭐ Escolher Única (oferta de 4 Únicas da coleção por rodada; o jogador escolhe uma, overall 99)
} as const;

export function playerPackCost(rarity: PlayerPackRarity): number {
  return SHOP_COSTS.playerPack[rarity];
}

/** 🏷️ Pechincheiro: discount on shop items while one is in the squad (does not stack). */
export const PECHINCHEIRO_DISCOUNT = 0.15;

/**
 * Price of a shop item (Turbinar, removing a characteristic, packs, Caça-Talentos,
 * coach change) for this squad. Training, physio and club projects never use it.
 */
export function shopItemCost(
  baseCost: number,
  players: ReadonlyArray<{ pechincheiro?: boolean } | null | undefined>,
  // 🎓 Pechincha (princípio da Filosofia de Jogo) raises the discount for the team's active coach.
  team?: { coachId: string; coachMastery?: CoachMasteryBook },
): number {
  if (!players.some(player => player?.pechincheiro)) return baseCost;
  const discount = team && hasPrinciple(activeMasteryNodes(team), 'pechincheiro') ? MASTERY.pechincheiroDiscount : PECHINCHEIRO_DISCOUNT;
  return Math.round(baseCost * (1 - discount));
}

export function isPlayerPackRarity(value: unknown): value is PlayerPackRarity {
  return typeof value === 'string' && (PLAYER_PACK_RARITIES as readonly string[]).includes(value);
}

export function isRegularPlayerPackRarity(value: unknown): value is Exclude<PlayerPackRarity, 'unique'> {
  return isPlayerPackRarity(value) && value !== 'unique';
}

// ⭐ Técnico Prime (Fase 2): critério + custo pra evoluir o técnico.
export const PRIME_COST = 500;
export const PRIME_WINS_REQUIRED = 5;
export function canEvolvePrime(wins: number, points: number): boolean {
  return wins >= PRIME_WINS_REQUIRED && points >= PRIME_COST;
}

// 🏪 Mercado (venda solo): quanto o jogador recebe ao vender uma RESERVA, por raridade.
// Calibrado modesto vs. ganho por partida (~100-150 pts) pra recompensar sem virar farm.
const SELL_VALUES: Record<string, number> = {
  bronze: 30,
  silver: 60,
  gold: 100,
  legendary: 180,
  immortal: 250,
  unique: 400,
};
export function sellValue(rarity: string): number {
  return SELL_VALUES[rarity] ?? SELL_VALUES.bronze;
}

export type TrainAttr = 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'vision' | 'composure';
export const TRAIN_ATTRS: { key: TrainAttr; label: string }[] = [
  { key: 'pace', label: 'RITMO' },
  { key: 'shooting', label: 'FINALIZAÇÃO' },
  { key: 'passing', label: 'PASSE' },
  { key: 'dribbling', label: 'DRIBLE' },
  { key: 'defending', label: 'DEFESA' },
  { key: 'physical', label: 'FÍSICO' },
  { key: 'vision', label: 'VISÃO' },
  { key: 'composure', label: 'COMPOSTURA' },
];

// ── "Turbinar Carta" — the special variants the player can buy onto a card. ──
export type ShopVariant = 'inForm' | 'lobo' | 'coringa' | 'nomade' | 'pilar' | 'martir' | 'idolo' | 'decimoHomem' | 'pipoqueiro' | 'noe' | 'forasteiro' | 'colecionador' | 'estribado' | 'todosPorUm' | 'capitaoNato' | 'magnata' | 'fragil' | 'prodigio' | 'resiliente' | 'goleador' | 'garcom' | 'arrogante' | 'mercenario' | 'padrinho' | 'lapidador' | 'apostador' | 'agregador' | 'humilde' | 'pechincheiro' | 'midiatico' | 'mentor' | 'improvisador' | 'desenfreado' | 'fazTudo' | 'fominha' | 'poliglota' | 'paciente' | 'encostado' | 'minimalista' | 'sintonia' | 'linhagem';
/** Aposentadas: seguem válidas nas cartas e no histórico, mas saem do draft, do Turbinar e das missões. */
export const RETIRED_VARIANTS: readonly ShopVariant[] = ['inForm', 'lobo', 'pilar', 'nomade', 'fazTudo'];
/** Catálogo completo (inclui as aposentadas) — rótulos/ícones para cartas antigas. */
export const VARIANT_CATALOG: { key: ShopVariant; icon: string; label: string; color: string; desc: string }[] = [
  { key: 'inForm', icon: '⚡', label: 'Em Alta', color: '#39FF14', desc: 'A carta recebe +4 em todos os atributos. Esse bônus já está incluído nos valores dela.' },
  { key: 'lobo', icon: '🐺', label: 'Lobo Solitário', color: '#A855F7', desc: 'A carta recebe +7 em todos os atributos. Cada Lobo titular reduz em 12 a química geral do time, e as penalidades se somam.' },
  { key: 'coringa', icon: '🃏', label: 'Coringa', color: '#EF4444', desc: 'Ignora as penalidades por jogar fora de posição. Como titular, recebe +1 em todos os atributos por jogador do XI na posição secundária e +2 por jogador fora de posição. Cada Coringa calcula o próprio bônus.' },
  { key: 'nomade', icon: '🌍', label: 'Nômade', color: '#3B82F6', desc: 'Característica aposentada: não cria vínculo de química com os titulares.' },
  { key: 'pilar', icon: '🧱', label: 'Pilar', color: '#FFFFFF', desc: 'Cada Pilar titular acrescenta +12 de química geral ao time.' },
  { key: 'martir', icon: '🩸', label: 'Mártir', color: '#B91C1C', desc: 'Começa com 6 pontos para distribuir entre até dois titulares. Cada ponto dá +1 em todos os atributos ao escolhido e tira 1 do Mártir. Cada vitória em que ele começa titular libera mais 2 pontos.' },
  { key: 'idolo', icon: '❤️', label: 'Ídolo', color: '#F59E0B', desc: `Como titular, cada outro titular do mesmo clube concede +${IDOLO_STAT_BOOST} em todos os atributos ao XI, incluindo o próprio Ídolo. Com vários Ídolos, cada jogador recebe apenas o maior bônus elegível.` },
  { key: 'decimoHomem', icon: '🪑', label: '12º Homem', color: '#14B8A6', desc: `Enquanto estiver no banco, dá +1 em todos os atributos ao XI e +${DECIMO_HOMEM_CHEM_BONUS} de química geral ao time.` },
  { key: 'pipoqueiro', icon: '🍿', label: 'Pipoqueiro', color: '#EC4899', desc: `Cada titularidade na fase de liga dá +${PIPOQUEIRO_LEAGUE_BOOST} em todos os atributos. Cada titularidade no mata-mata tira ${PIPOQUEIRO_KO_PENALTY}. Os dois contadores são separados.` },
  { key: 'noe', icon: '🛟', label: 'Noé', color: '#22D3EE', desc: 'Como titular, recebe +2 em todos os atributos por jogador titular sem característica especial. Cada um também dá +2 de química geral ao time.' },
  { key: 'forasteiro', icon: '🧳', label: 'Forasteiro', color: '#A3E635', desc: `Como titular, recebe +${FORASTEIRO_STAT_BOOST} em todos os atributos por cada colega titular de outro clube e outra nacionalidade. Cada colega assim também reduz em ${FORASTEIRO_CHEM_PENALTY_PER_PLAYER} a química geral do time.` },
  { key: 'colecionador', icon: '🧩', label: 'Colecionador', color: '#C084FC', desc: 'Como titular, recebe +1 em todos os atributos por jogador na reserva. Cada Colecionador calcula o próprio bônus.' },
  { key: 'estribado', icon: '💰', label: 'Estribado', color: '#FACC15', desc: 'Recebe +1 em todos os atributos a cada 100 créditos disponíveis. Cada Estribado calcula o próprio bônus pelo saldo.' },
  { key: 'todosPorUm', icon: '🤝', label: 'Todos por um', color: '#4ADE80', desc: `Se os 11 titulares tiverem a característica, todo o XI recebe +${TODOS_POR_UM_STAT_BOOST} em todos os atributos e o time ganha +${TODOS_POR_UM_CHEM_BONUS} de química geral.` },
  { key: 'capitaoNato', icon: '🗣️', label: 'Capitão Nato', color: '#F97316', desc: `Quando é escolhido como capitão, multiplica o bônus de capitão aplicado ao XI por ×${CAPITAO_NATO_BASE_MULTIPLIER} e soma ×1 a cada vitória do time com ele como capitão.` },
  { key: 'magnata', icon: '🤑', label: 'Magnata', color: '#16A34A', desc: 'Como titular, aumenta os créditos-base da partida: +10% na primeira partida e +5% a mais a cada partida como titular nesta competição. Não empilha com outros Magnatas.' },
  { key: 'fragil', icon: '🩹', label: 'Frágil', color: '#F59E0B', desc: `Como titular, tem 50% de chance de sofrer uma lesão na partida. Cada recuperação completa dá +${FRAGIL_STAT_BOOST} em todos os atributos.` },
  { key: 'prodigio', icon: '📈', label: 'Prodígio', color: '#FDE047', desc: `Ganha +${PRODIGIO_BOOST_PER_START} em todos os atributos por partida iniciada como titular.` },
  { key: 'resiliente', icon: '🔥', label: 'Resiliente', color: '#FB7185', desc: `Ganha +${RESILIENTE_DEFEAT_BOOST} em todos os atributos quando o time perde uma partida que ele começou como titular.` },
  { key: 'goleador', icon: '⚽', label: 'Goleador', color: '#F97316', desc: 'Ganha +1 em todos os atributos a cada 3 gols marcados na competição.' },
  { key: 'garcom', icon: '🎯', label: 'Garçom', color: '#38BDF8', desc: `Ganha +${1 / GARCOM_ASSISTS_PER_BOOST} em todos os atributos por assistência na competição.` },
  { key: 'arrogante', icon: '👑', label: 'Arrogante', color: '#E879F9', desc: 'Ganha +2 em todos os atributos por gol. A cada 2 gols, os outros titulares perdem 1 em todos os atributos. As penalidades de vários Arrogantes se somam.' },
  { key: 'mercenario', icon: '🏆', label: 'Conquistador', color: '#F59E0B', desc: 'Ganha +2 em todos os atributos por missão concluída na competição.' },
  { key: 'padrinho', icon: '🤵', label: 'Padrinho', color: '#C4B5FD', desc: `O afilhado recebe +${PADRINHO_AFILHADO_BOOST} em todos os atributos quando ambos começam como titulares. Sem escolha, o afilhado é o titular de maior geral. A cada ${PADRINHO_GOALS_PER_BOOST} gols elegíveis do afilhado, o Padrinho ganha +${PADRINHO_BOOST_PER_MILESTONE} permanente em todos os atributos.` },
  { key: 'lapidador', icon: '💎', label: 'Lapidador', color: '#93C5FD', desc: 'A cada vitória iniciada como titular, dá +1 permanente em todos os atributos a cada jogador da reserva. Vários Lapidadores somam seus bônus.' },
  { key: 'apostador', icon: '🎲', label: 'Apostador', color: '#D9752F', desc: 'Ganha +2 permanentes em todos os atributos por aposta vencida enquanto estiver no elenco.' },
  { key: 'agregador', icon: '🔗', label: 'Agregador', color: '#A5ACC2', desc: `Como titular, dá +${AGREGADOR_STAT_BOOST_PER_TRAIT} em todos os atributos ao XI por tipo diferente de característica especial entre os titulares. Cada tipo conta uma vez, e o bônus não se acumula entre Agregadores.` },
  { key: 'humilde', icon: '🌱', label: 'Humilde', color: '#FF2BD6', desc: 'Como titular, cada Bronze titular dá +2 e cada Prata titular dá +1 em todos os atributos ao XI.' },
  { key: 'pechincheiro', icon: '🏷️', label: 'Pechincheiro', color: '#E0315F', desc: 'Enquanto estiver no elenco, como titular ou reserva, reduz em 15% o custo de Turbinar, remover características, comprar pacotes, usar o Caça-Talentos e trocar de técnico.' },
  { key: 'midiatico', icon: '📺', label: 'Midiático', color: '#7C6FF0', desc: `Cada gol marcado depois de receber a característica rende ${MIDIATICO_CREDITS_PER_GOAL} créditos.` },
  { key: 'mentor', icon: '🧑‍🏫', label: 'Mentor', color: '#8B5E3C', desc: 'Cada vitória em que começa titular dá +1 de progresso de evolução a todo o elenco.' },
  { key: 'improvisador', icon: '🔀', label: 'Improvisador', color: '#A6A83C', desc: 'Como titular, cada jogador em posição secundária acrescenta +8 à química geral, e cada jogador fora de posição acrescenta +12.' },
  { key: 'desenfreado', icon: '🚀', label: 'Desenfreado', color: '#D2A86E', desc: 'Com ele titular, todo o XI recebe +1 em todos os atributos a cada 4 pontos de química geral acima de 100.' },
  { key: 'fazTudo', icon: '🔧', label: 'Faz-Tudo', color: '#4A6FD9', desc: 'Aprende posições em duas etapas, cada uma com 2 partidas como titular na mesma posição. Fora de posição, ela vira secundária até o fim da competição. Já como secundária, vira a posição normal, sem penalidade.' },
  { key: 'fominha', icon: '🍽️', label: 'Fominha', color: '#B32D45', desc: 'Depois de receber a característica, cada gol marcado como titular dá +1 em todos os atributos e reduz em 2 a química geral do time.' },
  { key: 'poliglota', icon: '💬', label: 'Poliglota', color: '#8FD6B4', desc: 'Como titular, ganha +1 em todos os atributos por cada nacionalidade diferente da sua entre titulares e reservas. Cada nacionalidade conta uma vez.' },
  { key: 'paciente', icon: '⏳', label: 'Paciente', color: '#0D0DF2', desc: `As primeiras ${PACIENTE_FREE_STARTS} partidas como titular com a característica não dão bônus. A partir da ${PACIENTE_FREE_STARTS + 1}ª, cada nova titularidade soma +${PACIENTE_STAT_BOOST_PER_START} em todos os atributos da carta e +${PACIENTE_CHEM_PER_START} de química geral, e os dois bônus acumulam.` },
  { key: 'encostado', icon: '🦺', label: 'Encostado', color: '#9E2E93', desc: `Ganha +${ENCOSTADO_BOOST_PER_BENCH_GAME} em todos os atributos por partida que passa no banco com a característica. O bônus acumula e permanece quando a carta passa a ser titular.` },
  { key: 'sintonia', icon: '🔁', label: 'Repetidor', color: '#367126', desc: `Como titular, identifica a característica especial mais comum entre os titulares, exceto Repetidor. Cada titular com ela dá +${SINTONIA_BOOST_PER_STARTER} em todos os atributos ao time. Vários Repetidores somam seus bônus.` },
  { key: 'linhagem', icon: '🚩', label: 'Embaixador', color: '#A2436D', desc: `Como titular, cada carta titular da mesma raridade dá +${LINHAGEM_BOOST_PER_STARTER} em todos os atributos ao time. O bônus conta uma vez por raridade, mesmo com vários Embaixadores da mesma raridade.` },
  { key: 'minimalista', icon: '👕', label: 'Minimalista', color: '#2E6C9E', desc: `Enquanto for titular, recebe +${MINIMALISTA_BOOST_PER_EMPTY_SLOT} em todos os atributos por vaga vazia no banco.` },
];

/** Frases curtas que completam as regras sem separá-las em categorias. */
const VARIANT_RULE_NOTES: Partial<Record<ShopVariant, { count?: string; copies?: string }>> = {
  martir: {
    copies: 'Cada Mártir tem seu próprio saldo, e os bônus e sacrifícios de vários Mártires se somam.',
  },
  pilar: { copies: 'O bônus de cada Pilar titular se soma ao dos demais.' },
  pipoqueiro: { count: 'Só entram na conta as partidas que ele começou como titular depois de receber a característica.' },
  decimoHomem: { copies: 'Cada 12º Homem no banco acrescenta seu bônus ao time.' },
  fragil: { count: 'Só contam recuperações completas depois de receber a característica.' },
  prodigio: { count: 'Só entram na conta as partidas que ele começou como titular depois de receber a característica.' },
  resiliente: { count: 'Só contam as derrotas em partidas que ele começou como titular depois de receber a característica.' },
  goleador: { count: 'Os gols feitos antes de receber a característica também contam.' },
  garcom: { count: 'As assistências feitas antes de receber a característica também contam.' },
  arrogante: {
    count: 'Os gols da competição também contam quando foram marcados antes de receber a característica.',
    copies: 'Cada Arrogante aplica a própria penalidade, e elas se somam.',
  },
  mercenario: { count: 'As missões concluídas antes de receber a característica também contam.' },
  padrinho: {
    count: 'Só contam gols marcados depois que o Padrinho recebe a característica, em partidas que ele e o afilhado começam como titulares.',
    copies: 'Vários Padrinhos podem escolher o mesmo afilhado, e os bônus se somam.',
  },
  lapidador: {
    count: 'Só contam vitórias em partidas que ele começou como titular depois de receber a característica.',
  },
  apostador: { count: 'Só contam apostas vencidas depois que recebe a característica e enquanto ela estiver no elenco.' },
  mentor: {
    count: 'Só contam as partidas que ele começou como titular depois de receber a característica. Com Escola de Talentos, empates também contam.',
    copies: 'Mesmo com mais de um Mentor, o elenco recebe +1 de evolução uma única vez por partida.',
  },
  todosPorUm: { copies: 'O bônus é aplicado uma única vez, mesmo que mais de um titular tenha a característica.' },
  humilde: { copies: 'O bônus é aplicado uma única vez ao XI, mesmo com vários Humildes titulares.' },
  pechincheiro: { copies: 'Um Pechincheiro já ativa o desconto completo, mesmo que haja outros no elenco.' },
  improvisador: { copies: 'O bônus de química é calculado uma vez para o time, mesmo com vários Improvisadores.' },
  desenfreado: { copies: 'O bônus é aplicado uma vez ao XI, mesmo com vários Desenfreados.' },
  noe: { copies: 'Cada Noé calcula seu bônus individualmente, e os ganhos de química se somam.' },
  fazTudo: { count: 'Só contam partidas que ele começou como titular depois de receber a característica. Cada posição e etapa têm seu próprio contador.' },
  forasteiro: { copies: 'Cada Forasteiro calcula o próprio bônus e penalidade. As perdas de química se somam.' },
  paciente: { count: 'Só contam as partidas que ele começou como titular depois de receber a característica. Partidas no banco não contam.' },
  encostado: { count: 'Só contam as partidas no banco depois de receber a característica, e só quando ele estava disponível.' },
  minimalista: { copies: 'Cada Minimalista titular calcula o próprio bônus. O banco comporta até 20 reservas, e o bônus é recalculado conforme o banco muda.' },
  fominha: { copies: 'Cada Fominha ganha o próprio bônus, e as perdas de química do time se somam.' },
};

/** Returns the same natural-language text for the shop, card tooltip and player sheet. */
export function variantRuleNote(key: ShopVariant): string {
  const notes = VARIANT_RULE_NOTES[key];
  if (!notes) return '';
  return [notes.count, notes.copies].filter(Boolean).join(' ');
}

/** Shared short copy for the shop and card tooltip. */
export function variantDescription(key: ShopVariant): string {
  const variant = VARIANT_CATALOG.find(item => item.key === key);
  return [variant?.desc, variantRuleNote(key)].filter(Boolean).join(' ');
}

/** O que dá pra comprar no Turbinar: o catálogo sem as aposentadas. */
export const TURBINAR_VARIANTS = VARIANT_CATALOG.filter(v => !RETIRED_VARIANTS.includes(v.key));
