// UCL Immortals — Panteão do Olimpo: as doze provas, os selos e a Ambrosia (docs/design/features/panteao-do-olimpo.md).
// Tudo aqui é função pura sobre as competições da conta: o servidor passa as competições concluídas na janela e recebe o progresso
// de cada deus, o que já foi conquistado e a Ambrosia devida. Nada daqui altera o motor da partida.
import { ASCENSAO_GODS, ASCENSAO_PRICES } from './ascensaoCatalog';
import { PANTEAO_MAIN_EVENT, mainEventRotationDay } from './mainEvents';

export const PANTEAO_ID = PANTEAO_MAIN_EVENT.id;
/** Abre quando a Bola de Ouro fecha (28 de novembro de 2026, 12:00 em Brasília). */
export const PANTEAO_STARTS_AT = PANTEAO_MAIN_EVENT.startsAt;
/** O evento termina junto do passe: fim da Temporada 1 (Valhalla), 1 de janeiro de 2027, 00:00 em Brasília. */
export const PANTEAO_ENDS_AT = PANTEAO_MAIN_EVENT.endsAt;

/** O que vale: Lendário e Imortal, competições completas, solo ou online. */
export const PANTEAO_DIFFICULTIES: readonly string[] = ['legendary', 'immortal'];

export type PanteaoTier = 'offering' | 'blessing' | 'apex';
export const PANTEAO_TIERS: readonly PanteaoTier[] = ['offering', 'blessing', 'apex'];
/** Ambrosia paga ao concluir cada nível. O Ápice não vale selo. */
export const PANTEAO_TIER_AMBROSIA: Record<PanteaoTier, number> = { offering: 250, blessing: 650, apex: 1200 };
export const PANTEAO_PROMETHEUS_ID = 'prometeu';
/** Ápice de Prometeu: o fogo roubado. Título no Imortal com 15 vitórias em 15, nenhum gol sofrido e tantos gols ou mais (sem Dobra, é um feito). */
export const PANTEAO_PROMETHEUS_APEX_GOALS = 160;
/** Hermes conta as competições em que a maior sequência de vitórias chegou a tantas. */
export const PANTEAO_HERMES_STREAK = 12;
/** O Ápice de Hermes pede, além da sequência, no máximo estes gols sofridos na competição. */
export const PANTEAO_HERMES_APEX_MAX_GOALS_AGAINST = 3;
/** Ambrosia por competição elegível, mais o extra do título. */
export const PANTEAO_COMPETITION_AMBROSIA = 15;
export const PANTEAO_TITLE_AMBROSIA = 25;
/** Gols marcados também pagam: 1 Ambrosia a cada 3 gols, sem teto (pedido do usuário, 2026-11-28). */
export const PANTEAO_GOALS_PER_AMBROSIA = 3;
/** Presente do dia: a primeira competição elegível de cada dia (calendário de Brasília) paga isto a mais. Sem resgate, nada se perde. */
export const PANTEAO_DAILY_AMBROSIA = 25;
/** Patrono: acréscimo de Ambrosia nas provas do próprio deus. */
export const PANTEAO_PATRON_BONUS = 1;
/** Patrono: a Oferenda e a Bênção do deus escolhido pedem 30% menos (o Ápice não muda, é um feito). */
export const PANTEAO_PATRON_GOAL_DISCOUNT = 0.3;
/** Prometeu só abre depois de tantas Oferendas. */
export const PANTEAO_PROMETHEUS_OFFERINGS = 8;

/** O que o servidor lê de cada competição concluída (report_json). Campos ausentes valem zero. */
export interface PanteaoCompetition {
  id: string;
  completedAt: number;
  difficultyId: string;
  champion: boolean;
  partial?: boolean;
  /** Peso do amuleto Progresso em Dobro usado na competição (1 sem amuleto). Multiplica as somas e as contagens, nunca os feitos de uma competição só. */
  amuletWeight?: number;
  goals: number;
  goalsAgainst: number;
  /** Detalhes de campanha (CareerSummary). Null nas competições antigas. */
  career: {
    longRangeGoals?: number; headerGoals?: number; setPieceGoals?: number; counterAttackGoals?: number; hatTricks?: number;
    lateWinningMatches?: number; threeScorerMatches?: number; winsBy5?: number; bestWinStreak?: number;
    comebackWins?: number; tripleAssistMatches?: number;
  } | null;
}

