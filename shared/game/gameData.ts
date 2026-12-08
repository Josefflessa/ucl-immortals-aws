// UCL Immortals — Game Data
// Types, coaches, formations and tactics (the cards live in ./players)

import type { AttrKey } from './traits';
import type { SchoolId } from './coachMastery';
import { canonicalPrimaryPosition, samePositionForSlot, samePrimaryPosition } from './positions';

export type Rarity = 'bronze' | 'silver' | 'gold' | 'legendary' | 'immortal' | 'unique';
/** Team chemistry granted by a benched 12º Homem; philosophy can add to this base. */
export const DECIMO_HOMEM_CHEM_BONUS = 4;
type PositionGroup = 'GK' | 'DEF' | 'MID' | 'ATT';
// Visual/progression level for standard cards. Unique cards intentionally do
// not participate in the evolution track.
export type EvolutionLevel = 0 | 1 | 2 | 3 | 4;
export type PlayerSpecialization = 'finalizador' | 'maestro' | 'motor' | 'muralha';

// Level 4 is an Immortal-only specialization. The texture is intentionally
// independent from rarity: rarity continues to be shown by the card frame and
// ribbon, while this texture identifies the chosen specialization.
export const PLAYER_SPECIALIZATIONS = {
  finalizador: {
    label: 'FINALIZADOR', icon: '🎯', color: '#F97316', texture: '/cards/especializacoes/finalizador.webp',
    attributes: ['shooting', 'composure'] as const,
    attributeLabel: 'Finalização e compostura',
  },
  maestro: {
    label: 'MAESTRO', icon: '🎼', color: '#8B5CF6', texture: '/cards/especializacoes/maestro.webp',
    attributes: ['passing', 'vision'] as const,
    attributeLabel: 'Passe e visão',
  },
  motor: {
    label: 'MOTOR', icon: '⚡', color: '#22C55E', texture: '/cards/especializacoes/motor.webp',
    attributes: ['pace', 'dribbling'] as const,
    attributeLabel: 'Ritmo e drible',
  },
  muralha: {
    label: 'MURALHA', icon: '🛡️', color: '#E2E8F0', texture: '/cards/especializacoes/muralha.webp',
    attributes: ['defending', 'physical'] as const,
    attributeLabel: 'Defesa e físico',
  },
} as const satisfies Record<PlayerSpecialization, {
  label: string;
  icon: string;
  color: string;
  texture: string;
  attributes: readonly string[];
  attributeLabel: string;
}>;

