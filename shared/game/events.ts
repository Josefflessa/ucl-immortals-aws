// UCL Immortals — time-limited account events.
// An event has a window and a few objectives counted from the competitions an
// account completes inside that window. Completing every objective unlocks its
// configured account reward. Progress is derived from competition_history on the
// server (see server/events.ts), so the browser can never grant a reward.

import type { CareerCompetition } from './achievements';
import { ASCENSAO_GODS, ascensaoKey } from './ascensaoCatalog';
import { isClubRewardKey } from './clubRewards';
import type { CompetitionFinishStage } from './competitionRanking';
import type { InventoryGrant } from './inventory';

export interface AvatarFrame {
  key: string;
  name: string;
  /** Transparent ring drawn over the avatar (public/frames). */
  image: string;
  /** Accent used around the frame in the UI. */
  color: string;
  /** Account coins required to buy this frame in the profile shop. Absent for event rewards. */
  shopPrice?: number;
  /** Earned through a reward rather than the shop; the text says where it comes from. */
  rewardOnly?: string;
  /** Moves in the game (AnimatedFrameLayer, recipe in frameFxThemes.ts), not only in the `#moldura-animada` preview. */
  animated?: boolean;
}

export const AVATAR_FRAMES: readonly AvatarFrame[] = [
  { key: 'noite-dos-imortais', name: 'Noite dos Imortais', image: '/frames/noite-dos-imortais.webp', color: '#A855F7' },
  { key: 'brasa-eterna', name: 'Brasa Eterna', image: '/frames/brasa-eterna.webp', color: '#FF642E', shopPrice: 300 },
  { key: 'gala-avatar-frame', name: 'Moldura da Bola de Ouro', image: '/frames/gala-avatar-frame.webp', color: '#D6B45B', rewardOnly: 'Loja do evento Bola de Ouro' },
  { key: 'constelacao', name: 'Constelação', image: '/frames/constelacao.webp', color: '#65A7FF', shopPrice: 300 },
  { key: 'nucleo-cibernetico', name: 'Núcleo Cibernético', image: '/frames/nucleo-cibernetico.webp', color: '#A855F7', shopPrice: 300 },
  { key: 'mare-celeste', name: 'Maré Celeste', image: '/frames/mare-celeste.webp', color: '#32C7E9', shopPrice: 300 },
  { key: 'louros-da-gloria', name: 'Louros da Glória', image: '/frames/louros-da-gloria.webp', color: '#52B789', shopPrice: 300 },
  { key: 'safira-deco', name: 'Safira Art Déco', image: '/frames/safira-deco.webp', color: '#5C8DDF', shopPrice: 300 },
  { key: 'horizonte-ambar', name: 'Horizonte Âmbar', image: '/frames/horizonte-ambar.webp', color: '#E78938', shopPrice: 300 },
  { key: 'perola-das-mares', name: 'Pérola das Marés', image: '/frames/perola-das-mares.webp', color: '#43C6DE', shopPrice: 300 },
  { key: 'cristal-de-inverno', name: 'Cristal de Inverno', image: '/frames/cristal-de-inverno.webp', color: '#9BCFF0', shopPrice: 300 },
  // Panteão do Olimpo (shared/game/panteao.ts): uma moldura por marco de selos, com o fundo de avatar de cada uma. A última é animada.
  { key: 'coracao-olimpo-bronze', name: 'Coração do Olimpo, Bronze', image: '/frames/coracao-olimpo-bronze.webp', color: '#C98A5A', rewardOnly: 'Panteão do Olimpo, 12 selos' },
  { key: 'coracao-olimpo-prata', name: 'Coração do Olimpo, Prata', image: '/frames/coracao-olimpo-prata.webp', color: '#B8C4D6', rewardOnly: 'Panteão do Olimpo, 18 selos' },
  { key: 'coracao-olimpo-ouro', name: 'Coração do Olimpo, Ouro', image: '/frames/coracao-olimpo-ouro.webp', color: '#E0B55F', rewardOnly: 'Panteão do Olimpo, 22 selos' },
  { key: 'coracao-olimpo-doze', name: 'Os Doze do Olimpo', image: '/frames/coracao-olimpo-doze.webp', color: '#E7B94B', rewardOnly: 'Panteão do Olimpo, 23 selos' },
  { key: 'coracao-olimpo-divino', name: 'Coroa Solar do Olimpo', image: '/frames/coracao-olimpo-divino.webp', color: '#F2C24B', rewardOnly: 'Panteão do Olimpo, 12 Domínios', animated: true },
  { key: 'coracao-olimpo-imortais', name: 'Coração do Olimpo, Imortais', image: '/frames/coracao-olimpo-imortais.webp', color: '#8FD0FF', rewardOnly: 'Panteão do Olimpo, 24 selos', animated: true },
  { key: 'jardim-de-jade', name: 'Jardim de Jade', image: '/frames/jardim-de-jade.webp', color: '#48C997', rewardOnly: 'Missão Jardim de Jade' },
  { key: 'prisma-fraturado', name: 'Prisma Fraturado', image: '/frames/prisma-fraturado.webp', color: '#B89AFF', rewardOnly: 'Missão Prisma Fraturado' },
  { key: 'reliquia-do-deserto', name: 'Relíquia do Deserto', image: '/frames/reliquia-do-deserto.webp', color: '#D6A46A', rewardOnly: 'Missão Relíquia do Deserto' },
  { key: 'noites-de-neon', name: 'Noites de Neon', image: '/frames/noites-de-neon.webp', color: '#FF4DA6', rewardOnly: 'Evento Noites de Neon' },
  // Temporada 0: prêmio do Top 3 do ranking (shared/game/seasons.ts).
  { key: 'genese', name: 'Temporada 0', image: '/frames/genese.webp', color: '#D9B46A', rewardOnly: 'Prêmio do Top 3 da Temporada 0' },
  // Temporada 1 (Valhalla): Top 3 do ranking e trilha Premium do passe (shared/game/seasonPass.ts).
  { key: 'valhalla', name: 'Valhalla', image: '/frames/valhalla.webp', color: '#C9A45A', rewardOnly: 'Prêmio do Top 3 da Temporada 1' },
  { key: 'valhalla-corvos', name: 'Corvos de Valhalla', image: '/frames/valhalla-corvos.webp', color: '#8FA9C9', rewardOnly: 'Passe da Temporada 1, trilha Premium' },
  { key: 'valhalla-dourada', name: 'Valquíria', image: '/frames/valhalla-dourada.webp', color: '#E0B55F', rewardOnly: 'Passe da Temporada 1, trilha Premium' },
  { key: 'valhalla-escudos', name: 'Muralha de Escudos', image: '/frames/valhalla-escudos.webp', color: '#B5483A', rewardOnly: 'Passe da Temporada 1, trilha gratuita' },
  { key: 'valhalla-yggdrasil', name: 'Yggdrasil', image: '/frames/valhalla-yggdrasil.webp', color: '#58B8A0', rewardOnly: 'Passe da Temporada 1, trilha Premium' },
  // Ascensão dos Deuses (nível II de cada deus), com o fundo de avatar de cada uma.
  ...ASCENSAO_GODS.map(god => ({ key: ascensaoKey(god.id), name: god.title, image: `/frames/${ascensaoKey(god.id)}.webp`, color: god.color, rewardOnly: 'Ascensão dos Deuses, nível II', animated: true })),
];