/** soma = soma entre as competições. pico = o melhor de uma competição só. */
type Metric =
  | { kind: 'sum'; of: (competition: PanteaoCompetition) => number }
  | { kind: 'titles'; where: (competition: PanteaoCompetition) => boolean }
  | { kind: 'streak' };

export interface PanteaoGod {
  id: string;
  name: string;
  domain: string;
  /** Cor de acento. */
  color: string;
  metric: Metric;
  /** Rótulo do que conta, no plural ("gols de fora da área"). */
  unit: string;
  /** Metas de Oferenda e Bênção (somas) e do Ápice (feito de uma só competição, ou valor final para os deuses sem pico). */
  goals: { offering: number; blessing: number; apex: number | null };
  /** Como o Ápice é medido: pico de uma competição, ou o mesmo valor da soma. */
  apexBy: 'peak' | 'value' | 'none';
}

const career = (field: keyof NonNullable<PanteaoCompetition['career']>) => (competition: PanteaoCompetition) => Number(competition.career?.[field] ?? 0);

/** Calendário em ordem de abertura: a onda manda no que aparece e no que pode ser concluído. */
export const PANTEAO_GODS: readonly PanteaoGod[] = [
  { id: 'zeus', name: 'Zeus', domain: 'Raio', color: '#4F9BFF', metric: { kind: 'sum', of: career('longRangeGoals') }, unit: 'gols de fora da área', goals: { offering: 170, blessing: 520, apex: 22 }, apexBy: 'peak' },
  { id: 'poseidon', name: 'Poseidon', domain: 'Ondas', color: '#2FC4C0', metric: { kind: 'sum', of: career('headerGoals') }, unit: 'gols de cabeça', goals: { offering: 675, blessing: 1600, apex: 46 }, apexBy: 'peak' },
  { id: 'hades', name: 'Hades', domain: 'Muralha', color: '#8B6FD0', metric: { kind: 'titles', where: competition => competition.champion && competition.goalsAgainst <= 3 }, unit: 'títulos sofrendo até 3 gols', goals: { offering: 17, blessing: 28, apex: 1 }, apexBy: 'peak' },
  { id: 'atena', name: 'Atena', domain: 'Estratégia', color: '#C8D2E0', metric: { kind: 'sum', of: career('comebackWins') }, unit: 'vitórias de virada', goals: { offering: 8, blessing: 18, apex: 3 }, apexBy: 'peak' },
  { id: 'ares', name: 'Ares', domain: 'Guerra', color: '#E0483E', metric: { kind: 'sum', of: career('winsBy5') }, unit: 'vitórias por 5 gols ou mais', goals: { offering: 96, blessing: 480, apex: 15 }, apexBy: 'peak' },
  { id: 'apolo', name: 'Apolo', domain: 'Brilho', color: '#F2C24B', metric: { kind: 'sum', of: career('hatTricks') }, unit: 'hat-tricks', goals: { offering: 250, blessing: 860, apex: 30 }, apexBy: 'peak' },
  { id: 'artemis', name: 'Ártemis', domain: 'Caçada', color: '#6FCF8A', metric: { kind: 'sum', of: career('counterAttackGoals') }, unit: 'gols de contra-ataque', goals: { offering: 375, blessing: 1000, apex: 33 }, apexBy: 'peak' },
  { id: 'hermes', name: 'Hermes', domain: 'Velocidade', color: '#46D9E8', metric: { kind: 'titles', where: competition => Number(competition.career?.bestWinStreak ?? 0) >= PANTEAO_HERMES_STREAK }, unit: 'competições com 12 vitórias seguidas ou mais', goals: { offering: 29, blessing: 40, apex: 15 }, apexBy: 'peak' },
  { id: 'afrodite', name: 'Afrodite', domain: 'Jogo bonito', color: '#F08CB4', metric: { kind: 'sum', of: career('threeScorerMatches') }, unit: 'partidas com 3 jogadores diferentes marcando', goals: { offering: 80, blessing: 310, apex: 15 }, apexBy: 'peak' },
  { id: 'hefesto', name: 'Hefesto', domain: 'Forja', color: '#F08A3C', metric: { kind: 'sum', of: career('setPieceGoals') }, unit: 'gols de bola parada', goals: { offering: 190, blessing: 560, apex: 20 }, apexBy: 'peak' },
  { id: 'demeter', name: 'Deméter', domain: 'Colheita', color: '#D9A441', metric: { kind: 'streak' }, unit: 'títulos seguidos', goals: { offering: 10, blessing: 18, apex: 25 }, apexBy: 'value' },
  { id: 'dionisio', name: 'Dionísio', domain: 'Festa', color: '#A8366A', metric: { kind: 'sum', of: career('tripleAssistMatches') }, unit: 'partidas com um jogador dando 3 ou mais assistências', goals: { offering: 80, blessing: 175, apex: 10 }, apexBy: 'peak' },
  { id: PANTEAO_PROMETHEUS_ID, name: 'Prometeu', domain: 'Fogo', color: '#FF7A1A', metric: { kind: 'titles', where: competition => competition.champion && competition.difficultyId === 'immortal' }, unit: 'títulos no Imortal', goals: { offering: 20, blessing: 30, apex: PANTEAO_PROMETHEUS_APEX_GOALS }, apexBy: 'peak' },
];