export interface Player {
  /** Atributos originais e evolução aplicada apenas à cópia do bot na competição. */
  botBaseStats?: Pick<Player, 'overall' | 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'vision' | 'composure'>;
  botEvolutionPercent?: number;
  /** País efetivamente sorteado para esta opção de draft, ausente fora da oferta. */
  draftDrawNation?: string;
  /** Clube efetivamente sorteado para esta opção de draft (clube sorteado), ausente fora da oferta. */
  draftDrawClub?: string;
  id: string;
  // Stable footballer identity shared by premium variants (for duplicate/identity handling).
  basePlayerId?: string;
  shortName: string;
  fullName: string;
  photoUrl?: string;
  /** EA/FIFA player ID (same as FIFA Index/sofifa). Lets the catalogue tools match a person exactly, whatever the name spelling. */
  eaId?: number;
  position: string;
  secondaryPositions?: string[];
  nation: string;
  // Human-readable label kept for cards/UI. Use clubId for chemistry, filters
  // and any logic that compares clubs.
  club: string;
  clubId?: string;
  season: string;
  rarity: Rarity;
  overall: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  /** For GK cards, this is the game's shot-stopping score, not the outfield DEF rating. */
  defending: number;
  physical: number;
  composure: number;
  vision: number;
  /**
   * Album level locked to this card instance for the current competition.
   * Runtime competition metadata (never part of the static card catalogue)
   * that travels with the card through market listings and trades. Zero means no buff.
   */
  competitionAlbumLevel?: 0 | 1 | 2 | 3 | 4 | 5;
  /** Flat bonus locked at competition start when this card's album page is complete. */
  competitionAlbumPageBonus?: 0 | 3;
  /** Set by the server on the few cards whose themed frame is sold as a set (cardFrameSets.ts): did the owner at competition start have it? Travels with the card when it is bought. */
  competitionFrameSet?: boolean;
  traits: string[];
  // Draft-time variants (never present on the base PLAYERS pool — only on cloned
  // cards produced during the draft). See gameEngine.applyDraftVariant.
  rolledTrait?: string; // extra "wildcard" trait granted randomly in the draft
  inForm?: boolean;     // rare boosted "in-form" special card
  baseOverall?: number; // original overall before the in-form / lobo boost (shown in details)
  // Special draft variants (rolled at draft time, mutually exclusive — see gameEngine.applyDraftVariant):
  lobo?: boolean;       // 🐺 Lobo Solitário — big personal boost, but drains TEAM chemistry
  coringa?: boolean;    // 🃏 Coringa — ignores positional penalties; +1 per secondary-position starter and +2 per out-of-position starter
  nomade?: boolean;     // 🌍 Nômade — counts as ANY nation for chemistry links
  pilar?: boolean;      // 🧱 Pilar — lifts the whole team's chemistry just by being in the XI
  // ── Team-effect characteristics (buff OTHER players — see gameEngine.computeCharacteristicBoosts) ──
  martir?: boolean;     // 🩸 Mártir — transfere pontos de todos os atributos para até 2 titulares
  martirProgressive?: boolean; // Mártir usa o pool novo e não tem penalidade fixa assada na carta
  martirWins?: number; // 🩸 vitórias como titular desde que recebeu a característica; cada uma libera +2 pontos
  martirMatchIds?: string[]; // 🩸 partidas já contabilizadas (idempotência online/reconexão)
  martirTargets?: string[]; // ids dos até 2 titulares que recebem os pontos distribuídos
  martirDistribution?: Record<string, number>; // 🩸 pontos de todos os atributos alocados a cada titular
  idolo?: boolean;      // ❤️ Ídolo — +2 ao XI por outro titular do mesmo clube, incluindo a si próprio; cópias não acumulam
  decimoHomem?: boolean; // 🪑 12º Homem — no banco, +1 em todos os atributos do XI e +4 de química geral
  pipoqueiro?: boolean;  // 🍿 Pipoqueiro — +4 em tudo por titularidade na fase de liga, −2 por titularidade no mata-mata
  pipoqueiroLeagueStarts?: number; // 🍿 titularidades na fase de liga desde que recebeu a característica
  pipoqueiroKoStarts?: number;     // 🍿 titularidades no mata-mata desde que recebeu a característica
  noe?: boolean;         // 🛟 Noé — se titular, +5 em tudo ao Noé e +5 de química geral por jogador titular sem característica especial
  forasteiro?: boolean;  // 🧳 Forasteiro — titular: por outro titular de clube E nacionalidade diferentes, +4 em tudo e −2 de química geral
  colecionador?: boolean; // 🧩 Colecionador — +1 em tudo por jogador que estiver na reserva
  estribado?: boolean;    // 💰 Estribado — +1 em tudo a cada 100 créditos disponíveis
  todosPorUm?: boolean;   // 🤝 Todos por um — com os 11 titulares, +30 em todos os atributos e +100 de química geral
  capitaoNato?: boolean; // 🗣️ Capitão Nato — se for o capitão, o bônus começa em ×2 e soma ×1 por vitória dele como capitão
  capitaoNatoWins?: number; // 🗣️ vitórias como capitão, só contadas enquanto tem a característica
  capitaoNatoMatchIds?: string[]; // 🗣️ partidas já contabilizadas
  magnata?: boolean;     // 🤑 Magnata — titular aumenta os créditos-base da partida: +10%, e +5% a mais por partida como titular nesta competição
  fragil?: boolean;      // 🩹 Frágil — 50% de chance de lesão por partida como titular; acumula +6 em tudo por recuperação
  fragilProgressive?: boolean; // 🩹 Regra progressiva aplicada; migra as cartas antigas uma vez
  fragilRecoveries?: number; // 🩹 Recuperações completas que liberaram o bônus permanente
  /** @deprecated Compatibilidade com saves de desenvolvimento anteriores à progressão cumulativa. */
  fragilRecovered?: boolean;
  prodigio?: boolean;    // 📈 Prodígio — +3 em todos os atributos por titularidade acumulada
  prodigioStarts?: number; // 📈 titularidades acumuladas desde que a característica foi recebida
  magnataStarts?: number;  // 🤑 partidas como titular nesta competição (zera a cada competição)
  magnataV2?: boolean;     // 🤑 carta criada com o Magnata sem debuff; cartas antigas não têm (e seguem com −7 assado)
  resiliente?: boolean;  // 🔥 Resiliente — +8 em tudo por derrota do time na competição
  resilienteDefeats?: number; // 🔥 derrotas do time na competição
  medicalReturnBoost?: number; // 🏥 bônus permanente acumulado por retornos de lesão
  goleador?: boolean;    // ⚽ Goleador — +1 em tudo a cada 3 gols marcados
  goleadorGoals?: number; // ⚽ gols na competição atual; ao aplicar via Turbinar, já inclui os anteriores
  goleadorMatchIds?: string[]; // ⚽ partidas já contabilizadas (idempotência online/reconexão)
  garcom?: boolean;      // 🎯 Garçom — +1 em tudo por assistência dada
  garcomAssists?: number; // 🎯 assistências na competição atual; ao aplicar via Turbinar, já inclui as anteriores
  garcomMatchIds?: string[]; // 🎯 partidas já contabilizadas (idempotência online/reconexão)
  arrogante?: boolean;   // 👑 Arrogante — +2 em tudo por gol; −1 nos outros titulares a cada 2 gols
  arroganteGoals?: number; // 👑 gols na competição atual; ao aplicar via Turbinar, já inclui os anteriores
  arroganteMatchIds?: string[]; // 👑 partidas já contabilizadas (idempotência online/reconexão)
  mercenario?: boolean;  // 🏆 Conquistador — +2 em tudo por missão concluída
  mercenarioMissions?: number; // 🏆 missões concluídas na competição atual; ao aplicar via Turbinar, já inclui as anteriores
  padrinho?: boolean;    // 🤵 Padrinho — o afilhado titular ganha +3 em tudo; +1 permanente nele a cada 2 gols elegíveis
  padrinhoTarget?: string; // 🤵 id do afilhado; vazio → o titular de maior overall além dele
  padrinhoGoals?: number; // 🤵 gols elegíveis do afilhado após receber Padrinho; cada 2 viram +1 permanente
  padrinhoMatchIds?: string[]; // 🤵 partidas já contabilizadas (idempotência online/reconexão)
  lapidador?: boolean;   // 💎 Lapidador — a cada vitória como titular, todos os reservas ganham +1 permanente em tudo
  lapidadorMatchIds?: string[]; // 💎 partidas já contabilizadas (idempotência online/reconexão)
  lapidadoBoost?: number; // 💎 bônus permanente recebido de Lapidadores enquanto estava na reserva (fica com a carta)
  apostador?: boolean;   // 🎲 Apostador — +2 permanente em tudo por aposta vencida com ele no elenco
  apostadorWins?: number; // 🎲 apostas vencidas depois de receber a característica, enquanto a carta está no elenco
  humilde?: boolean;   // 🌱 Humilde — titular: cada Bronze titular dá +2 e cada Prata +1 em tudo a todos os titulares (não acumula)
  agregador?: boolean;   // 🧩 Agregador — titular: +2 em tudo ao XI por tipo de característica; não acumula cópias
  pechincheiro?: boolean; // 🏷️ Pechincheiro — no elenco: itens da loja custam 15% a menos
  midiatico?: boolean;   // 📺 Midiático — cada gol dele rende 60 créditos
  mentor?: boolean;      // 🧑‍🏫 Mentor — vitória com ele titular: +1 no contador de evolução de todo o elenco (não acumula)
  mentorMatchIds?: string[]; // 🧑‍🏫 partidas já contabilizadas (idempotência online/reconexão)
  improvisador?: boolean; // 🔀 Improvisador — titular: +8 de química geral por titular na secundária, +12 por titular fora de posição (não acumula)
  desenfreado?: boolean; // 🚀 Desenfreado — +1 em tudo ao XI a cada 4 de química geral acima de 100
  fazTudo?: boolean;     // 🔧 Faz-Tudo — aprende a posição em duas etapas como titular: secundária e depois normal
  fazTudoStarts?: Record<string, number>; // 🔧 titularidades fora de posição, por posição ainda não aprendida
  fazTudoMastery?: Record<string, number>; // 🔧 titularidades em posição secundária, rumo a dominá-la
  fazTudoMatchIds?: string[]; // 🔧 partidas já contabilizadas
  learnedPositions?: string[]; // 🔧 posições aprendidas pelo Faz-Tudo na competição (contam como secundárias)
  masteredPositions?: string[]; // 🔧 posições dominadas pelo Faz-Tudo na competição (contam como nativas)
  fominha?: boolean;     // 🍽️ Fominha — titular: +1 em tudo por gol dele; cada gol tira −2 da química geral
  fominhaGoals?: number; // 🍽️ gols acumulados desde que recebeu a característica
  fominhaMatchIds?: string[]; // 🍽️ partidas já contabilizadas
  poliglota?: boolean;   // 🗣️ Poliglota — titular: +1 em tudo por nacionalidade distinta da sua entre titulares e reservas
  paciente?: boolean;    // 🧘 Paciente — sem bônus nas primeiras 10 titularidades, depois +6 em tudo e +8 de química geral por titularidade
  pacienteStarts?: number; // 🧘 titularidades acumuladas desde que recebeu a característica
  encostado?: boolean;   // 🦺 Encostado — +3 em tudo por partida passada no banco, o bônus fica depois
  encostadoBenchGames?: number; // 🦺 partidas no banco desde que recebeu a característica
  encostadoMatchIds?: string[]; // 🦺 partidas já contabilizadas
  sintonia?: boolean;
  linhagem?: boolean;
  minimalista?: boolean; // 🪑 Minimalista — titular: +1 em tudo por vaga vazia no banco
  trainCount?: number;  // 💪 how many times this player was trained in the shop (escalates the next cost)
  // 💪 Shop "Treino" — a permanent, stacking per-attribute boost (no cap; flows through the
  // engine and the effective-overall like any other buff, and is shown in the player modal).
  trainBoosts?: {
    pace?: number; shooting?: number; passing?: number; dribbling?: number;
    defending?: number; physical?: number; vision?: number; composure?: number;
  };
  // ⭐ Evolução cumulativa: 4/8/12 titularidades desbloqueiam os níveis 1/2/3.
  // Cartas Imortais chegam ao nível 4 com um desbloqueio único de créditos
  // depois do nível 3 e escolhem uma especialização; os níveis 1–3 continuam
  // liberando pacotes de 6 pontos.
  appearances?: number;
  // Explicit evolution level for previews. Level-4 unlocks are persisted
  // through specializationUnlocked below.
  evolutionLevel?: EvolutionLevel;
  // ⭐ Desbloqueio pago do nível 4 (exclusivo de cartas Imortais; uma vez só).
  specializationUnlocked?: boolean;
  // ⭐ Especialização do nível 4 (exclusiva de cartas Imortais; pode ser trocada sem custo).
  specialization?: PlayerSpecialization;
  // Identificadores das partidas/pernas que já concederam uma titularidade.
  // Mantido na carta para que uma repetição do mesmo evento nunca conte duas vezes,
  // inclusive depois de reconexão ou reenvio da ação no online.
  appearanceMatchIds?: string[];
  evolvePoints?: {
    pace?: number; shooting?: number; passing?: number; dribbling?: number;
    defending?: number; physical?: number; vision?: number; composure?: number;
  };
  // Atributo que recebe automaticamente os próximos pacotes de 6 pontos ao
  // desbloquear os níveis 1–3. Pontos já liberados continuam manuais.
  autoEvolveAttribute?: AttrKey;
}