export const AVATAR_FRAME_BY_KEY = new Map(AVATAR_FRAMES.map(frame => [frame.key, frame]));

/** A registered profile frame, or a club frame from the album (drawn in code). */
export function isAvatarFrameKey(key: unknown): key is string {
  return typeof key === 'string' && (AVATAR_FRAME_BY_KEY.has(key) || isClubRewardKey(key));
}

export interface EventObjective {
  id: string;
  /** Goal shown to the player, already with the target number. */
  label: string;
  target: number;
  counts: (competition: CareerCompetition) => boolean;
  /** Counts several per competition (e.g. matches): how many this competition adds. Default: 1 when `counts`. */
  amount?: (competition: CareerCompetition) => number;
}

/** One option of a choice event: pick it once, then complete its objectives to unlock its reward. */
export interface EventChoice {
  key: string;
  /** Club shown on the option. */
  label: string;
  /** Event Única unlocked by completing the objectives (EVENT_UNIQUE_CARDS). */
  cardId?: string;
  /** Skin do Confronto unlocked by completing the objectives. */
  rewardClashSkinKey?: string;
  crestId: string;
  objectives: readonly EventObjective[];
}

export interface GameEvent {
  id: string;
  name: string;
  description: string;
  /** Window in ms since epoch: [startsAt, endsAt). */
  startsAt: number;
  endsAt: number;
  /** Frame reward of a regular event. */
  frameKey?: string;
  /** Full profile cover granted by an event alongside its frame (the avatar background comes with the frame). */
  rewardProfileCoverKey?: string;
  /** Regular event: everyone has these objectives. */
  objectives: readonly EventObjective[];
  /** Choice event: the account picks one option (for good) and gets its objectives and reward. */
  choices?: readonly EventChoice[];
  /** Reward picked after completing the objectives: one of these name styles (nameStyles.ts). */
  rewardNameStyles?: readonly string[];
  /** Name style (nameStyles.ts) granted automatically on completion, with no choice step. */
  rewardNameStyleKey?: string;
  /** Regular event whose reward is an event Única (EVENT_UNIQUE_CARDS), unlocked for every account that completes it. */
  rewardCardId?: string;
  /** National-team crest permanently unlocked by completing the event. */
  rewardCrestId?: string;
  /** Pitch skin ("Gramado", shared/game/pitchSkins.ts) unlocked by completing the event. */
  rewardPitchKey?: string;
  /** Event-only coach permanently unlocked by completing this event. */
  rewardCoachId?: string;
  /** Skin da abertura da partida ("Confronto", shared/game/clashSkins.ts) liberada ao concluir o evento. */
  rewardClashSkinKey?: string;
  /** Stackable inventory items (shared/game/inventory.ts) granted once on completion. */
  rewardItems?: readonly InventoryGrant[];
}

const SEMIFINAL_OR_BETTER = new Set<CompetitionFinishStage>(['semifinalist', 'runnerUp', 'champion']);
const GOLD_OR_ABOVE = new Set(['gold', 'legendary', 'immortal']);
const LEGENDARY_OR_ABOVE = new Set(['legendary', 'immortal']);

const isChampion = (c: CareerCompetition) => c.champion || c.finishStage === 'champion';
const goldOrAbove = (c: CareerCompetition) => GOLD_OR_ABOVE.has(c.difficultyId);
const legendaryOrAbove = (c: CareerCompetition) => LEGENDARY_OR_ABOVE.has(c.difficultyId);
const withCrest = (crestId: string) => (c: CareerCompetition) => c.crestId === crestId;
/** The same final challenge for every club: a title with its crest on Ouro or above. */
const clubTitle = (crestId: string, club: string): EventObjective => ({
  id: 'title',
  label: `Seja campeão com o escudo do ${club} no Ouro ou acima`,
  target: 1,
  counts: c => withCrest(crestId)(c) && goldOrAbove(c) && isChampion(c),
});
/** Every version of Neymar in the game (regular cards and Únicas), by card id. */
export const NEYMAR_CARD_IDS: ReadonlySet<string> = new Set([
  'neymar', 'neymar_psg', 'neymar_santos', 'neymar_al_hilal_2023_24', 'neymar_unico', 'neymar_barca_unico',
]);
/** A version of Neymar started the final (champions only: the final is the last match they played). */
const neymarStartedFinal = (c: CareerCompetition) => c.finalStarterIds.some(id => NEYMAR_CARD_IDS.has(id));
const reachedSemifinal = (c: CareerCompetition) => isChampion(c) || (c.finishStage !== null && SEMIFINAL_OR_BETTER.has(c.finishStage));