export const PANTEAO_GOD_BY_ID: ReadonlyMap<string, PanteaoGod> = new Map(PANTEAO_GODS.map(god => [god.id, god]));

/** Deus do dia: ciclo de 12 dias pelo calendário de Brasília (Prometeu não entra). Tudo que ele cumprir conta em dobro. */
export function panteaoGodOfDay(timestamp: number): PanteaoGod {
  const cycle = PANTEAO_GODS.filter(god => god.id !== PANTEAO_PROMETHEUS_ID);
  return cycle[mainEventRotationDay({ startsAt: PANTEAO_STARTS_AT }, timestamp) % cycle.length];
}

export function panteaoEligible(competition: PanteaoCompetition): boolean {
  return PANTEAO_DIFFICULTIES.includes(competition.difficultyId) && !competition.partial
    && competition.completedAt >= PANTEAO_STARTS_AT && competition.completedAt < PANTEAO_ENDS_AT;
}

export interface PanteaoGodProgress {
  /** Valor da soma (ou contagem) de Oferenda e Bênção. */
  value: number;
  /** Melhor valor de uma competição só (Ápice). Para Deméter e Atena é o próprio valor. */
  peak: number;
}

const amuletWeightOf = (competition: PanteaoCompetition): number => Math.max(1, Number(competition.amuletWeight ?? 1) || 1);
/** Both bonuses add +100%, like Cofre em Dobro with the weekend bonus. */
const progressWeightOf = (god: PanteaoGod, competition: PanteaoCompetition): number =>
  amuletWeightOf(competition) + (panteaoGodOfDay(competition.completedAt).id === god.id ? 1 : 0);

const perCompetition = (god: PanteaoGod, competition: PanteaoCompetition): number => {
  const metric = god.metric;
  if (metric.kind === 'sum') return metric.of(competition);
  if (metric.kind === 'titles') return metric.where(competition) ? 1 : 0;
  return 0;
};

/** Progresso de cada deus. As competições vêm em qualquer ordem. Deus do dia e Progresso em Dobro multiplicam toda prova, inclusive o Ápice. */
export function panteaoProgress(competitions: readonly PanteaoCompetition[]): Map<string, PanteaoGodProgress> {
  const eligible = competitions.filter(panteaoEligible).sort((a, b) => a.completedAt - b.completedAt || a.id.localeCompare(b.id));
  return new Map(PANTEAO_GODS.map(god => [god.id, panteaoGodProgress(god, eligible)]));
}