/** Combined flat Album bonus used by competition calculations. */
export function getCompetitionAlbumBonus(player: Pick<Player, 'competitionAlbumLevel' | 'competitionAlbumPageBonus'>): number {
  return (player.competitionAlbumLevel ?? 0) + (player.competitionAlbumPageBonus ?? 0);
}

export type CoachAttribute = AttrKey | 'all';
export type CoachPositionTarget = 'ALL' | PositionGroup | 'BACKLINE';
export type CoachCondition =
  | { type: 'formationIs'; value: string }
  | { type: 'losing' | 'leading' | 'knockout' | 'final' | 'drawing' | 'scored' | 'assisted' }
  | { type: 'rarityIn'; rarities: Rarity[] };

/** One source of truth for coach effects, descriptions, and Prime upgrades.
 * All listed conditions must match. Prime bonuses replace the normal value for
 * a rule. Base and signature effects stack as usual.
 */
export interface CoachEffectRule {
  name: string;
  target: CoachPositionTarget;
  conditions?: CoachCondition[];
  bonuses: Partial<Record<CoachAttribute, number>>;
  primeBonuses?: Partial<Record<CoachAttribute, number>>;
  description: string;
  primeDescription?: string;
}

export interface Coach {
  id: string;
  name: string;
  philosophy: string;
  description: string;
  specialAbilityName: string;
  baseEffects: CoachEffectRule[];
  specialEffects: CoachEffectRule[];
  preferredFormation: string;
  photoUrl?: string;
  /** Unlocked only by completing the coach's dedicated account event. */
  eventOnly?: boolean;
  /** Escola da Filosofia de Jogo (coachMastery.ts): a árvore que este técnico ensina. */
  school: SchoolId;
}