/** Matches won by 5 goals or more on Lendário or above (counted per match, across competitions). */
const legendaryRouts = (target = 20): EventObjective => ({
  id: 'routs',
  label: `Vença ${target} partidas no Lendário ou acima por 5 gols de diferença ou mais`,
  target,
  counts: c => LEGENDARY_OR_ABOVE.has(c.difficultyId),
  amount: c => c.career?.winsBy5 ?? 0,
});

/** Shared challenge set for the three cosmetic events: the same hard Imortal goals. */
const HARD_PROFILE_SET_OBJECTIVES: readonly EventObjective[] = [
  { id: 'competitions', label: 'Conclua 8 competições no Imortal', target: 8, counts: c => c.difficultyId === 'immortal' },
  { id: 'semifinals', label: 'Chegue à semifinal 6 vezes no Imortal', target: 6, counts: c => c.difficultyId === 'immortal' && reachedSemifinal(c) },
  { id: 'defensive-titles', label: 'Seja campeão 4 vezes no Imortal sofrendo no máximo 6 gols em cada competição', target: 4, counts: c => c.difficultyId === 'immortal' && isChampion(c) && c.goalsAgainst <= 6 },
  {
    id: 'routs',
    label: 'Vença 20 partidas no Imortal por 5 gols de diferença ou mais',
    target: 20,
    counts: c => c.difficultyId === 'immortal',
    amount: c => c.career?.winsBy5 ?? 0,
  },
];

/** Ídolos do Brasileirão: every mission is on Imortal with the idol's club crest. */
const immortalWith = (crestId: string) => (c: CareerCompetition) => c.difficultyId === 'immortal' && c.crestId === crestId;

/** Midnight in Brasília (UTC−3) of the given day. */
const brasiliaMidnight = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day, 3);