/** Progresso de um deus sobre as competições elegíveis, em ordem. */
export function panteaoGodProgress(god: PanteaoGod, eligible: readonly PanteaoCompetition[]): PanteaoGodProgress {
  let value = 0;
  let peak = 0;
  if (god.metric.kind === 'streak') {
    let run = 0;
    for (const competition of eligible) {
      run = competition.champion ? run + progressWeightOf(god, competition) : 0;
      value = Math.max(value, run);
    }
    peak = value;
  } else {
    for (const competition of eligible) {
      const amount = perCompetition(god, competition);
      const weightedAmount = amount * progressWeightOf(god, competition);
      value += weightedAmount;
      if (competition.difficultyId === 'immortal') peak = Math.max(peak, weightedAmount);
    }
    // Hades: o Ápice é um título sem sofrer nenhum gol, e não a mesma contagem.
    if (god.id === 'hades') peak = eligible.reduce((best, competition) => (
      competition.difficultyId === 'immortal' && competition.champion && competition.goalsAgainst === 0
        ? Math.max(best, progressWeightOf(god, competition))
        : best
    ), 0);
    // Hermes: o Ápice é a maior sequência de vitórias numa só competição (15 é vencer todos os jogos).
    if (god.id === 'hermes') peak = eligible.reduce((best, competition) => (
      competition.difficultyId === 'immortal' && competition.goalsAgainst <= PANTEAO_HERMES_APEX_MAX_GOALS_AGAINST
        ? Math.max(best, Number(competition.career?.bestWinStreak ?? 0) * progressWeightOf(god, competition))
        : best
    ), 0);
  }
  // Prometeu: o Ápice são os gols de um título perfeito no Imortal (15 vitórias seguidas, nenhum gol sofrido), sem Dobra.
  if (god.id === PANTEAO_PROMETHEUS_ID) peak = eligible.reduce((best, competition) => (
    competition.difficultyId === 'immortal' && competition.champion && competition.goalsAgainst === 0 && Number(competition.career?.bestWinStreak ?? 0) >= 15
      ? Math.max(best, competition.goals)
      : best
  ), 0);
  return { value, peak };
}

/* ── Ascensão dos Deuses (2º ato, docs/design/features/ascensao-dos-deuses.md) ─────────────────────────────── */

/** A Ascensão abre quando a conta tem Oferenda, Bênção e Ápice de todos os deuses (todos abrem juntos). */
export const ascensaoGateOpen = (earned: readonly unknown[]): boolean => earned.length === PANTEAO_GODS.length * PANTEAO_TIERS.length;

/** Meta do nível (1 a 3) da Ascensão: o patrono pede 30% menos, como nas Oferendas e Bênçãos. */
export function ascensaoGoal(godId: string, level: number, patronId: string | null = null): number {
  const goal = ASCENSAO_GODS.find(god => god.id === godId)!.goals[level - 1];
  return godId === patronId ? patronDiscount(goal) : goal;
}

/** Preço em Ambrosia de ascender o nível (1 a 3). */
export const ascensaoPrice = (level: number): number => ASCENSAO_PRICES[level - 1];

/** Deméter mede campanhas perfeitas na Ascensão ("títulos seguidos" viraria loteria). */
const DEMETER_PERFECT_CAMPAIGNS: Metric = { kind: 'titles', where: competition => competition.champion && Number(competition.career?.bestWinStreak ?? 0) >= 15 };

/** Progresso de cada deus na Ascensão: só entram as competições concluídas depois de `openedAt`. */
export function ascensaoProgress(competitions: readonly PanteaoCompetition[], openedAt: number): Record<string, number> {
  const eligible = competitions.filter(competition => panteaoEligible(competition) && competition.completedAt > openedAt);
  return Object.fromEntries(PANTEAO_GODS.map(god => [god.id, panteaoGodProgress(god.id === 'demeter' ? { ...god, metric: DEMETER_PERFECT_CAMPAIGNS } : god, eligible).value]));
}

export interface PanteaoGrant {
  /** Chave idempotente do crédito (única por conta e evento). */
  key: string;
  godId: string | null;
  tier: PanteaoTier | 'competition' | 'title' | 'daily';
  /** Ambrosia já com o bônus do patrono. */
  ambrosia: number;
}

/** A meta de um nível para a conta: com o deus como patrono, a Oferenda e a Bênção caem cerca de 30% (no mínimo 1). O Ápice nunca muda. */
export function panteaoGoal(god: PanteaoGod, tier: PanteaoTier, patronId: string | null = null): number | null {
  const goal = god.goals[tier];
  if (goal === null || tier === 'apex' || god.id !== patronId) return goal;
  return patronDiscount(goal);
}

/** Arredonda para o mais perto, e de 5 em 5 nas metas grandes, para o desconto ficar perto de 30% e o número ficar limpo. */
const patronDiscount = (goal: number): number => {
  const discounted = goal * (1 - PANTEAO_PATRON_GOAL_DISCOUNT);
  return Math.max(1, discounted >= 100 ? Math.round(discounted / 5) * 5 : Math.round(discounted));
};