export interface FormationPosition {
  role: string;
  x: number; // 0-100 (left to right)
  y: number; // 0-100 (top = attack, bottom = defense)
}

export interface Formation {
  id: string;
  name: string;
  positions: FormationPosition[];
  strengths: string[];
  weaknesses: string[];
  counters: string[];
  counteredBy: string[];
}


interface DifficultyLevel {
  id: string;
  name: string;
  description: string;
  botStrength: number;
}

// ============================================================
// HELPERS
// ============================================================
export function getRarityColor(rarity: Rarity): string {
  switch (rarity) {
    case 'unique': return '#F0E6C0';
    case 'immortal': return '#FFD700';
    case 'legendary': return '#FF8C00';
    case 'gold': return '#C9A84C';
    case 'silver': return '#A8A8B8';
    case 'bronze': return '#CD7F32';
  }
}

export function getPositionGroup(position: string): PositionGroup {
  // ME/MD remain midfield roles in formations even though legacy player cards
  // are normalized to PE/PD. Keep the slot's tactical line separate from the
  // player's canonical primary position.
  if (position === 'LM' || position === 'RM') return 'MID';
  position = canonicalPrimaryPosition(position);
  if (position === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(position)) return 'DEF';
  if (['CDM', 'CM', 'CAM'].includes(position)) return 'MID';
  return 'ATT';
}