export const GAME_EVENTS: readonly GameEvent[] = [
  {
    id: 'noite-dos-imortais-2026',
    name: 'Noite dos Imortais',
    description: 'Complete os três desafios e ganhe a moldura exclusiva para a sua foto de perfil.',
    startsAt: brasiliaMidnight(2026, 10, 4),
    endsAt: brasiliaMidnight(2026, 11, 1),
    frameKey: 'noite-dos-imortais',
    objectives: [
      { id: 'competitions', label: 'Conclua 5 competições', target: 5, counts: () => true },
      { id: 'semifinals', label: 'Chegue à semifinal 3 vezes no Ouro ou acima', target: 3, counts: c => GOLD_OR_ABOVE.has(c.difficultyId) && reachedSemifinal(c) },
      { id: 'title', label: 'Seja campeão no Lendário ou Imortal', target: 1, counts: c => LEGENDARY_OR_ABOVE.has(c.difficultyId) && isChampion(c) },
    ],
  },
  {
    id: 'estilo-de-craque-2026',
    name: 'Estilo de Craque',
    description: 'Conclua 5 competições e escolha um estilo para o seu nome: a fonte e o efeito com que ele aparece no perfil, no ranking e para os amigos. A escolha é definitiva.',
    startsAt: brasiliaMidnight(2026, 10, 5),
    endsAt: brasiliaMidnight(2026, 11, 1),
    objectives: [
      { id: 'competitions', label: 'Conclua 5 competições', target: 5, counts: () => true },
    ],
    rewardNameStyles: ['lendario', 'arcade', 'assombrado', 'neon', 'pirata'],
  },
  {
    id: 'neymar-2026',
    name: 'O Príncipe',
    description: 'Seja campeão 4 vezes no Ouro ou acima com alguma versão do Neymar como titular na final e ganhe a Carta Única do Neymar no Barcelona.',
    startsAt: brasiliaMidnight(2026, 10, 11),
    endsAt: brasiliaMidnight(2026, 11, 1),
    rewardCardId: 'neymar_barca_unico',
    objectives: [
      { id: 'titles', label: 'Seja campeão 4 vezes no Ouro ou acima com o Neymar titular na final', target: 4, counts: c => goldOrAbove(c) && isChampion(c) && neymarStartedFinal(c) },
    ],
  },
  {
    id: 'aranha-negra-2026',
    name: 'A Aranha Negra',
    description: 'Conquiste 4 competições no Lendário ou acima sofrendo no máximo 5 gols em cada uma e desbloqueie a Carta Única do Yashin.',
    startsAt: brasiliaMidnight(2026, 10, 14),
    endsAt: brasiliaMidnight(2026, 11, 1),
    rewardCardId: 'yashin_unico',
    objectives: [
      { id: 'titulos-com-defesa', label: 'Seja campeão 4 vezes no Lendário ou acima sofrendo no máximo 5 gols em cada competição', target: 4, counts: c => legendaryOrAbove(c) && isChampion(c) && c.goalsAgainst <= 5 },
    ],
  },
  {
    id: 'classicos-sp-2026',
    name: 'Clássicos de São Paulo',
    description: 'Escolha o seu clube e cumpra as missões para liberar a Carta Única dele. A escolha é definitiva.',
    startsAt: brasiliaMidnight(2026, 10, 12),
    endsAt: brasiliaMidnight(2026, 11, 1),
    objectives: [],
    choices: [
      {
        key: 'corinthians', label: 'Corinthians', cardId: 'emerson_sheik_unico', crestId: 'corinthians',
        objectives: [
          { id: 'crest', label: 'Conclua 3 competições com o escudo do Corinthians', target: 3, counts: withCrest('corinthians') },
          { id: 'goals', label: 'Marque 40 gols numa competição no Ouro ou acima', target: 1, counts: c => goldOrAbove(c) && c.goals >= 40 },
          clubTitle('corinthians', 'Corinthians'),
        ],
      },
      {
        key: 'palmeiras', label: 'Palmeiras', cardId: 'gustavo_gomez_unico', crestId: 'palmeiras',
        objectives: [
          { id: 'crest', label: 'Conclua 3 competições com o escudo do Palmeiras', target: 3, counts: withCrest('palmeiras') },
          { id: 'defense', label: 'Termine uma competição sofrendo no máximo 10 gols no Ouro ou acima', target: 1, counts: c => goldOrAbove(c) && c.wins + c.draws + c.losses > 0 && c.goalsAgainst <= 10 },
          clubTitle('palmeiras', 'Palmeiras'),
        ],
      },
      {
        key: 'sao-paulo', label: 'São Paulo', cardId: 'luis_fabiano_unico', crestId: 'sao-paulo',
        objectives: [
          { id: 'crest', label: 'Conclua 3 competições com o escudo do São Paulo', target: 3, counts: withCrest('sao-paulo') },
          { id: 'scorer', label: 'Tenha um jogador com 18 gols numa competição no Ouro ou acima', target: 1, counts: c => goldOrAbove(c) && c.topPlayerGoals >= 18 },
          clubTitle('sao-paulo', 'São Paulo'),
        ],
      },
      {
        key: 'santos', label: 'Santos', cardId: 'ganso_unico', crestId: 'santos',
        objectives: [
          { id: 'crest', label: 'Conclua 3 competições com o escudo do Santos', target: 3, counts: withCrest('santos') },
          { id: 'assists', label: 'Tenha um jogador com 10 assistências numa competição no Ouro ou acima', target: 1, counts: c => goldOrAbove(c) && c.topPlayerAssists >= 10 },
          clubTitle('santos', 'Santos'),
        ],
      },
    ],
  },
  {
    id: 'brasil-em-campo-2026',
    name: 'Brasil em Campo',
    description: 'Vença quatro competições no Ouro ou acima com pelo menos 6 brasileiros titulares na final e desbloqueie o escudo da Seleção Brasileira para usar nas competições.',
    startsAt: brasiliaMidnight(2026, 10, 15),
    endsAt: brasiliaMidnight(2026, 11, 1),
    rewardCrestId: 'brazil',
    objectives: [
      { id: 'titles', label: 'Seja campeão 4 vezes no Ouro ou acima com pelo menos 6 brasileiros titulares na final', target: 4, counts: c => goldOrAbove(c) && isChampion(c) && (c.finalBrazilianStarterCount ?? 0) >= 6 },
    ],
  },
  // Pitch events: the same mission, a week apart, each giving its stadium (pitch skin).
  {
    id: 'gramado-noite-de-champions-2026',
    name: 'Noite de Champions',
    description: 'Vença 20 partidas no Lendário ou acima por 5 gols de diferença ou mais e ganhe o gramado Noite de Champions para as suas partidas.',
    startsAt: brasiliaMidnight(2026, 10, 24),
    endsAt: brasiliaMidnight(2026, 11, 7),
    rewardPitchKey: 'champions-night',
    objectives: [legendaryRouts()],
  },
  {
    id: 'gramado-imortal-2026',
    name: 'Imortal',
    description: 'Vença 20 partidas no Lendário ou acima por 5 gols de diferença ou mais e ganhe o gramado Imortal para as suas partidas.',
    startsAt: brasiliaMidnight(2026, 11, 11),
    endsAt: brasiliaMidnight(2026, 11, 25),
    rewardPitchKey: 'immortal',
    objectives: [legendaryRouts()],
  },
  {
    id: 'gramado-carnaval-2026',
    name: 'Carnaval',
    description: 'Vença 20 partidas no Lendário ou acima por 5 gols de diferença ou mais e ganhe o gramado Carnaval para as suas partidas.',
    startsAt: brasiliaMidnight(2026, 11, 29),
    endsAt: brasiliaMidnight(2026, 12, 13),
    rewardPitchKey: 'carnival',
    objectives: [legendaryRouts()],
  },
  // Halloween: a short pitch event (Oct 31 to Nov 5, 2026, Brasília) outside the regular calendar.
  {
    id: 'gramado-halloween-2026',
    name: 'Halloween',
    description: 'Só até 5 de novembro: vença 20 partidas no Lendário ou acima por 5 gols de diferença ou mais e ganhe o gramado Halloween para as suas partidas.',
    startsAt: brasiliaMidnight(2026, 10, 31),
    endsAt: brasiliaMidnight(2026, 11, 6),
    rewardPitchKey: 'halloween',
    objectives: [legendaryRouts()],
  },
  // Ídolos do Brasileirão: five event Únicas, a week apart, each very hard and only on Imortal
  // with the idol's own club.
  {
    id: 'idolo-rai-2026',
    name: 'O Terror do Morumbi',
    description: 'Leve o São Paulo ao topo no Imortal e desbloqueie a Carta Única do Raí.',
    startsAt: brasiliaMidnight(2026, 10, 28),
    endsAt: brasiliaMidnight(2026, 11, 11),
    rewardCardId: 'rai_unico',
    objectives: [
      { id: 'titles', label: 'Seja campeão 4 vezes no Imortal com o escudo do São Paulo', target: 4, counts: c => immortalWith('sao-paulo')(c) && isChampion(c) },
      { id: 'playmaker', label: 'Tenha um jogador com 18 assistências numa competição no Imortal com o escudo do São Paulo', target: 1, counts: c => immortalWith('sao-paulo')(c) && c.topPlayerAssists >= 18 },
    ],
  },
  {
    id: 'idolo-romario-2026',
    name: 'O Baixinho',
    description: 'Faça um artilheiro histórico no Flamengo no Imortal e desbloqueie a Carta Única do Romário.',
    startsAt: brasiliaMidnight(2026, 11, 15),
    endsAt: brasiliaMidnight(2026, 11, 29),
    rewardCardId: 'romario_unico',
    objectives: [
      { id: 'scorer', label: 'Tenha um jogador com 50 gols numa competição no Imortal com o escudo do Flamengo, 2 vezes', target: 2, counts: c => immortalWith('flamengo')(c) && c.topPlayerGoals >= 50 },
      { id: 'title', label: 'Seja campeão no Imortal com o escudo do Flamengo', target: 1, counts: c => immortalWith('flamengo')(c) && isChampion(c) },
    ],
  },
  {
    id: 'idolo-cassio-2026',
    name: 'O Gigante',
    description: 'Feche o gol do Corinthians no Imortal e desbloqueie a Carta Única do Cássio.',
    startsAt: brasiliaMidnight(2026, 12, 2),
    endsAt: brasiliaMidnight(2026, 12, 16),
    rewardCardId: 'cassio_unico',
    objectives: [
      { id: 'wall', label: 'Seja campeão 2 vezes no Imortal com o escudo do Corinthians sofrendo no máximo 3 gols na competição', target: 2, counts: c => immortalWith('corinthians')(c) && isChampion(c) && c.goalsAgainst <= 3 },
      { id: 'clean-sheets', label: 'Some 35 jogos sem sofrer gol no Imortal com o escudo do Corinthians', target: 35, counts: immortalWith('corinthians'), amount: c => c.career?.cleanSheets ?? 0 },
    ],
  },
  {
    id: 'idolo-djalminha-2026',
    name: 'A Era Parmalat',
    description: 'Dê show com o Palmeiras no Imortal e desbloqueie a Carta Única do Djalminha.',
    startsAt: brasiliaMidnight(2026, 12, 13),
    endsAt: brasiliaMidnight(2026, 12, 27),
    rewardCardId: 'djalminha_unico',
    objectives: [
      { id: 'routs', label: 'Vença 30 partidas por 5 gols de diferença ou mais no Imortal com o escudo do Palmeiras', target: 30, counts: immortalWith('palmeiras'), amount: c => c.career?.winsBy5 ?? 0 },
      { id: 'title', label: 'Seja campeão invicto no Imortal com o escudo do Palmeiras', target: 1, counts: c => immortalWith('palmeiras')(c) && isChampion(c) && c.losses === 0 },
    ],
  },
  {
    id: 'idolo-dinamite-2026',
    name: 'O Maior Artilheiro',
    description: 'Faça gols como ninguém pelo Vasco no Imortal e desbloqueie a Carta Única do Roberto Dinamite.',
    startsAt: brasiliaMidnight(2026, 12, 20),
    endsAt: brasiliaMidnight(2027, 1, 3),
    rewardCardId: 'roberto_dinamite_unico',
    objectives: [
      { id: 'goals', label: 'Marque 350 gols no Imortal com o escudo do Vasco', target: 350, counts: immortalWith('vasco'), amount: c => c.goals },
      { id: 'titles', label: 'Seja campeão 2 vezes no Imortal com o escudo do Vasco', target: 2, counts: c => immortalWith('vasco')(c) && isChampion(c) },
    ],
  },
  {
    id: 'jardim-de-jade-2027',
    name: 'Jardim de Jade',
    description: 'Conclua os mesmos desafios difíceis no Imortal para conquistar o conjunto Jardim de Jade: moldura botânica e capa de perfil.',
    startsAt: brasiliaMidnight(2026, 11, 8),
    endsAt: brasiliaMidnight(2026, 11, 22),
    frameKey: 'jardim-de-jade',
    rewardProfileCoverKey: 'cover-jardim-de-jade',
    objectives: HARD_PROFILE_SET_OBJECTIVES,
  },
  {
    id: 'prisma-fraturado-2027',
    name: 'Prisma Fraturado',
    description: 'Conclua os mesmos desafios difíceis no Imortal para ganhar o conjunto Prisma Fraturado: moldura de cristal e capa de perfil.',
    startsAt: brasiliaMidnight(2026, 11, 25),
    endsAt: brasiliaMidnight(2026, 12, 9),
    frameKey: 'prisma-fraturado',
    rewardProfileCoverKey: 'cover-prisma-fraturado',
    objectives: HARD_PROFILE_SET_OBJECTIVES,
  },
  {
    id: 'reliquia-do-deserto-2027',
    name: 'Relíquia do Deserto',
    description: 'Conclua os mesmos desafios difíceis no Imortal para desbloquear o conjunto Relíquia do Deserto: moldura de mosaico e capa de perfil.',
    startsAt: brasiliaMidnight(2026, 12, 16),
    endsAt: brasiliaMidnight(2026, 12, 30),
    frameKey: 'reliquia-do-deserto',
    rewardProfileCoverKey: 'cover-reliquia-do-deserto',
    objectives: HARD_PROFILE_SET_OBJECTIVES,
  },
  // Noites de Neon: mini-evento de uma semana (18 a 24 de novembro de 2026, Brasília), fora do calendário regular.
  {
    id: 'noites-de-neon-2026',
    name: 'Noites de Neon',
    description: 'Vença 20 competições no Imortal e leve o conjunto Noites de Neon, com moldura, capa, estilo de nome e a Carta Única do Messi no Inter Miami.',
    startsAt: brasiliaMidnight(2026, 11, 18),
    endsAt: brasiliaMidnight(2026, 11, 25),
    frameKey: 'noites-de-neon',
    rewardProfileCoverKey: 'cover-noites-de-neon',
    rewardCardId: 'messi_miami_unico',
    rewardNameStyleKey: 'noites-de-neon',
    objectives: [
      { id: 'titles', label: 'Vença 20 competições no Imortal', target: 20, counts: c => c.difficultyId === 'immortal' && isChampion(c) && !c.partial && !c.interrupted },
    ],
  },
  // O Grande Dinamarquês: mini-evento de uma semana (23 a 29 de novembro de 2026, Brasília), fora do calendário regular.
  // Segue o molde dos Ídolos do Brasileirão: só a Única como prêmio, metas no Imortal com o escudo do clube do ídolo.
  {
    id: 'schmeichel-valhalla-2026',
    name: 'O Grande Dinamarquês',
    description: 'Leve o Manchester United ao topo no Imortal e desbloqueie a Carta Única do Schmeichel Valhalla.',
    startsAt: brasiliaMidnight(2026, 11, 23),
    endsAt: brasiliaMidnight(2026, 11, 30),
    rewardCardId: 'schmeichel_valhalla_unico',
    objectives: [
      { id: 'titles', label: 'Seja campeão 6 vezes no Imortal com o escudo do Manchester United', target: 6, counts: c => immortalWith('manchester-united')(c) && isChampion(c) },
      { id: 'wall', label: 'Seja campeão 2 vezes no Imortal com o escudo do Manchester United sofrendo no máximo 6 gols em cada competição', target: 2, counts: c => immortalWith('manchester-united')(c) && isChampion(c) && c.goalsAgainst <= 6 },
    ],
  },
  // O Herói da Final: mini-evento de uma semana (28 de novembro a 4 de dezembro de 2026, Brasília), fora do calendário regular.
  // Sosa, melhor da partida na final da Libertadores 2026. Só a Única como prêmio, meta defensiva no Imortal.
  {
    id: 'sosa-libertadores-2026',
    name: 'O Herói da Final',
    description: 'Seja campeão no Imortal sem deixar o gol aberto e desbloqueie a Carta Única do Sosa, o melhor da partida na final da Libertadores 2026.',
    startsAt: brasiliaMidnight(2026, 11, 28),
    endsAt: brasiliaMidnight(2026, 12, 5),
    rewardCardId: 'sosa_libertadores_unico',
    objectives: [
      { id: 'titles', label: 'Seja campeão 4 vezes no Imortal sofrendo no máximo 3 gols em cada competição', target: 4, counts: c => c.difficultyId === 'immortal' && isChampion(c) && !c.partial && !c.interrupted && c.goalsAgainst <= 3 },
    ],
  },
  {
    id: 'tele-santana-2027',
    name: 'O Futebol-Arte',
    description: 'Conquiste o Telê Santana em seu próprio evento: complete competições no Lendário ou acima, chegue às fases decisivas e vença com futebol dominante.',
    startsAt: brasiliaMidnight(2026, 11, 1),
    endsAt: brasiliaMidnight(2026, 11, 15),
    rewardCoachId: 'tele_santana',
    objectives: [
      { id: 'competitions', label: 'Conclua 12 competições no Lendário ou acima', target: 12, counts: c => legendaryOrAbove(c) },
      { id: 'semifinals', label: 'Chegue à semifinal 8 vezes no Lendário ou acima', target: 8, counts: c => legendaryOrAbove(c) && reachedSemifinal(c) },
      { id: 'titles', label: 'Seja campeão 5 vezes no Lendário ou acima', target: 5, counts: c => legendaryOrAbove(c) && isChampion(c) },
      { id: 'routs', label: 'Vença 25 partidas no Lendário ou acima por 5 gols de diferença ou mais', target: 25, counts: c => legendaryOrAbove(c), amount: c => c.career?.winsBy5 ?? 0 },
    ],
  },
  {
    id: 'arsene-wenger-2027',
    name: 'Os Invencíveis',
    description: 'Conquiste Arsène Wenger em um evento próprio: prove consistência no Lendário ou acima e complete campanhas invictas com alto poder ofensivo.',
    startsAt: brasiliaMidnight(2026, 11, 18),
    endsAt: brasiliaMidnight(2026, 12, 2),
    rewardCoachId: 'arsene_wenger',
    objectives: [
      { id: 'competitions', label: 'Conclua 12 competições no Lendário ou acima', target: 12, counts: c => legendaryOrAbove(c) },
      { id: 'unbeaten-titles', label: 'Seja campeão invicto 4 vezes no Lendário ou acima', target: 4, counts: c => legendaryOrAbove(c) && isChampion(c) && c.losses === 0 },
      { id: 'goals', label: 'Marque 800 gols em competições no Lendário ou acima', target: 800, counts: c => legendaryOrAbove(c), amount: c => c.goals },
      { id: 'semifinals', label: 'Chegue à semifinal 8 vezes no Lendário ou acima', target: 8, counts: c => legendaryOrAbove(c) && reachedSemifinal(c) },
    ],
  },
  {
    id: 'diego-simeone-2027',
    name: 'A Muralha Colchonera',
    description: 'Conquiste Diego Simeone em seu próprio evento: vença no Lendário ou acima com uma defesa capaz de suportar campanhas inteiras.',
    startsAt: brasiliaMidnight(2026, 12, 6),
    endsAt: brasiliaMidnight(2026, 12, 20),
    rewardCoachId: 'diego_simeone',
    objectives: [
      { id: 'competitions', label: 'Conclua 12 competições no Lendário ou acima', target: 12, counts: c => legendaryOrAbove(c) },
      { id: 'defensive-titles', label: 'Seja campeão 5 vezes no Lendário ou acima sofrendo no máximo 5 gols em cada competição', target: 5, counts: c => legendaryOrAbove(c) && isChampion(c) && c.goalsAgainst <= 5 },
      { id: 'clean-sheets', label: 'Some 60 jogos sem sofrer gol no Lendário ou acima', target: 60, counts: c => legendaryOrAbove(c), amount: c => c.career?.cleanSheets ?? 0 },
      { id: 'semifinals', label: 'Chegue à semifinal 8 vezes no Lendário ou acima', target: 8, counts: c => legendaryOrAbove(c) && reachedSemifinal(c) },
    ],
  },
  {
    id: 'voz-da-arquibancada-2026',
    name: 'Voz da Arquibancada',
    description: 'Complete os desafios no Ouro ou acima e escolha um estilo de torcida para o seu nome: a fonte e o efeito com que ele aparece no perfil, no ranking e para os amigos. A escolha é definitiva.',
    startsAt: brasiliaMidnight(2026, 11, 4),
    endsAt: brasiliaMidnight(2026, 11, 18),
    objectives: [
      { id: 'competitions', label: 'Conclua 12 competições no Ouro ou acima', target: 12, counts: c => GOLD_OR_ABOVE.has(c.difficultyId) },
      { id: 'wins', label: 'Vença 90 partidas no Ouro ou acima', target: 90, counts: c => GOLD_OR_ABOVE.has(c.difficultyId), amount: c => c.wins },
    ],
    rewardNameStyles: ['grafite', 'faixa', 'bandeirao'],
  },
  {
    id: 'era-de-ouro-2026',
    name: 'Era de Ouro',
    description: 'Complete os desafios no Lendário ou acima e escolha um estilo clássico para o seu nome: a fonte e o efeito com que ele aparece no perfil, no ranking e para os amigos. A escolha é definitiva.',
    startsAt: brasiliaMidnight(2026, 11, 22),
    endsAt: brasiliaMidnight(2026, 12, 6),
    objectives: [
      { id: 'competitions', label: 'Conclua 10 competições no Lendário ou acima', target: 10, counts: c => legendaryOrAbove(c) },
      { id: 'titles', label: 'Seja campeão 5 vezes no Lendário ou acima', target: 5, counts: c => legendaryOrAbove(c) && isChampion(c) },
      { id: 'semifinals', label: 'Chegue à semifinal 8 vezes no Lendário ou acima', target: 8, counts: c => legendaryOrAbove(c) && reachedSemifinal(c) },
    ],
    rewardNameStyles: ['retro', 'maquina', 'gotico'],
  },
  {
    id: 'fora-da-curva-2026',
    name: 'Fora da Curva',
    description: 'Complete os desafios mais difíceis e escolha um estilo elemental para o seu nome: a fonte e o efeito com que ele aparece no perfil, no ranking e para os amigos. A escolha é definitiva.',
    startsAt: brasiliaMidnight(2026, 12, 9),
    endsAt: brasiliaMidnight(2026, 12, 23),
    objectives: [
      { id: 'goals', label: 'Marque 600 gols em competições no Lendário ou acima', target: 600, counts: c => legendaryOrAbove(c), amount: c => c.goals },
      { id: 'immortal-title', label: 'Seja campeão 2 vezes no Imortal', target: 2, counts: c => c.difficultyId === 'immortal' && isChampion(c) },
    ],
    rewardNameStyles: ['fogo', 'gelo', 'glitch'],
  },
  // Série "Confronto" (2026-11-21): cinco mini-eventos de 7 dias, um por sábado, cada um no vão entre dois eventos regulares (que começam
  // às quartas e aos domingos). Cada um libera uma skin da abertura da partida. Fora do calendário regular de 14 dias.
  {
    id: 'confronto-neon-2026',
    name: 'Confronto: Metrópole Neon',
    description: 'Complete os desafios e ganhe a skin Metrópole Neon para a abertura das suas partidas. Ela vai para o Inventário, na aba Cosméticos.',
    startsAt: brasiliaMidnight(2026, 11, 21),
    endsAt: brasiliaMidnight(2026, 11, 28),
    rewardClashSkinKey: 'neon',
    objectives: [
      { id: 'competitions', label: 'Conclua 8 competições no Ouro ou acima', target: 8, counts: c => GOLD_OR_ABOVE.has(c.difficultyId) },
      { id: 'wins', label: 'Vença 60 partidas no Ouro ou acima', target: 60, counts: c => GOLD_OR_ABOVE.has(c.difficultyId), amount: c => c.wins },
    ],
  },
  {
    id: 'confronto-coliseu-2026',
    name: 'Confronto: Coliseu',
    description: 'Complete os desafios e ganhe a skin Coliseu para a abertura das suas partidas. Ela vai para o Inventário, na aba Cosméticos.',
    startsAt: brasiliaMidnight(2026, 11, 28),
    endsAt: brasiliaMidnight(2026, 12, 5),
    rewardClashSkinKey: 'coliseu',
    objectives: [
      { id: 'titles', label: 'Seja campeão 3 vezes no Ouro ou acima', target: 3, counts: c => goldOrAbove(c) && isChampion(c) },
      { id: 'goals', label: 'Marque 250 gols em competições no Ouro ou acima', target: 250, counts: c => goldOrAbove(c), amount: c => c.goals },
    ],
  },
  {
    id: 'confronto-sengoku-2026',
    name: 'Confronto: Castelo Sengoku',
    description: 'Complete os desafios e ganhe a skin Castelo Sengoku para a abertura das suas partidas. Ela vai para o Inventário, na aba Cosméticos.',
    startsAt: brasiliaMidnight(2026, 12, 5),
    endsAt: brasiliaMidnight(2026, 12, 12),
    rewardClashSkinKey: 'sengoku',
    objectives: [
      { id: 'semifinals', label: 'Chegue à semifinal 5 vezes no Ouro ou acima', target: 5, counts: c => goldOrAbove(c) && reachedSemifinal(c) },
      { id: 'goals', label: 'Marque 250 gols em competições no Ouro ou acima', target: 250, counts: c => goldOrAbove(c), amount: c => c.goals },
    ],
  },
  {
    id: 'confronto-egito-2026',
    name: 'Confronto: Templo do Sol',
    description: 'Complete os desafios e ganhe a skin Templo do Sol para a abertura das suas partidas. Ela vai para o Inventário, na aba Cosméticos.',
    startsAt: brasiliaMidnight(2026, 12, 12),
    endsAt: brasiliaMidnight(2026, 12, 19),
    rewardClashSkinKey: 'egito',
    objectives: [
      { id: 'titles', label: 'Seja campeão 3 vezes no Ouro ou acima', target: 3, counts: c => goldOrAbove(c) && isChampion(c) },
      { id: 'wins', label: 'Vença 45 partidas no Ouro ou acima', target: 45, counts: c => GOLD_OR_ABOVE.has(c.difficultyId), amount: c => c.wins },
    ],
  },
  {
    id: 'confronto-atlantida-2026',
    name: 'Confronto: Atlântida',
    description: 'Complete os desafios e ganhe a skin Atlântida para a abertura das suas partidas. Ela vai para o Inventário, na aba Cosméticos.',
    startsAt: brasiliaMidnight(2026, 12, 19),
    endsAt: brasiliaMidnight(2026, 12, 26),
    rewardClashSkinKey: 'atlantida',
    objectives: [
      { id: 'competitions', label: 'Conclua 6 competições no Ouro ou acima', target: 6, counts: c => GOLD_OR_ABOVE.has(c.difficultyId) },
      { id: 'titles', label: 'Seja campeão 2 vezes no Ouro ou acima', target: 2, counts: c => goldOrAbove(c) && isChampion(c) },
    ],
  },
  {
    id: 'escolha-italiana-2026',
    name: 'Gigantes da Bota',
    description: 'Escolha Juventus, Milan, Inter ou Napoli. Vença 10 competições no Lendário ou acima com o escudo do clube escolhido para ganhar a skin de Confronto dele. A escolha é definitiva.',
    startsAt: brasiliaMidnight(2026, 11, 28),
    endsAt: brasiliaMidnight(2026, 12, 12),
    objectives: [],
    choices: [
      { key: 'juventus', label: 'Juventus', rewardClashSkinKey: 'juventus', crestId: 'juventus', objectives: [
        { id: 'titles', label: 'Seja campeão 10 vezes no Lendário ou acima com o escudo da Juventus', target: 10, counts: c => legendaryOrAbove(c) && withCrest('juventus')(c) && isChampion(c) },
      ] },
      { key: 'milan', label: 'Milan', rewardClashSkinKey: 'milan', crestId: 'milan', objectives: [
        { id: 'titles', label: 'Seja campeão 10 vezes no Lendário ou acima com o escudo do Milan', target: 10, counts: c => legendaryOrAbove(c) && withCrest('milan')(c) && isChampion(c) },
      ] },
      { key: 'inter-milan', label: 'Inter', rewardClashSkinKey: 'inter-milan', crestId: 'inter-milan', objectives: [
        { id: 'titles', label: 'Seja campeão 10 vezes no Lendário ou acima com o escudo da Inter', target: 10, counts: c => legendaryOrAbove(c) && withCrest('inter-milan')(c) && isChampion(c) },
      ] },
      { key: 'napoli', label: 'Napoli', rewardClashSkinKey: 'napoli', crestId: 'napoli', objectives: [
        { id: 'titles', label: 'Seja campeão 10 vezes no Lendário ou acima com o escudo do Napoli', target: 10, counts: c => legendaryOrAbove(c) && withCrest('napoli')(c) && isChampion(c) },
      ] },
    ],
  },
];