const tierReached = (god: PanteaoGod, progress: PanteaoGodProgress, tier: PanteaoTier, patronId: string | null): boolean => {
  if (tier === 'apex') return god.goals.apex !== null && god.apexBy !== 'none' && (god.apexBy === 'value' ? progress.value : progress.peak) >= god.goals.apex;
  return progress.value >= (panteaoGoal(god, tier, patronId) ?? Infinity);
};

/** Os níveis que a conta já concluiu (Prometeu só conta com as Oferendas necessárias dos outros deuses). */
export function panteaoEarnedTiers(progress: ReadonlyMap<string, PanteaoGodProgress>, patronId: string | null = null): { godId: string; tier: PanteaoTier }[] {
  const offerings = PANTEAO_GODS.filter(god => god.id !== PANTEAO_PROMETHEUS_ID && tierReached(god, progress.get(god.id)!, 'offering', patronId)).length;
  const earned: { godId: string; tier: PanteaoTier }[] = [];
  for (const god of PANTEAO_GODS) {
    if (god.id === PANTEAO_PROMETHEUS_ID && offerings < PANTEAO_PROMETHEUS_OFFERINGS) continue;
    for (const tier of PANTEAO_TIERS) if (tierReached(god, progress.get(god.id)!, tier, patronId)) earned.push({ godId: god.id, tier });
  }
  return earned;
}

/** Selos: Oferenda e Bênção concluídas (o Ápice não conta). Máximo 26 com Prometeu. */
export const panteaoSeals = (earned: readonly { tier: PanteaoTier }[]): number => earned.filter(item => item.tier !== 'apex').length;
export const panteaoApexCount = (earned: readonly { tier: PanteaoTier }[]): number => earned.filter(item => item.tier === 'apex').length;

/** Todos os créditos de Ambrosia devidos: níveis concluídos e a atividade das competições. O servidor grava só os que faltam. */
export function panteaoGrants(competitions: readonly PanteaoCompetition[], patronId: string | null = null): PanteaoGrant[] {
  const grants: PanteaoGrant[] = [];
  const days = new Set<number>();
  for (const competition of competitions.filter(panteaoEligible)) {
    grants.push({ key: `competition:${competition.id}`, godId: null, tier: competition.champion ? 'title' : 'competition',
      ambrosia: PANTEAO_COMPETITION_AMBROSIA + (competition.champion ? PANTEAO_TITLE_AMBROSIA : 0) + Math.floor(Math.max(0, competition.goals) / PANTEAO_GOALS_PER_AMBROSIA) });
    days.add(mainEventRotationDay(PANTEAO_MAIN_EVENT, competition.completedAt));
  }
  days.forEach(day => grants.push({ key: `daily:${day}`, godId: null, tier: 'daily', ambrosia: PANTEAO_DAILY_AMBROSIA }));
  for (const { godId, tier } of panteaoEarnedTiers(panteaoProgress(competitions), patronId)) {
    const base = PANTEAO_TIER_AMBROSIA[tier];
    grants.push({ key: `trial:${godId}:${tier}`, godId, tier, ambrosia: godId === patronId ? Math.round(base * (1 + PANTEAO_PATRON_BONUS)) : base });
  }
  return grants;
}

export interface PanteaoMilestone {
  /** Quantos selos (ou Ápices, nos marcos de Domínio) abrem o prêmio. */
  at: number;
  /** Texto curto para a tela. */
  label: string;
  ambrosia?: number;
  amulets?: readonly { key: string; quantity: number }[];
  /** Única de evento liberada (user_event_cards). */
  cardId?: string;
  /** Cosméticos liberados (tabelas user_name_styles, user_frames, user_covers, user_reactions, user_clash_skins, user_pitches e user_goal_skins). */
  cosmetics?: readonly { kind: 'name-style' | 'avatar-frame' | 'profile-cover' | 'reaction' | 'clash-skin' | 'pitch' | 'goal-skin'; key: string }[];
  /** Prêmio cosmético que ainda não foi lançado: aparece como "Em breve" e é entregue assim que entrar no código (os marcos valem retroativamente). */
  soon?: string;
}

const AMULET_COFRE = 'consumable:cofre';
const AMULET_TITULARIDADE = 'consumable:titularidade';