export const POSITION_GROUPS: Record<PositionGroup, string[]> = {
  GK: ['GK'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  // LM/RM remain formation roles, not card positions or Album filter options.
  MID: ['CDM', 'CM', 'CAM'],
  ATT: ['ST', 'LW', 'RW'],
};

export const POS_NAME_PT: Record<string, string> = {
  GK: 'Goleiro', CB: 'Zagueiro', LB: 'Lateral esquerdo', RB: 'Lateral direito', CDM: 'Volante', CM: 'Meio-campista',
  CAM: 'Meia ofensivo', LM: 'Meia esquerdo', RM: 'Meia direito', LW: 'Ponta esquerdo', RW: 'Ponta direito', ST: 'Centroavante',
};

export const POS_PT: Record<string, string> = {
  GK: 'GL', CB: 'ZAG', LB: 'LE', RB: 'LD',
  // LWB/RWB seguem como identificadores internos de compatibilidade; na interface
  // usam a posição lateral equivalente, pois não há vagas de ala nas formações.
  LWB: 'LE', RWB: 'LD', CDM: 'VOL', CM: 'MC',
  CAM: 'MEI', LM: 'ME', RM: 'MD',
  LW: 'PE', RW: 'PD', ST: 'CA',
};

// Secundárias PADRÃO por posição nativa (vizinhança realista). `secondaryPositions` explícito vence.
const SECONDARY_ADJACENCY: Record<string, string[]> = {
  GK: [], CB: ['CDM'], LB: ['LWB', 'LM'], RB: ['RWB', 'RM'],
  LWB: ['LB', 'LM'], RWB: ['RB', 'RM'], CDM: ['CM', 'CB'], CM: ['CDM', 'CAM'],
  CAM: ['CM'], LM: ['LWB'], RM: ['RWB'],
  // Atacantes: o ponta troca de lado e o centroavante abre pelos lados (as cartas com lista própria seguem a delas).
  LW: ['RW', 'ST'], RW: ['LW', 'ST'], ST: ['LW', 'RW'],
};
export function effectiveSecondaries(p: { position: string; secondaryPositions?: string[]; learnedPositions?: string[]; masteredPositions?: string[] }): string[] {
  const primary = canonicalPrimaryPosition(p.position);
  // Read old LM/RM adjacency while saved player snapshots are being migrated.
  // Lista vazia gravada na carta (mais de cem de linha) conta como "sem lista": vale a vizinhança padrão. Goleiro segue sem, pois a vizinhança dele é vazia.
  const own = p.secondaryPositions?.length ? p.secondaryPositions : undefined;
  const configured = own ?? SECONDARY_ADJACENCY[p.position] ?? SECONDARY_ADJACENCY[primary] ?? [];
  // 🔧 Faz-Tudo: posições aprendidas na competição contam como secundárias.
  return Array.from(new Set([...configured, ...(p.learnedPositions ?? [])]))
    .filter(position => !samePrimaryPosition(position, primary)
      && !p.masteredPositions?.some(mastered => samePositionForSlot(mastered, position)));
}

/** Secundárias como a interface mostra: cada uma na vaga que realmente cobre (ME/MD viram PE/PD, como as cartas) e sem repetir o rótulo da principal (um RB com RWB não ganha um segundo "LD"). */
export function displaySecondaries(p: Parameters<typeof effectiveSecondaries>[0]): string[] {
  const primaryLabel = POS_PT[canonicalPrimaryPosition(p.position)];
  const seen = new Set([primaryLabel]);
  return effectiveSecondaries(p).map(canonicalPrimaryPosition).filter(position => {
    const label = POS_PT[position] ?? position;
    if (seen.has(label)) return false;
    seen.add(label);
    return true;
  });
}

// ============================================================
// TACTICS (PLAY STYLE)
// ============================================================
// The `id` MUST match the playStyle strings the engine reads in
// gameEngine.getEffectiveAttribute / matchNarrative.selectApproach.
// Changing an id here without updating the engine silently disables the bonus.
interface Tactic {
  id: string;
  name: string;
  icon: string;
  short: string; // one-line attribute effect, kept in sync with the engine
  desc: string;
}

export const TACTICS: Tactic[] = [
  { id: 'balanced',       name: 'Equilibrado',     icon: '⚖️', short: '+2 nos atributos principais', desc: 'Postura neutra e segura, sem uma fraqueza tática dominante.' },
  { id: 'possession',     name: 'Posse de Bola',   icon: '🎯', short: '+Passe/Visão/Drible · domina o meio', desc: 'Domina a bola e cria com paciência. Aumenta o volume de sequências e usa o meio-campo para construir melhor as jogadas.' },
  { id: 'counter',        name: 'Contra-ataque',   icon: '⚡', short: '+Ritmo/Finalização · sai rápido', desc: 'Sai rápido na velocidade. Cria menos sequências, mas cada saída rápida é mais perigosa.' },
  { id: 'high_press',     name: 'Pressão Alta',    icon: '🔥', short: '+Físico/Defesa/Ritmo · intenso', desc: 'Sufoca a saída de bola lá na frente. Recupera a bola com frequência e cria jogadas perigosas, mas deixa espaço nas costas.' },
  { id: 'defensive',      name: 'Defensivo',       icon: '🛡️', short: '+Defesa/Físico · bloco baixo', desc: 'Fecha os espaços e segura o resultado. No bloco baixo, sofre menos, mas cria pouco.' },
  { id: 'all_out_attack', name: 'Tudo pro Ataque', icon: '⚔️', short: '+Finalização/Ritmo/Drible · arriscado', desc: 'Joga com tudo no ataque. Torna as chances muito mais perigosas, mas fica aberto atrás e sofre bem mais. Para quando você precisa do gol.' },
];

export function getTacticById(id: string | undefined): Tactic {
  return TACTICS.find(t => t.id === id) ?? TACTICS[0];
}

// ============================================================
// DIFFICULTY LEVELS
// ============================================================
export const DIFFICULTY_LEVELS: DifficultyLevel[] = [
  {
    id: 'bronze',
    name: 'Bronze',
    description: 'Ideal para aprender as mecânicas. Times da IA usam jogadores medianos.',
    botStrength: 0.45,
  },
  {
    id: 'silver',
    name: 'Prata',
    description: 'Desafio moderado. Times equilibrados com alguns destaques.',
    botStrength: 0.62,
  },
  {
    id: 'gold',
    name: 'Ouro',
    description: 'Experiência autêntica da Champions League. Times competitivos.',
    botStrength: 0.75,
  },
  {
    id: 'legendary',
    name: 'Lendário',
    description: 'Bots com elencos muito fortes. Para quem já domina o jogo.',
    botStrength: 0.88,
  },
  {
    id: 'immortal',
    name: 'Imortal',
    description: 'Modo extremo. Bots com elencos de elite e química alta.',
    botStrength: 0.97,
  },
];

// ============================================================
// COACHES
// ============================================================
// Every coach grants a base bonus to two focused attributes of the full team in every
// match (+7, +10 with Prime). The all-attribute special effect only applies when its
// trigger is met, and its strength varies with its frequency and scope. The values live
// in each rule below, and the Consulta (shared/game/reference) reads them from here.
export const COACHES: Coach[] = [
  {
    id: 'guardiola',
    school: 'posse',
    name: 'Pep Guardiola',
    philosophy: 'Posse e Controle',
    description: 'Posse controlada e circulação curta, com foco em passe e visão.',
    specialAbilityName: 'Domínio de Jogo',
    baseEffects: [
      { name: 'Posse de bola', target: 'ALL', bonuses: { passing: 7, vision: 7 }, primeBonuses: { passing: 10, vision: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Passe e Visão.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Passe e Visão.' },
    ],
    specialEffects: [{
      name: 'Domínio de Jogo', target: 'ALL', conditions: [{ type: 'drawing' }],
      bonuses: { all: 5 }, primeBonuses: { all: 8 },
      description: 'Com o placar empatado, todo o elenco recebe +5 em todos os atributos.',
      primeDescription: 'Com o placar empatado, todo o elenco recebe +8 em todos os atributos.',
    }],
    preferredFormation: '4-3-3',
    photoUrl: '/coaches/guardiola.jpg',
  },
  {
    id: 'klopp',
    school: 'pressao',
    name: 'Jürgen Klopp',
    philosophy: 'Gegenpressing e Intensidade',
    description: 'Pressão intensa, ritmo alto e recuperação rápida da bola.',
    specialAbilityName: 'Intensidade Implacável',
    baseEffects: [{ name: 'Intensidade', target: 'ALL', bonuses: { pace: 7, physical: 7 }, primeBonuses: { pace: 10, physical: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Ritmo e Físico.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Ritmo e Físico.' }],
    specialEffects: [{
      name: 'Intensidade Implacável', target: 'ALL', conditions: [{ type: 'scored' }],
      bonuses: { all: 4 }, primeBonuses: { all: 7 },
      description: 'Depois de marcar um gol, todo o elenco recebe +4 em todos os atributos.',
      primeDescription: 'Depois de marcar um gol, todo o elenco recebe +7 em todos os atributos.',
    }],
    preferredFormation: '4-3-3',
    photoUrl: '/coaches/klopp.jpg',
  },
  {
    id: 'mourinho',
    school: 'ferrolho',
    name: 'José Mourinho',
    philosophy: 'Organização Defensiva',
    description: 'Bloco defensivo organizado que cresce no mata-mata.',
    specialAbilityName: 'Fortaleza',
    baseEffects: [{ name: 'Organização defensiva', target: 'ALL', bonuses: { defending: 7, vision: 7 }, primeBonuses: { defending: 10, vision: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Defesa e Visão.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Defesa e Visão.' }],
    specialEffects: [{
      name: 'Fortaleza', target: 'BACKLINE', conditions: [{ type: 'knockout' }],
      bonuses: { all: 6 }, primeBonuses: { all: 10 },
      description: 'No mata-mata, defensores e goleiro recebem +6 em todos os atributos.',
      primeDescription: 'No mata-mata, defensores e goleiro recebem +10 em todos os atributos.',
    }],
    preferredFormation: '4-2-3-1',
    photoUrl: '/coaches/mourinho.jpg',
  },
  {
    id: 'ancelotti',
    school: 'gestao',
    name: 'Carlo Ancelotti',
    philosophy: 'Equilíbrio e Gestão',
    description: 'Equilibra o time e cresce no mata-mata, ainda mais na final.',
    specialAbilityName: 'Maestro da Final',
    baseEffects: [{ name: 'Equilíbrio', target: 'ALL', bonuses: { passing: 7, defending: 7 }, primeBonuses: { passing: 10, defending: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Passe e Defesa.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Passe e Defesa.' }],
    specialEffects: [{
      name: 'Maestro da Final', target: 'ALL', conditions: [{ type: 'knockout' }],
      bonuses: { all: 3 }, primeBonuses: { all: 5 },
      description: 'No mata-mata, o elenco recebe +3 em todos os atributos. Na final, +8 no total.',
      primeDescription: 'No mata-mata, o elenco recebe +5 em todos os atributos. Na final, +12 no total.',
    }, {
      name: 'Maestro da Final', target: 'ALL', conditions: [{ type: 'final' }],
      bonuses: { all: 5 }, primeBonuses: { all: 7 },
      description: '',
      primeDescription: '',
    }],
    preferredFormation: '4-4-2',
    photoUrl: '/coaches/ancelotti.jpg',
  },
  {
    id: 'zidane',
    school: 'galactica',
    name: 'Zinedine Zidane',
    philosophy: 'Gestão de Estrelas',
    description: 'Valoriza o talento técnico e potencializa os jogadores mais raros.',
    specialAbilityName: 'Aura Galáctica',
    baseEffects: [{ name: 'Qualidade técnica', target: 'ALL', bonuses: { dribbling: 7, shooting: 7 }, primeBonuses: { dribbling: 10, shooting: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Drible e Finalização.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Drible e Finalização.' }],
    specialEffects: [{
      name: 'Aura Galáctica', target: 'ALL', conditions: [
        { type: 'rarityIn', rarities: ['gold', 'legendary', 'immortal'] },
      ],
      bonuses: { all: 4 }, primeBonuses: { all: 7 },
      description: 'Em todas as partidas, cartas Ouro, Lendárias e Imortais recebem +4 em todos os atributos.',
      primeDescription: 'Em todas as partidas, cartas Ouro, Lendárias e Imortais recebem +7 em todos os atributos.',
    }],
    preferredFormation: '4-3-3',
    photoUrl: '/coaches/zidane.jpg',
  },
  {
    id: 'ferguson',
    school: 'dinastia',
    name: 'Sir Alex Ferguson',
    philosophy: 'Mentalidade Vencedora',
    description: 'Mentalidade de reação: a equipe cresce quando está atrás no placar.',
    specialAbilityName: 'Fergie Time',
    baseEffects: [{ name: 'Mentalidade vencedora', target: 'ALL', bonuses: { shooting: 7, physical: 7 }, primeBonuses: { shooting: 10, physical: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Finalização e Físico.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Finalização e Físico.' }],
    specialEffects: [{
      name: 'Fergie Time', target: 'ALL', conditions: [{ type: 'losing' }],
      bonuses: { all: 5 }, primeBonuses: { all: 9 },
      description: 'Quando o time está perdendo, todo o elenco recebe +5 em todos os atributos.',
      primeDescription: 'Quando o time está perdendo, todo o elenco recebe +9 em todos os atributos.',
    }],
    preferredFormation: '4-4-2',
    photoUrl: '/coaches/ferguson.jpg',
  },
  {
    id: 'luis_enrique',
    school: 'verticalidade',
    name: 'Luis Enrique',
    philosophy: 'Posse, Pressão e Verticalidade',
    description: 'Construção pelo meio e aceleração dos atacantes para atacar o espaço.',
    specialAbilityName: 'Transição Vertical',
    baseEffects: [{ name: 'Ataque ao espaço', target: 'ALL', bonuses: { pace: 7, shooting: 7 }, primeBonuses: { pace: 10, shooting: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Ritmo e Finalização.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Ritmo e Finalização.' }],
    specialEffects: [{
      name: 'Transição Vertical', target: 'MID', conditions: [{ type: 'leading' }], bonuses: { all: 8 }, primeBonuses: { all: 11 },
      description: 'Vencendo, meias e atacantes recebem +8 em todos os atributos.',
      primeDescription: 'Vencendo, meias e atacantes recebem +11 em todos os atributos.',
    }, {
      name: 'Transição Vertical', target: 'ATT', conditions: [{ type: 'leading' }], bonuses: { all: 8 }, primeBonuses: { all: 11 },
      description: '',
      primeDescription: '',
    }],
    preferredFormation: '4-3-3',
    photoUrl: '/coaches/luis-enrique.jpg',
  },
  {
    id: 'tele_santana',
    school: 'futebol_arte',
    name: 'Telê Santana',
    philosophy: 'Jogo de Toque',
    description: 'Circulação técnica e combinações curtas para fazer o meio-campo jogar junto.',
    specialAbilityName: 'Jogo de Toque',
    baseEffects: [{ name: 'Toque e conclusão', target: 'ALL', bonuses: { passing: 7, shooting: 7 }, primeBonuses: { passing: 10, shooting: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Passe e Finalização.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Passe e Finalização.' }],
    specialEffects: [{
      name: 'Jogo de Toque', target: 'MID', conditions: [{ type: 'assisted' }],
      bonuses: { all: 8 }, primeBonuses: { all: 11 },
      description: 'Depois de uma assistência do time, meias e atacantes recebem +8 em todos os atributos.',
      primeDescription: 'Depois de uma assistência do time, meias e atacantes recebem +11 em todos os atributos.',
    }, {
      name: 'Jogo de Toque', target: 'ATT', conditions: [{ type: 'assisted' }],
      bonuses: { all: 8 }, primeBonuses: { all: 11 },
      description: '',
      primeDescription: '',
    }],
    preferredFormation: '4-4-2',
    photoUrl: '/coaches/tele-santana-retrato.webp',
    eventOnly: true,
  },
  {
    id: 'arsene_wenger',
    school: 'formacao',
    name: 'Arsène Wenger',
    philosophy: 'Técnica e Formação',
    description: 'Valoriza o controle técnico e dá espaço para cartas de raridade mais baixa renderem em alto nível.',
    specialAbilityName: 'Lapidação de Talentos',
    baseEffects: [{ name: 'Jogo técnico', target: 'ALL', bonuses: { pace: 7, vision: 7 }, primeBonuses: { pace: 10, vision: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Ritmo e Visão.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Ritmo e Visão.' }],
    specialEffects: [{
      name: 'Lapidação de Talentos', target: 'ALL', conditions: [{ type: 'rarityIn', rarities: ['bronze', 'silver'] }],
      bonuses: { all: 5 }, primeBonuses: { all: 8 },
      description: 'Em todas as partidas, cartas Bronze e Prata recebem +5 em todos os atributos.',
      primeDescription: 'Em todas as partidas, cartas Bronze e Prata recebem +8 em todos os atributos.',
    }],
    preferredFormation: '4-3-3',
    photoUrl: '/coaches/arsene-wenger-retrato.webp',
    eventOnly: true,
  },
  {
    id: 'diego_simeone',
    school: 'cholismo',
    name: 'Diego Simeone',
    philosophy: 'Combate e Resistência',
    description: 'Uma equipe compacta, física e difícil de superar quando a partida aperta.',
    specialAbilityName: 'Cholismo',
    baseEffects: [{ name: 'Bloco de combate', target: 'ALL', bonuses: { defending: 7, physical: 7 }, primeBonuses: { defending: 10, physical: 10 }, description: 'Em todas as partidas, todo o elenco recebe +7 em Defesa e Físico.', primeDescription: 'Em todas as partidas, todo o elenco recebe +10 em Defesa e Físico.' }],
    specialEffects: [{
      name: 'Cholismo', target: 'BACKLINE', conditions: [{ type: 'leading' }],
      bonuses: { all: 7 }, primeBonuses: { all: 10 },
      description: 'Vencendo, defensores e goleiro recebem +7 em todos os atributos.',
      primeDescription: 'Vencendo, defensores e goleiro recebem +10 em todos os atributos.',
    }],
    preferredFormation: '4-4-2',
    photoUrl: '/coaches/diego-simeone-retrato.webp',
    eventOnly: true,
  },
];

// ============================================================
// FORMATIONS
// ============================================================
// `counteredBy` é DERIVADO de `counters` (logo abaixo) pra nunca dessincronizar: se A "vence" B,
// então B automaticamente tem A na sua desvantagem. A fonte da verdade é só `counters`.
const FORMATIONS_BASE: Omit<Formation, 'counteredBy'>[] = [
  {
    id: '4-3-3',
    name: '4-3-3',
    positions: [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 15, y: 75 },
      { role: 'CB', x: 38, y: 78 },
      { role: 'CB', x: 62, y: 78 },
      { role: 'RB', x: 85, y: 75 },
      { role: 'CM', x: 25, y: 55 },
      { role: 'CDM', x: 50, y: 60 },
      { role: 'CM', x: 75, y: 55 },
      { role: 'LW', x: 15, y: 25 },
      { role: 'ST', x: 50, y: 15 },
      { role: 'RW', x: 85, y: 25 },
    ],
    strengths: ['Cria volume pelos lados', 'Três atacantes ameaçam a última linha', 'Equilíbrio entre defesa e ataque'],
    weaknesses: ['Pode deixar espaço nas transições', 'Laterais precisam recompor'],
    counters: ['4-4-2', '3-5-2'],
  },
  {
    id: '4-2-3-1',
    name: '4-2-3-1',
    positions: [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 15, y: 75 },
      { role: 'CB', x: 38, y: 78 },
      { role: 'CB', x: 62, y: 78 },
      { role: 'RB', x: 85, y: 75 },
      { role: 'CDM', x: 35, y: 60 },
      { role: 'CDM', x: 65, y: 60 },
      { role: 'LM', x: 18, y: 38 },
      { role: 'CAM', x: 50, y: 35 },
      { role: 'RM', x: 82, y: 38 },
      { role: 'ST', x: 50, y: 15 },
    ],
    strengths: ['Controle com duplo volante', 'Proteção central consistente', 'Meia entrelinhas para conectar o ataque'],
    weaknesses: ['Menos presença direta na área', 'Depende da criação do CAM'],
    counters: ['4-3-3', '4-4-2'],
  },
  {
    id: '4-4-2',
    name: '4-4-2',
    positions: [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 15, y: 75 },
      { role: 'CB', x: 38, y: 78 },
      { role: 'CB', x: 62, y: 78 },
      { role: 'RB', x: 85, y: 75 },
      { role: 'LM', x: 15, y: 52 },
      { role: 'CM', x: 38, y: 55 },
      { role: 'CM', x: 62, y: 55 },
      { role: 'RM', x: 85, y: 52 },
      { role: 'ST', x: 35, y: 18 },
      { role: 'ST', x: 65, y: 18 },
    ],
    strengths: ['Estrutura simples e equilibrada', 'Duas referências na área', 'Fácil de entender'],
    weaknesses: ['Pode perder superioridade central', 'Pouca criação entrelinhas'],
    counters: ['3-5-2', '5-3-2'],
  },
  {
    id: '3-5-2',
    name: '3-5-2',
    positions: [
      { role: 'GK', x: 50, y: 92 },
      { role: 'CB', x: 25, y: 78 },
      { role: 'CB', x: 50, y: 80 },
      { role: 'CB', x: 75, y: 78 },
      { role: 'LM', x: 10, y: 52 },
      { role: 'CM', x: 30, y: 50 },
      { role: 'CDM', x: 50, y: 58 },
      { role: 'CM', x: 70, y: 50 },
      { role: 'RM', x: 90, y: 52 },
      { role: 'ST', x: 35, y: 18 },
      { role: 'ST', x: 65, y: 18 },
    ],
    strengths: ['Maior volume de criação pelo meio', 'Duas referências ofensivas', 'Largura pelos alas'],
    weaknesses: ['Corredores dependem da recomposição dos alas', 'Exige zagueiros bons no 1x1'],
    counters: ['4-2-3-1', '3-4-3'],
  },
  {
    id: '3-4-3',
    name: '3-4-3',
    positions: [
      { role: 'GK', x: 50, y: 92 },
      { role: 'CB', x: 25, y: 78 },
      { role: 'CB', x: 50, y: 80 },
      { role: 'CB', x: 75, y: 78 },
      { role: 'LM', x: 12, y: 52 },
      { role: 'CM', x: 38, y: 55 },
      { role: 'CM', x: 62, y: 55 },
      { role: 'RM', x: 88, y: 52 },
      { role: 'LW', x: 15, y: 22 },
      { role: 'ST', x: 50, y: 12 },
      { role: 'RW', x: 85, y: 22 },
    ],
    strengths: ['Chances mais perigosas', 'Pressão ofensiva com 3 atacantes', 'Largura total'],
    weaknesses: ['Concede chances perigosas', 'Exige recomposição dos alas'],
    counters: ['4-2-3-1', '5-3-2'],
  },
  {
    id: '5-3-2',
    name: '5-3-2',
    positions: [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 10, y: 72 },
      { role: 'CB', x: 30, y: 78 },
      { role: 'CB', x: 50, y: 80 },
      { role: 'CB', x: 70, y: 78 },
      { role: 'RB', x: 90, y: 72 },
      { role: 'CM', x: 25, y: 52 },
      { role: 'CDM', x: 50, y: 58 },
      { role: 'CM', x: 75, y: 52 },
      { role: 'ST', x: 35, y: 18 },
      { role: 'ST', x: 65, y: 18 },
    ],
    strengths: ['Reduz o perigo adversário', 'Proteção forte da área', 'Difícil de superar'],
    weaknesses: ['Menor volume de criação', 'Pouca presença entrelinhas'],
    counters: ['4-3-3', '3-4-3'],
  },
];

// FORMATIONS público: cada formação com `counteredBy` DERIVADO — quem tem esta formação em
// `counters` automaticamente entra na desvantagem dela. Impossível dessincronizar.
export const FORMATIONS: Formation[] = FORMATIONS_BASE.map(f => ({
  ...f,
  counteredBy: FORMATIONS_BASE.filter(o => o.counters.includes(f.id)).map(o => o.id),
}));

// ============================================================
// ============================================================

// ============================================================
// PLAYERS DATABASE — see players/index.ts (and `pnpm catalog` to search it)
// ============================================================
export { PLAYERS, UNIQUE_CARDS, EVENT_UNIQUE_CARDS, STORE_UNIQUE_CARDS, BANNER_3_CARDS, GALA_BANNER_CARDS, ALL_UNIQUE_CARDS, PLAYER_SOURCES } from './players';