export const GAME_EVENT_BY_ID = new Map(GAME_EVENTS.map(event => [event.id, event]));

export type GameEventStatus = 'upcoming' | 'active' | 'ended';

export function gameEventStatus(event: GameEvent, now: number): GameEventStatus {
  if (now < event.startsAt) return 'upcoming';
  return now < event.endsAt ? 'active' : 'ended';
}

export interface EventObjectiveProgress {
  id: string;
  label: string;
  progress: number;
  target: number;
  done: boolean;
}

/** The objectives an account works on: the event's own, or those of its chosen option. */
export function eventObjectivesFor(event: GameEvent, choiceKey?: string | null): readonly EventObjective[] {
  if (!event.choices) return event.objectives;
  return event.choices.find(choice => choice.key === choiceKey)?.objectives ?? [];
}

/**
 * Progress comes from saved reports in the event window. Campaign counts require
 * a finished run, while match-stat objectives still use results from completed matches.
 * A choice event without a choice yet has nothing to complete.
 */
export function evaluateGameEvent(event: GameEvent, career: readonly CareerCompetition[], choiceKey?: string | null): { objectives: EventObjectiveProgress[]; completed: boolean } {
  const inWindow = career.filter(c => c.completedAt >= event.startsAt && c.completedAt < event.endsAt);
  const list = eventObjectivesFor(event, choiceKey);
  if (list.length === 0) return { objectives: [], completed: false };
  // Progresso em Dobro: a competição que entra no objetivo soma em dobro, qualquer que seja o objetivo (docs/design/features/amuletos-de-competicao.md).
  const objectives = list.map(objective => {
    const counted = inWindow.reduce((sum, c) => sum + (objective.counts(c) && !(c.interrupted && !objective.amount)
      ? (objective.amount ? Math.max(0, objective.amount(c)) : 1) * (c.amuletWeight ?? 1)
      : 0), 0);
    // Progress stops at the target: a completed objective reads 20/20, never 100/20.
    const progress = Math.min(counted, objective.target);
    return { id: objective.id, label: objective.label, progress, target: objective.target, done: counted >= objective.target };
  });
  return { objectives, completed: objectives.every(objective => objective.done) };
}