/** Prêmios por selos (Oferenda e Bênção). Quem chega ao marco recebe tudo o que já existe, e o restante entra depois, retroativo. */
export const PANTEAO_SEAL_MILESTONES: readonly PanteaoMilestone[] = [
  { at: 2, label: '400 Ambrosia', ambrosia: 400 },
  { at: 4, label: 'Amuleto Titularidade em Dobro', amulets: [{ key: AMULET_TITULARIDADE, quantity: 1 }] },
  { at: 6, label: 'Estilo de nome Mármore', cosmetics: [{ kind: 'name-style', key: 'olimpo-marmore' }] },
  { at: 8, label: 'Reação Marombado (Minotauro)', cosmetics: [{ kind: 'reaction', key: 'minotauro' }] },
  { at: 10, label: '600 Ambrosia, Amuleto Cofre em Dobro e tela de gol Trovão do Olimpo', ambrosia: 600, amulets: [{ key: AMULET_COFRE, quantity: 1 }], cosmetics: [{ kind: 'goal-skin', key: 'olimpo-trovao' }] },
  { at: 12, label: 'Moldura Coração do Olimpo, Bronze', cosmetics: [{ kind: 'avatar-frame', key: 'coracao-olimpo-bronze' }] },
  { at: 14, label: 'Gramado Ágora', cosmetics: [{ kind: 'pitch', key: 'agora' }] },
  { at: 16, label: '900 Ambrosia e reação Olhar de pedra (Medusa)', ambrosia: 900, cosmetics: [{ kind: 'reaction', key: 'medusa' }] },
  { at: 18, label: 'Moldura Prata e capa Mosaico do Olimpo', cosmetics: [{ kind: 'avatar-frame', key: 'coracao-olimpo-prata' }, { kind: 'profile-cover', key: 'olimpo-mosaico' }] },
  { at: 20, label: 'Skin do Confronto Titanomaquia', cosmetics: [{ kind: 'clash-skin', key: 'titanomaquia' }] },
  { at: 22, label: '1.300 Ambrosia e moldura Ouro', ambrosia: 1300, cosmetics: [{ kind: 'avatar-frame', key: 'coracao-olimpo-ouro' }] },
  { at: 23, label: 'Moldura Os Doze do Olimpo', cosmetics: [{ kind: 'avatar-frame', key: 'coracao-olimpo-doze' }] },
  { at: 24, label: 'Única de Maradona e moldura Imortais (animada)', cardId: 'maradona_olimpo_unico', cosmetics: [{ kind: 'avatar-frame', key: 'coracao-olimpo-imortais' }] },
];

/** Prêmios por Domínios fechados (Ápices). */
export const PANTEAO_APEX_MILESTONES: readonly PanteaoMilestone[] = [
  { at: 4, label: 'Capa Trono dos Deuses, 1.500 Ambrosia e dois amuletos', ambrosia: 1500, amulets: [{ key: AMULET_COFRE, quantity: 1 }, { key: AMULET_TITULARIDADE, quantity: 1 }], cosmetics: [{ kind: 'profile-cover', key: 'olimpo-trono' }] },
  { at: 8, label: 'Estilo de nome Panteão e 3.000 Ambrosia', ambrosia: 3000, cosmetics: [{ kind: 'name-style', key: 'olimpo-panteao' }] },
  { at: 12, label: 'Moldura Coroa Solar do Olimpo (animada), 6.000 Ambrosia e dois amuletos de cada', ambrosia: 6000, amulets: [{ key: AMULET_COFRE, quantity: 2 }, { key: AMULET_TITULARIDADE, quantity: 2 }], cosmetics: [{ kind: 'avatar-frame', key: 'coracao-olimpo-divino' }] },
];

/** Marcos já alcançados, com a chave idempotente de cada um. Os que só têm `soon` ainda não entregam nada. */
export function panteaoReachedMilestones(seals: number, apexes: number): { key: string; milestone: PanteaoMilestone }[] {
  return [
    ...PANTEAO_SEAL_MILESTONES.filter(milestone => seals >= milestone.at).map(milestone => ({ key: `milestone:seal:${milestone.at}`, milestone })),
    ...PANTEAO_APEX_MILESTONES.filter(milestone => apexes >= milestone.at).map(milestone => ({ key: `milestone:apex:${milestone.at}`, milestone })),
  ].filter(({ milestone }) => milestone.ambrosia || milestone.amulets || milestone.cardId || milestone.cosmetics);
}
