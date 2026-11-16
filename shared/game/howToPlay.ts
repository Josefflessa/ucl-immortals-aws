// Guia "Como jogar": o catálogo de capítulos. Os números vêm das constantes das regras (nada escrito à mão quando há
// constante) e cada capítulo declara as `fontes` que explica. Um teste confere que elas existem e que a revisão não
// ficou para trás. Aqui só ficam chaves semânticas de ícone (`tactic:balanced`, `pack:gold`...) e de figura.
import { DRAFT_REVEAL_SECONDS, DRAFT_TURN_SECONDS } from '../const';
import { DEFAULT_COMPETITION_FORMAT, DEFAULT_REWARDS_CONFIG, FIXED_BET_ROUND_CAP, MAX_ONLINE_PLAYERS, MIN_COMPETITION_TEAMS } from './competition';
import { BANNER_2_PRICE, DAILY_BANNER_PRICE, ENVELOPE_SIZE, LEVEL_COPIES, MAX_ALBUM_LEVEL, PACK_SIZE, SHOP_PACK_PRICE } from './album';
import { DAILY_STREAK_MAX_FREEZES, DAILY_STREAK_WEEK_MULTIPLIERS } from './dailyStreak';
import { SEASON_PRIZE_POSITIONS } from './seasons';
import { CLUB_PROJECT_LEVELS, CLUB_PROJECT_UPGRADE_COSTS } from './clubProjects';
import { COMPETITION_RANKING_POINTS, DIFFICULTY_POINT_WEIGHT_PERCENT, RANKED_DIFFICULTY_IDS, WEEKEND_COMPETITION_COIN_MULTIPLIER } from './competitionRanking';
import { YELLOW_ACCUM_THRESHOLD, INJURY_DEBUFF } from './discipline';
import { DRAFT_OPTIONS_COUNT, DRAFT_VARIANT_CHANCE, DRAFT_VARIANT_POOL, SCOUT_MIN_OVERALL } from './engine/draft';
import { CAPTAIN_BOOST } from './engine/strength';
import { EVOLVE_LEVEL_THRESHOLDS, EVOLVE_POINTS, SECONDARY_STAT_MULT, SPECIALIZATION_LEVEL, SPECIALIZATION_POINTS, SPECIALIZATION_UNLOCK_COST } from './engine/attributes';
import { MATCH_TRIGGER_GOAL_MARGINS, MATCH_TRIGGER_MINUTES, MAX_MATCH_TRIGGERS, MAX_RESERVE_PLAYERS } from './engine/teamModel';
import { TACTICS } from './gameData';
import { MAX_ACTIVE_MISSIONS } from './missions';
import { BET_BUILDER_MAX_SELECTIONS } from './bets';
import { CONNECTION_COST, DOCTRINE_COST, MASTERY_RESET_COST, PHILOSOPHY_POINTS, PRINCIPLE_COSTS } from './coachMastery';
import { SHOP_COSTS } from './shop';

/** `tipo:nome`. tactic, trait, pack, project, shop, role, guide e object. */
export type GuideIconRef = string;

export interface GuideItem {
  icon: GuideIconRef;
  title: string;
  text: string;
}

export type GuideFigureKey =
  | 'competition' | 'draft' | 'rarity' | 'squad' | 'match' | 'wallet'
  | 'screen-home' | 'screen-difficulty' | 'screen-crest' | 'screen-coach' | 'screen-formation' | 'screen-draft'
  | 'screen-match' | 'screen-round' | 'screen-bracket' | 'screen-online';

export type GuideBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'tip'; text: string }
  | { kind: 'items'; heading?: string; items: GuideItem[] }
  | { kind: 'figure'; figure: GuideFigureKey }
  /** Subtítulo de uma parte do capítulo. */
  | { kind: 'h'; text: string }
  /** Exemplos de características especiais (chaves do pool do draft), com o texto do próprio jogo. O cliente monta a lista. */
  | { kind: 'traits'; keys: string[] };

export type GuidePracticeTarget = 'tutorial' | 'menu' | 'album' | 'store' | 'events' | 'season' | 'lobby';

export interface GuideChapter {
  id: string;
  number: number;
  title: string;
  /** Uma frase que resume o capítulo, mostrada no sumário. */
  lead: string;
  blocks: GuideBlock[];
  /** Arquivos de regra e de tela que o capítulo explica (caminhos a partir da raiz do repositório). */
  fontes: string[];
  /** Sobe quando uma mudança importante revisa o capítulo. Dispara a etiqueta "Atualizado" até a pessoa ver. */
  revision: number;
  /** Dia (AAAA-MM-DD) da última revisão do texto. */
  revisedOn: string;
  practice?: { label: string; target: GuidePracticeTarget };
}

const pct = (value: number) => `${Math.round(value * 100)}%`;
const DIFFICULTY_LABELS = ['Bronze', 'Prata', 'Ouro', 'Lendário', 'Imortal'];
const DAY = '2026-11-14';
const REVISION = 7;
/** A ordem dos capítulos. Os textos citam capítulos por aqui, então renumerar não deixa referência velha. */
const ORDER = ['o-jogo', 'inicio', 'comecar', 'identidade', 'draft', 'elenco-e-quimica', 'caracteristicas', 'a-partida', 'entre-as-rodadas', 'melhorar-o-time', 'mata-mata-e-relatorio', 'sua-conta', 'album-e-pacotes', 'eventos-e-temporada', 'rankings-e-social', 'online', 'termos'] as const;
const cap = (id: (typeof ORDER)[number]) => `capítulo ${ORDER.indexOf(id) + 1}`;
const num = (id: (typeof ORDER)[number]) => ORDER.indexOf(id) + 1;

export function buildGuideChapters(): GuideChapter[] {
  const format = DEFAULT_COMPETITION_FORMAT;
  const points = DEFAULT_REWARDS_CONFIG.points;
  const packs = SHOP_COSTS.playerPack;
  const upgrade = CLUB_PROJECT_UPGRADE_COSTS;
  const evolveGames = EVOLVE_LEVEL_THRESHOLDS.slice(1, 4);
  const chapters: GuideChapter[] = [
    {
      id: 'o-jogo',
      number: num('o-jogo'),
      title: 'O jogo em um minuto',
      lead: 'Você monta um time de lendas, joga uma competição inteira e guarda o que conquistou na sua conta.',
      blocks: [
        { kind: 'figure', figure: 'competition' },
        { kind: 'p', text: 'UCL Immortals é um jogo de montar um time com cartas de futebol e disputar uma competição no estilo da Champions League. Cada competição é uma campanha completa, do primeiro clique ao troféu.' },
        { kind: 'h', text: 'O caminho de uma competição' },
        { kind: 'list', items: [
          `Começar: escolher a dificuldade, o escudo, o treinador e a formação (${cap('comecar')} e ${cap('identidade')}).`,
          `Montar o time: um draft de cartas e a revisão do elenco (${cap('draft')}, ${cap('elenco-e-quimica')} e ${cap('caracteristicas')}).`,
          `Jogar: as rodadas da fase de liga, com a partida ao vivo e as melhorias entre elas (${cap('a-partida')}, ${cap('entre-as-rodadas')} e ${cap('melhorar-o-time')}).`,
          `Decidir: o mata-mata e o relatório final (${cap('mata-mata-e-relatorio')}).`,
          `Guardar: moedas, Álbum, Loja, Eventos e Temporada ficam na sua conta (${cap('sua-conta')}).`,
        ] },
        { kind: 'items', heading: 'Onde se joga', items: [
          { icon: 'object:jogadores', title: 'Solo', text: 'Você contra bots, no seu ritmo. A campanha fica salva e você continua de onde parou.' },
          { icon: 'object:estadio', title: 'Multiplayer (online)', text: `Até ${MAX_ONLINE_PLAYERS} jogadores numa sala, com bots completando a tabela. O servidor decide tudo (${cap('online')}).` },
        ] },
        { kind: 'items', heading: 'O que fica para sempre e o que acaba com a competição', items: [
          { icon: 'object:bau', title: 'Da conta', text: 'Álbum, moedas, Loja, Inventário, Cosméticos, Eventos, Temporada, Social e histórico. Valem para todas as competições.' },
          { icon: 'object:credito', title: 'Só da competição', text: 'Créditos, reforços, loja da competição e evolução dos jogadores. Acabam quando ela acaba.' },
        ] },
        { kind: 'h', text: 'Por onde começar' },
        { kind: 'list', items: [
          'Faça a partida de treino: uma competição pequena, guiada e descartável. Nada dela vai para a sua conta.',
          'Jogue sua primeira competição solo na dificuldade Bronze.',
          'Só depois entre numa sala online. Lá o relógio não espera ninguém.',
        ] },
        { kind: 'tip', text: 'Sem conta você joga solo do mesmo jeito. As áreas da conta aparecem com cadeado e abrem quando você cria a sua.' },
      ],
      fontes: ['docs/VISAO_GERAL_DO_JOGO.md', 'shared/game/competition.ts', 'client/src/App.tsx'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
      practice: { label: 'Fazer a partida de treino', target: 'tutorial' },
    },
    {
      id: 'inicio',
      number: num('inicio'),
      title: 'A tela inicial',
      lead: 'De onde tudo parte: jogar, eventos, atalhos e as abas da conta.',
      blocks: [
        { kind: 'figure', figure: 'screen-home' },
        { kind: 'p', text: 'A tela inicial é a base. Daqui você começa uma campanha, abre os eventos e chega a todas as áreas da conta. Quem ainda não tem conta vê as mesmas áreas com um cadeado e, ao tocar, escolhe entre criar a conta ou continuar sem ela.' },
        { kind: 'h', text: 'Jogar' },
        { kind: 'list', items: [
          'Jogar solo: começa uma campanha contra bots.',
          'Continuar e Nova campanha: com uma campanha salva, o botão principal vira Continuar. Nova campanha começa outra e pede confirmação antes de apagar a salva.',
          `Jogar multiplayer: abre o lobby das salas online (${cap('online')}).`,
        ] },
        { kind: 'h', text: 'O que há ao redor' },
        { kind: 'items', items: [
          { icon: 'object:trofeu', title: 'Evento principal e Mini-eventos', text: 'Campanhas por tempo limitado, com objetivos e prêmios. Um é o destaque do momento, os outros são menores.' },
          { icon: 'object:missoes', title: 'Temporada', text: 'A faixa do topo mostra a temporada em andamento, quantos dias faltam, a sua posição e os seus pontos.' },
          { icon: 'object:trofeu', title: 'Conquistas e Histórico', text: 'Os marcos que você alcançou e as competições que já jogou.' },
          { icon: 'object:presente', title: 'Recompensa diária', text: 'Um pacote por dia, no atalho do lado. Depois de resgatada, volta no dia seguinte.' },
          { icon: 'object:bau', title: 'Inventário', text: 'Onde ficam os pacotes e itens que você ganhou e ainda não abriu.' },
          { icon: 'object:historico', title: 'Novidades', text: 'O que mudou em cada versão do jogo, com os destaques de cada uma.' },
          { icon: 'object:estadio', title: 'Como jogar', text: 'Este guia. Fica sempre à mão, com ou sem conta.' },
        ] },
        { kind: 'p', text: `A barra de baixo leva às áreas da conta: Loja, Álbum, Início, Rankings e Social. Elas são explicadas no ${cap('sua-conta')}.` },
        { kind: 'h', text: 'No computador' },
        { kind: 'list', items: [
          'A barra de cima leva a Início, Loja, Inventário, Rankings e Social.',
          'Em telas largas (1280 px ou mais), o Início tem o escudo do time no centro do campo, o título da campanha e o botão de jogar logo abaixo, e os destinos nas duas laterais, como no celular. Em telas médias, eles viram cartões embaixo do botão de jogar.',
          'Cada destino das laterais mostra a sua tecla de atalho: A Álbum, C Conquistas, H Histórico, V Novidades, D Recompensa diária, I Inventário, R Rankings e G Como jogar. T abre a Temporada, E o evento principal e M os mini-eventos.',
          'Enter continua a campanha salva (ou joga solo, se não houver) e N começa uma nova campanha (ou o multiplayer, se não houver). As teclas não funcionam com um diálogo aberto.',
        ] },
      ],
      fontes: ['client/src/components/home/HomeMobile.tsx', 'client/src/components/home/HomeDesktop.tsx', 'client/src/components/account/AccountTabBar.tsx', 'client/src/pages/MenuPage.tsx', 'client/src/components/account/AccountGate.tsx'],
      revision: REVISION + 3,
      revisedOn: '2026-11-16',
      practice: { label: 'Fazer a partida de treino', target: 'tutorial' },
    },
    {
      id: 'comecar',
      number: num('comecar'),
      title: 'Começar uma competição',
      lead: 'O formato e a dificuldade definem o tamanho da disputa e a força dos adversários.',
      blocks: [
        { kind: 'p', text: `A conta joga o formato padrão: ${format.teamCount} times, ${format.leagueRounds} rodadas de liga e os ${format.qualifiedTeams} melhores avançam para o mata-mata. Na liga, cada time enfrenta ${format.leagueRounds} adversários, não todos os outros. Sem conta você também pode escolher outros formatos, a partir de ${MIN_COMPETITION_TEAMS} times, numa tela antes da dificuldade.` },
        { kind: 'figure', figure: 'screen-difficulty' },
        { kind: 'p', text: `Há ${RANKED_DIFFICULTY_IDS.length} dificuldades (${DIFFICULTY_LABELS.join(', ')}). Os bots ficam mais fortes a cada fase da competição, e níveis mais altos pontuam mais no ranking e rendem recompensas melhores.` },
        { kind: 'h', text: 'A ordem das telas' },
        { kind: 'list', items: [
          'Formato (só sem conta), Dificuldade, Escudo e nome, Treinador e Formação.',
          'O gramado, as reações e a tela de gol que valem na competição são os que você equipou antes, no Inventário, aba Cosméticos (no celular, pelo atalho Inventário do Início).',
          'Cada tela tem Voltar embaixo e um botão com o nome do próximo passo. Você pode voltar e mudar antes do draft.',
          'Depois da Formação, o botão Iniciar draft começa a escolha das cartas.',
        ] },
        { kind: 'tip', text: 'Comece pela Bronze para conhecer o jogo. A tela mostra a força dos bots e as recompensas de cada nível antes de você escolher.' },
      ],
      fontes: ['shared/game/competition.ts', 'shared/game/competitionRanking.ts', 'shared/game/engine/difficultyCurve.ts', 'client/src/pages/TournamentFormatPage.tsx', 'client/src/pages/SetupPage.tsx', 'client/src/components/game/difficulty/DifficultyPicker.tsx', 'client/src/components/inventory/CosmeticsInventory.tsx'],
      revision: REVISION + 3,
      revisedOn: '2026-11-16',
    },
    {
      id: 'identidade',
      number: num('identidade'),
      title: 'Escudo, treinador e formação',
      lead: 'A identidade do time, quem comanda e como ele se posiciona em campo.',
      blocks: [
        { kind: 'figure', figure: 'screen-crest' },
        { kind: 'p', text: 'O nome e o escudo aparecem nas tabelas, no mata-mata e no histórico. O escudo é opcional: sem ele, o time usa as iniciais. É nesta tela que você digita o nome do time.' },
        { kind: 'figure', figure: 'screen-coach' },
        { kind: 'p', text: 'Cada treinador dá um bônus base para todas as partidas, tem uma habilidade de jogo e uma filosofia. A filosofia abre uma árvore (Filosofia de Jogo) que você evolui durante a competição. Cada um prefere uma formação, e o jogo mostra qual.' },
        { kind: 'figure', figure: 'screen-formation' },
        { kind: 'p', text: 'A formação define as 11 vagas e a posição de cada uma. Cada formação tem um perfil de controle, ataque e defesa, e uma lista do que ela vence e do que a vence. Se você usar a formação preferida do treinador, o time ganha química.' },
        { kind: 'tip', text: 'Você pode trocar de treinador e de formação durante a competição, na aba Clube. Não precisa acertar de primeira.' },
      ],
      fontes: ['shared/game/coachMastery.ts', 'shared/game/gameData.ts', 'client/src/pages/CrestPage.tsx', 'client/src/pages/CoachPage.tsx', 'client/src/pages/FormationPage.tsx'],
      revision: REVISION,
      revisedOn: DAY,
    },
    {
      id: 'draft',
      number: num('draft'),
      title: 'Draft',
      lead: `A cada vez, você escolhe uma entre ${DRAFT_OPTIONS_COUNT} cartas. Raridade, posição e Geral guiam a escolha.`,
      blocks: [
        { kind: 'figure', figure: 'screen-draft' },
        { kind: 'p', text: `O draft monta o seu elenco. São 13 escolhas: 11 titulares e 2 reservas. A cada uma aparecem ${DRAFT_OPTIONS_COUNT} cartas e você leva uma. As demais reservas vêm depois, de reforços, pacotes e do Caça-talentos.` },
        { kind: 'h', text: 'O relógio e as novas opções' },
        { kind: 'list', items: [
          `Cada escolha tem ${DRAFT_TURN_SECONDS} segundos. Se o tempo acabar, o jogo escolhe a primeira opção por você, no solo e no online.`,
          'Novas opções: você pode pedir outras cartas no lugar das que apareceram. É um número limitado por draft, e o botão mostra quantas restam.',
          'No computador (1280 px ou mais), as cartas aparecem todas de uma vez e o seu time fica numa coluna ao lado. As teclas 1 a 6 escolhem a carta, e apertar a mesma tecla de novo (ou Enter) confirma. Esc devolve a escolha.',
          `No online, depois de cada escolha a mesa vê a carta por ${DRAFT_REVEAL_SECONDS} segundos antes de o relógio seguinte começar.`,
        ] },
        { kind: 'h', text: 'Lendo uma carta' },
        { kind: 'figure', figure: 'draft' },
        { kind: 'list', items: [
          'Geral: o número grande no canto da carta. Quanto maior, melhor o jogador.',
          'Posição: precisa combinar com a vaga da formação. Fora de posição o jogador rende bem menos.',
          `Variante: ${pct(DRAFT_VARIANT_CHANCE)} das cartas chegam com uma característica especial, o medalhão no canto. Estão explicadas no ${cap('caracteristicas')}.`,
        ] },
        { kind: 'figure', figure: 'rarity' },
        { kind: 'tip', text: 'Olhe a vaga que falta antes de olhar o Geral. Uma carta menor na posição certa costuma render mais do que uma estrela fora dela. A aba "Meu time" mostra como o elenco está ficando.' },
      ],
      fontes: ['shared/game/engine/draft.ts', 'shared/const.ts', 'client/src/pages/DraftPage.tsx', 'client/src/components/game/draft/DraftBoardMobile.tsx', 'client/src/components/game/draft/DraftBoardDesktop.tsx'],
      revision: REVISION + 3,
      revisedOn: '2026-11-16',
    },
    {
      id: 'elenco-e-quimica',
      number: num('elenco-e-quimica'),
      title: 'Elenco e química',
      lead: 'A revisão do elenco: posição certa, química entre os titulares, banco e funções.',
      blocks: [
        { kind: 'p', text: 'Terminado o draft, a Revisão do elenco mostra o time montado. É a mesma tela do Clube que você usa durante a competição. Daqui você confere a escalação, escolhe tática e funções e começa a competição com Iniciar competição.' },
        { kind: 'figure', figure: 'squad' },
        { kind: 'h', text: 'Posição' },
        { kind: 'p', text: `Cada titular precisa estar numa vaga da sua posição. Fora dela, o jogador perde cerca de 15% dos atributos e a química individual dele zera. Algumas cartas têm posições secundárias e nelas perdem só ${Math.round((1 - SECONDARY_STAT_MULT) * 100)}%.` },
        { kind: 'h', text: 'Química' },
        { kind: 'list', items: [
          'Cada titular soma pontos com os colegas: mesmo clube vale mais que mesma nação, e mesma nação vale mais que mesmo país de clube. Conta só o vínculo mais forte de cada dupla.',
          'A soma dos titulares vira a química do time, que tem faixas. Quanto mais alta a faixa, maior o bônus nos atributos de todo o time.',
          'A formação preferida do treinador e algumas características somam à química do time.',
        ] },
        { kind: 'h', text: 'Ficha do jogador' },
        { kind: 'p', text: 'Toque num jogador do campo ou do banco para abrir a ficha dele. Ela mostra o Geral efetivo e os seis atributos, com o bônus ou a perda de cada um (toque num atributo para ver de onde vem). Mostra também a química individual, as posições em que ele joga e a troca por outro jogador. Quando o jogador já atuou, é na ficha que você gasta os pontos de evolução.' },
        { kind: 'h', text: 'Banco e trocas' },
        { kind: 'list', items: [
          `Reservas: o elenco comporta até ${MAX_RESERVE_PLAYERS}. Elas cobrem lesões, cartões e suspensões, e algumas características só funcionam no banco.`,
          'Trocar: no toque, segure a reserva e escolha no campo quem sai. No computador, arraste a reserva sobre o titular.',
          `Evoluir: nesta tela você também gasta os pontos de evolução dos jogadores (${cap('melhorar-o-time')}).`,
        ] },
        { kind: 'items', heading: 'Funções de jogo', items: [
          { icon: 'role:captain', title: 'Capitão', text: `Dá +${CAPTAIN_BOOST} no melhor atributo dele a todo o time.` },
          { icon: 'role:penalty', title: 'Pênalti', text: 'Quem cobra os pênaltis da partida e das disputas, com um bônus de compostura.' },
          { icon: 'role:freeKick', title: 'Falta', text: 'Quem cobra as faltas diretas.' },
        ] },
        { kind: 'h', text: 'Tática e plano de jogo' },
        { kind: 'p', text: `A tática do time e o plano de jogo também se escolhem aqui e na aba Clube, antes da rodada (${cap('a-partida')}).` },
        { kind: 'tip', text: 'Se um titular fica indisponível e não há reserva que sirva, a rodada fica bloqueada até você ajustar a escalação. Nesse caso você pode contratar de graça uma carta prata ou bronze entre até 4 opções.' },
      ],
      fontes: ['shared/game/engine/chemistry.ts', 'shared/game/engine/attributes.ts', 'shared/game/engine/strength.ts', 'shared/game/engine/teamModel.ts', 'client/src/pages/SquadReviewPage.tsx', 'client/src/components/game/SquadEditor.tsx'],
      revision: REVISION,
      revisedOn: DAY,
    },
    {
      id: 'caracteristicas',
      number: num('caracteristicas'),
      title: 'Características especiais',
      lead: 'Uma marca na carta que muda o jogador, o time ou a economia da competição.',
      blocks: [
        { kind: 'p', text: `${pct(DRAFT_VARIANT_CHANCE)} das cartas do draft chegam com uma característica especial. Ela aparece como um medalhão na carta e vale enquanto o jogador estiver no seu elenco. Hoje há ${DRAFT_VARIANT_POOL.length} diferentes, e nenhuma é obrigatória para vencer.` },
        { kind: 'list', items: [
          'Do jogador: melhora só aquele jogador, como o Coringa, que ignora a penalidade de jogar fora de posição.',
          'Do time: melhora o time inteiro, como o Ídolo, o 12º Homem e o Noé. Costuma depender de quem está titular, no banco ou de onde os colegas vêm.',
          'Da economia: muda os créditos, como o Magnata.',
          'De risco: dá uma vantagem e cobra um preço, como o Frágil, que se machuca mais, e o Pipoqueiro, que cresce na liga e cai no mata-mata.',
        ] },
        { kind: 'h', text: 'Alguns exemplos' },
        { kind: 'traits', keys: ['coringa', 'idolo', 'decimoHomem', 'noe', 'capitaoNato', 'magnata'] },
        { kind: 'p', text: 'Para ler a descrição completa de qualquer característica, toque na carta. O texto é sempre o do jogo, com os números atuais.' },
        { kind: 'tip', text: `Na loja da competição você pode remover a característica de um jogador para aplicar outra, e o Turbinar deixa você escolher uma entre todas e aplicar a um jogador (${cap('melhorar-o-time')}).` },
      ],
      fontes: ['shared/game/engine/draft.ts', 'shared/game/traitBalance.ts', 'shared/game/shop.ts', 'client/src/components/game/PlayerCard.tsx'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
    },
    {
      id: 'a-partida',
      number: num('a-partida'),
      title: 'A partida',
      lead: 'Escolha a tática e o plano de jogo no Clube, e acompanhe a transmissão minuto a minuto.',
      blocks: [
        { kind: 'p', text: 'Cada rodada tem uma partida do seu time. Ela segue quatro momentos: você prepara o time, a transmissão roda, o plano de jogo reage por você e, no apito final, o resultado alimenta tudo o que vem depois.' },
        { kind: 'h', text: '1. Antes do apito: a tática' },
        { kind: 'p', text: 'A tática é o estilo de jogo do time. Ela muda quantas chances o time cria, o perigo de cada uma e o espaço que ele deixa atrás. Não existe uma melhor para tudo: vale a que combina com o seu elenco e com o momento do jogo. Você escolhe em Clube, no botão Tática do time, ou na Revisão do elenco.' },
        { kind: 'figure', figure: 'match' },
        { kind: 'items', heading: 'O que cada uma faz', items: TACTICS.map(tactic => ({ icon: `tactic:${tactic.id}`, title: tactic.name, text: `${tactic.desc} (${tactic.short})` })) },
        { kind: 'tip', text: `A tática trabalha junto com a formação (${cap('identidade')}). Uma formação com vantagem contra a do adversário reforça o efeito, e o projeto Núcleo de Análise (${cap('melhorar-o-time')}) reforça os dois.` },
        { kind: 'h', text: '2. O plano de jogo' },
        { kind: 'p', text: `O plano de jogo muda a tática sozinho, no momento certo, porque durante a partida você só assiste. Também fica em Clube. Você programa até ${MAX_MATCH_TRIGGERS} gatilhos, e cada um tem uma condição, um momento e a tática para a qual o time troca.` },
        { kind: 'list', items: [
          'Quando: perdendo, empatando, vencendo, quando você levar um cartão vermelho ou quando o adversário levar.',
          `Diferença: nos casos de placar, de 1 a ${MATCH_TRIGGER_GOAL_MARGINS[MATCH_TRIGGER_GOAL_MARGINS.length - 1]} gols ou mais.`,
          `A partir de: um minuto entre ${MATCH_TRIGGER_MINUTES[0]}' e ${MATCH_TRIGGER_MINUTES[MATCH_TRIGGER_MINUTES.length - 1]}'.`,
          'Trocar para: qualquer uma das seis táticas.',
        ] },
        { kind: 'tip', text: 'Um plano comum: se estiver perdendo por 1 gol a partir dos 65 minutos, trocar para Tudo pro Ataque. Se estiver vencendo, trocar para Defensivo.' },
        { kind: 'h', text: '3. A transmissão' },
        { kind: 'figure', figure: 'screen-match' },
        { kind: 'p', text: 'No topo ficam o placar e o minuto. O campo mostra as jogadas ao vivo e logo abaixo a narração conta o lance. A lista de lances guarda o que aconteceu, minuto a minuto, e há estatísticas ao vivo. No solo, embaixo ficam Pausar e Pular. Ao fim, Concluir leva de volta à competição.' },
        { kind: 'list', items: [
          'Chances: um atacante enfrenta a defesa e depois o goleiro. Os atributos e as características decidem o resultado.',
          `Faltas e cartões: ${YELLOW_ACCUM_THRESHOLD} amarelos acumulados valem 1 jogo de suspensão, e o vermelho tira o jogador da partida e do jogo seguinte.`,
          `Lesões: acontecem ao longo do jogo, mais em jogadores de físico baixo. O lesionado perde ${Math.round(INJURY_DEBUFF * 100)}% dos atributos no resto da partida e fica fora de alguns jogos.`,
          'Escanteios e pênaltis: viram lances próprios.',
          'Lances épicos: jogadas raras, como uma bicicleta ou um gol do meio-campo, que aparecem com destaque.',
          'Mata-mata empatado no agregado: vai à prorrogação e, se continuar empatado, à disputa de pênaltis.',
        ] },
        { kind: 'h', text: 'Titular indisponível' },
        { kind: 'p', text: 'Lesão, suspensão e cartão vermelho tiram um titular da rodada seguinte. O banco cobre quem tem a mesma posição. Se não há reserva para a posição, a rodada fica bloqueada e abre a Contratação emergencial: você escolhe de graça uma entre quatro cartas prata ou bronze, ela entra como titular e o indisponível vai para o banco.' },
        { kind: 'h', text: '4. Depois do apito' },
        { kind: 'p', text: `O resultado vira créditos para gastar (${cap('melhorar-o-time')}), pontos na tabela, notas para cada jogador e evolução para quem atuou. Cartões e lesões já valem para a rodada seguinte, então olhe o elenco antes de jogar de novo.` },
        { kind: 'tip', text: 'No solo você pode pausar e pular a partida. No online a transmissão é a mesma para todos e não pausa.' },
      ],
      fontes: ['shared/game/engine/matchSim.ts', 'shared/game/engine/teamModel.ts', 'shared/game/gameEngine.ts', 'shared/game/gameData.ts', 'shared/game/discipline.ts', 'client/src/pages/MatchSimPage.tsx', 'client/src/components/game/MatchPlanSelector.tsx'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
    },
    {
      id: 'entre-as-rodadas',
      number: num('entre-as-rodadas'),
      title: 'Entre as rodadas',
      lead: 'A tela da competição: a rodada, a tabela, o clube, o mercado, as estatísticas, os palpites e as missões.',
      blocks: [
        { kind: 'figure', figure: 'screen-round' },
        { kind: 'p', text: `Entre uma partida e outra você fica na tela da competição. Cada partida rende créditos: ${points.win} pela vitória, ${points.draw} pelo empate e ${points.loss} pela derrota, mais saldo de gols e jogo sem sofrer gol. Os créditos servem para melhorar o time (${cap('melhorar-o-time')}). As cinco abas de baixo levam a cada parte. No computador elas ficam no alto da rodada, com outros nomes: Classificação (Tabela), Meu clube (Clube), Loja e Mercado.` },
        { kind: 'items', heading: 'As abas da competição', items: [
          { icon: 'object:estadio', title: 'Rodada', text: 'O seu jogo, os outros jogos, o botão de palpite de cada um e o Mural de missões. No alto ficam Rodada e Histórico. Daqui você joga a rodada. No mata-mata a aba se chama Confrontos.' },
          { icon: 'object:podio', title: 'Tabela', text: 'A classificação da fase de liga. No mata-mata, vira a Chave.' },
          { icon: 'object:jogadores', title: 'Clube', text: 'O elenco, a tática, o plano de jogo, as funções e os projetos do clube.' },
          { icon: 'object:loja', title: 'Mercado', text: 'A loja da competição e a venda de jogadores. No online, também anúncios e trocas entre os jogadores da sala.' },
          { icon: 'object:historico', title: 'Estatísticas', text: 'Gols, assistências, nota média, goleiros, desarmes e disciplina, do seu elenco ou de todos.' },
        ] },
        { kind: 'h', text: 'Histórico' },
        { kind: 'p', text: 'Na aba Rodada, o Histórico lista os jogos já disputados. Meus jogos mostra as suas partidas e Todos os jogos, as de todos os times. Toque num jogo para abrir os detalhes dele. Enquanto nenhum jogo foi disputado a lista fica vazia.' },
        { kind: 'h', text: 'Palpites' },
        { kind: 'p', text: `Em cada jogo da rodada você monta um bilhete com até ${BET_BUILDER_MAX_SELECTIONS} palpites, como placar, resultado, ambas marcam, total de gols e de cartões. Mais palpites pagam mais e arriscam mais. Acertando, o prêmio entra nos créditos. Errando, o valor se perde. O teto por rodada é de ${FIXED_BET_ROUND_CAP} créditos, e o projeto Central de Palpites melhora os retornos. Só dá para apostar antes de o jogo ser disputado.` },
        { kind: 'h', text: 'Missões' },
        { kind: 'p', text: `O Mural de missões sorteia metas a cada rodada. Cada uma tem um objetivo, um prazo e um prêmio em créditos. Até ${MAX_ACTIVE_MISSIONS} ficam ativas ao mesmo tempo. Uma missão concluída paga o prêmio. Uma expirada não paga e a vaga volta para o mural.` },
        { kind: 'tip', text: 'Créditos não são moedas. Créditos só existem dentro da competição. Moedas são da sua conta.' },
      ],
      fontes: ['shared/game/competition.ts', 'shared/game/bets.ts', 'shared/game/missions.ts', 'client/src/pages/LeaguePage.tsx', 'client/src/components/game/MatchDetailsModal.tsx'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
    },
    {
      id: 'melhorar-o-time',
      number: num('melhorar-o-time'),
      title: 'Melhorar o time',
      lead: 'Com créditos e pontos da competição: reforços, loja, venda de jogadores, evolução, projetos e filosofia.',
      blocks: [
        { kind: 'p', text: 'Tudo aqui vale só dentro da competição e se perde quando ela acaba. Os créditos vêm das partidas (capítulo anterior). Os pontos de filosofia e a evolução vêm de jogar.' },
        { kind: 'h', text: 'Reforços' },
        { kind: 'p', text: `No formato padrão, depois de cada rodada da liga e a cada fase do mata-mata aparece uma oferta de ${DEFAULT_REWARDS_CONFIG.reinforcementOptions} jogadores para você escolher um. É a forma mais barata de melhorar o elenco, porque não gasta créditos. Dá para pular a oferta.` },
        { kind: 'h', text: 'Loja da competição (aba Mercado)' },
        { kind: 'items', items: [
          { icon: 'shop:playerPacks', title: 'Pacotes de jogador', text: `De ${packs.bronze} créditos (Bronze) a ${packs.immortal} (Imortal). Dá para refazer o sorteio por ${SHOP_COSTS.playerPackReroll}. Na revelação, "Adicionar e abrir outro" guarda a carta e abre mais um da mesma raridade, e "Adicionar ao banco" volta para a lista de pacotes.` },
          { icon: 'shop:uniqueChoice', title: 'Escolher Única', text: `${SHOP_COSTS.uniqueCard} créditos. Você escolhe uma entre 4 cartas Únicas.` },
          { icon: 'shop:turbinar', title: 'Turbinar carta', text: `${SHOP_COSTS.turbinar} créditos. Você escolhe uma característica especial e a aplica a um jogador.` },
          { icon: 'shop:removeVariant', title: 'Remover característica', text: `${SHOP_COSTS.removeVariant} créditos. Libera o jogador para receber outra.` },
          { icon: 'shop:scout', title: 'Caça-talentos', text: `${SHOP_COSTS.scout} créditos. Você escolhe uma posição e contrata 1 de até 4 jogadores de Geral ${SCOUT_MIN_OVERALL} ou mais.` },
          { icon: 'shop:coach', title: 'Trocar treinador', text: `${SHOP_COSTS.changeCoach} créditos.` },
        ] },
        { kind: 'h', text: 'Vender jogadores (aba Mercado)' },
        { kind: 'p', text: `Ao lado da Loja, a aba Vender jogadores lista as suas reservas. Marque as que quiser: o valor aparece em cada carta e o total no topo. Os créditos entram na hora. Vender abre espaço, porque o elenco comporta até ${MAX_RESERVE_PLAYERS} reservas.` },
        { kind: 'h', text: 'Evolução' },
        { kind: 'list', items: [
          `Níveis: um jogador sobe de nível com ${evolveGames.join(', ')} jogos, e cada nível dá ${EVOLVE_POINTS} pontos para distribuir nos atributos. Isso se faz na ficha do jogador, no Clube.`,
          `Especialização: no nível ${SPECIALIZATION_LEVEL}, só para Imortais, custa ${SPECIALIZATION_UNLOCK_COST} créditos e dá +${SPECIALIZATION_POINTS} em dois atributos de uma área.`,
        ] },
        { kind: 'h', text: 'Projetos do clube (aba Clube, Projetos)' },
        { kind: 'items', heading: `${CLUB_PROJECT_LEVELS} níveis, de ${upgrade[2]} a ${upgrade[5]} créditos por nível`, items: [
          { icon: 'project:recruitment', title: 'Centro de Recrutamento', text: 'Mais opções e ofertas melhores depois das partidas.' },
          { icon: 'project:medical', title: 'Departamento Médico', text: 'Recupera lesionados e reduz o impacto das ausências.' },
          { icon: 'project:training', title: 'Centro de Treinamento', text: 'Treinos permanentes mais eficientes.' },
          { icon: 'project:stadium', title: 'Estádio', text: 'Mais força nos jogos em casa.' },
          { icon: 'project:supporters', title: 'Torcida', text: 'Mais créditos conforme o mando da partida.' },
          { icon: 'project:analysis', title: 'Núcleo de Análise', text: 'Reforça a vantagem da formação e os bônus da tática.' },
          { icon: 'project:betting', title: 'Central de Palpites', text: 'Melhora os retornos das apostas.' },
          { icon: 'project:missions', title: 'Missões', text: 'Melhora o mural de missões.' },
        ] },
        { kind: 'h', text: 'Filosofia de Jogo' },
        { kind: 'p', text: `Cada treinador abre uma árvore de melhorias dentro da competição. Você ganha pontos de filosofia jogando: ${PHILOSOPHY_POINTS.match} por partida e ${PHILOSOPHY_POINTS.win} por vitória, ajustados ao tamanho da competição. Os pontos se gastam na árvore, em Clube, no botão Ver árvore.` },
        { kind: 'list', items: [
          `Princípios: cada pilar tem 3 em sequência, de ${PRINCIPLE_COSTS[0]} a ${PRINCIPLE_COSTS[2]} pontos. Cada um é a versão melhorada de uma característica especial que as cartas já têm.`,
          `Conexões: custam ${CONNECTION_COST} pontos e ligam dois pilares. Exigem o primeiro princípio dos dois.`,
          `Doutrina: custa ${DOCTRINE_COST} pontos e é o ápice da árvore. Exige duas conexões.`,
          'Assinatura: cada treinador tem a sua, e ela liga quando ele evolui para Prime.',
          `Refazer: você pode resetar a árvore do treinador atual por ${MASTERY_RESET_COST} créditos e recuperar os pontos gastos.`,
        ] },
        { kind: 'tip', text: 'Comece pelos reforços, que são de graça. Guarde os créditos para o que mais falta no seu time, em vez de gastar em tudo.' },
      ],
      fontes: ['shared/game/shop.ts', 'shared/game/clubProjects.ts', 'shared/game/market.ts', 'shared/game/coachMastery.ts', 'shared/game/engine/attributes.ts', 'client/src/components/game/ShopTab.tsx', 'client/src/pages/LeaguePage.tsx'],
      revision: REVISION + 3,
      revisedOn: '2026-11-15',
    },
    {
      id: 'mata-mata-e-relatorio',
      number: num('mata-mata-e-relatorio'),
      title: 'Mata-mata e relatório',
      lead: 'Chaveamento, ida e volta e o que fica salvo quando a competição termina.',
      blocks: [
        { kind: 'figure', figure: 'screen-bracket' },
        { kind: 'p', text: `Terminada a liga, os ${format.qualifiedTeams} melhores seguem para o mata-mata. Os 8 primeiros vão direto às oitavas de final. Do 9º ao ${format.qualifiedTeams}º, jogam antes um playoff de ida e volta. Os confrontos têm ida e volta e a final é num só jogo.` },
        { kind: 'list', items: [
          'Confrontos: o seu jogo da fase e os outros, com palpites e missões, como na liga. A aba Chave mostra o caminho até a final.',
          'Reforços: a cada fase você recebe uma nova oferta de jogadores.',
          'Empate no agregado: vai à prorrogação e depois aos pênaltis.',
        ] },
        { kind: 'tip', text: 'A partida de treino é só a liga, curta. O mata-mata você conhece aqui e na primeira competição de verdade.' },
        { kind: 'h', text: 'O relatório' },
        { kind: 'p', text: 'Ao fim da campanha, o relatório mostra o resultado (campeão ou campanha encerrada). Ele tem quatro abas: Resumo, Classificação (ou Chaveamento, se o formato for só mata-mata), Histórico e Estatísticas. No Resumo aparecem os destaques, como o artilheiro, a melhor nota média e o rei das assistências. Voltar ao início fecha a competição.' },
        { kind: 'tip', text: 'Na conta, é neste momento que a campanha vai para o seu histórico. Ranking, conquistas, missões de temporada e eventos contam a partir dela.' },
      ],
      fontes: ['shared/game/engine/tournament.ts', 'shared/game/competitionRanking.ts', 'client/src/components/game/BracketTab.tsx', 'client/src/pages/ReportPage.tsx'],
      revision: REVISION,
      revisedOn: DAY,
    },
    {
      id: 'sua-conta',
      number: num('sua-conta'),
      title: 'A sua conta',
      lead: 'O que fica salvo: moedas, Inventário, Cosméticos e as áreas da conta.',
      blocks: [
        { kind: 'figure', figure: 'wallet' },
        { kind: 'p', text: `A conta guarda o que vale para sempre. Moedas são da conta: você as ganha ao concluir competições e gasta na Loja. De sexta a domingo elas valem ×${WEEKEND_COMPETITION_COIN_MULTIPLIER}, e valem mais nas dificuldades altas e nas fases avançadas. Créditos são da competição e acabam com ela. São coisas diferentes e não se misturam.` },
        { kind: 'items', heading: 'As áreas da conta', items: [
          { icon: 'object:loja', title: 'Loja', text: `Três abas: Pacotes de cartas, Banners e Cosméticos. Pagas com moedas, e o que você compra vai para o Inventário (${cap('album-e-pacotes')}).` },
          { icon: 'object:cartas', title: 'Álbum', text: `A coleção de cartas, por clube. Cada cópia a mais sobe o nível da carta (${cap('album-e-pacotes')}).` },
          { icon: 'object:bau', title: 'Inventário', text: 'Três abas: Pacotes (para abrir), Itens e Cosméticos. É na aba Cosméticos que você equipa o gramado, as reações e a tela de gol que valem nas suas competições.' },
          { icon: 'object:podio', title: 'Rankings', text: `Pontos por dificuldade e por fase, recordes e o ranking da temporada (${cap('rankings-e-social')}).` },
          { icon: 'object:jogadores', title: 'Social', text: `Amigos, conversas, troca de cartas e convites para salas (${cap('rankings-e-social')}).` },
        ] },
        { kind: 'h', text: 'No celular e no computador' },
        { kind: 'list', items: [
          'Celular: a barra de baixo leva a Loja, Álbum, Início, Rankings e Social. O Inventário fica nos atalhos do Início.',
          'Computador: a barra de cima leva a Início, Loja, Inventário, Rankings e Social. O Álbum abre pelo cartão Álbum do Início.',
          `Eventos, Temporada, Recompensa diária, Conquistas e Histórico ficam no Início (${cap('eventos-e-temporada')}).`,
        ] },
        { kind: 'h', text: 'Cosméticos' },
        { kind: 'list', items: [
          'Do perfil: avatar, moldura, capa e estilo de nome. Aparecem para os seus amigos e nos rankings.',
          'Da competição: gramado, reações e tela de gol. Mudam o visual da sua partida, não a força do time.',
          'Comprar: Loja, aba Cosméticos. Equipar: Inventário, aba Cosméticos.',
          `Na competição vale o que estiver equipado quando você começa. Não há mais uma tela de gramado no meio do começo (${cap('comecar')}).`,
        ] },
        { kind: 'tip', text: 'O servidor calcula tudo isso a partir do que fica salvo no relatório de cada competição. Por isso a partida de treino, que é descartável, nunca entra nessas contas.' },
      ],
      fontes: ['shared/game/album.ts', 'shared/game/competitionRanking.ts', 'client/src/components/account/AccountTabBar.tsx', 'client/src/pages/StorePage.tsx', 'client/src/pages/InventoryPage.tsx', 'client/src/components/inventory/CosmeticsInventory.tsx', 'client/src/pages/AccountPage.tsx'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
      practice: { label: 'Abrir a Loja', target: 'store' },
    },
    {
      id: 'album-e-pacotes',
      number: num('album-e-pacotes'),
      title: 'Álbum e pacotes',
      lead: 'A coleção de cartas, de onde vêm as figurinhas e como cada carta evolui.',
      blocks: [
        { kind: 'p', text: 'O Álbum é a sua coleção. Ele tem uma página por clube e uma vaga para cada carta. Clubes com poucas cartas dividem uma página por região. A vaga fica vazia até a carta sair num pacote, e depois mostra a carta com o nível dela.' },
        { kind: 'h', text: 'Níveis das cartas' },
        { kind: 'p', text: `Cada cópia repetida que você aplica sobe o nível da carta, de 1 a ${MAX_ALBUM_LEVEL} estrelas. Os níveis pedem ${LEVEL_COPIES.join(', ')} cópias no total. O nível vira bônus nas suas competições e aparece no draft e no Meu time.` },
        { kind: 'list', items: [
          'Minhas cartas: todas ou só as repetidas. Em cada repetida você escolhe entre aplicar (sobe o nível) e vender (rende moedas).',
          'Páginas: o progresso de cada clube. Fechar um time dá recompensa.',
          'Catálogo: todas as cartas do jogo e como se obtém cada uma, incluindo as Únicas.',
        ] },
        { kind: 'h', text: 'De onde vêm as figurinhas' },
        { kind: 'list', items: [
          `Pacote: ${PACK_SIZE} cartas. Há cinco níveis, de Bronze a Imortal, e quanto maior o nível, maior a chance de raridades altas.`,
          `Envelope: ${ENVELOPE_SIZE} cartas, com as mesmas chances do pacote do mesmo nível.`,
          'Campeão: o título numa dificuldade dá um pacote dela, e o primeiro título em cada dificuldade rende mais um.',
          'Toda campanha concluída na conta dá um envelope da dificuldade jogada.',
          'A recompensa diária e os prêmios da temporada também dão pacotes.',
        ] },
        { kind: 'tip', text: 'Não existe raridade garantida num pacote. As chances de cada pacote aparecem na Loja, antes de você comprar.' },
        { kind: 'h', text: 'Abrir os pacotes' },
        { kind: 'p', text: 'Pacotes e envelopes ficam no Inventário, na aba Pacotes. Você abre na hora ou guarda para depois, e as cartas vão direto para o Álbum.' },
        { kind: 'h', text: 'Loja de moedas' },
        { kind: 'items', items: [
          { icon: 'pack:gold', title: 'Pacotes de cartas', text: `De ${SHOP_PACK_PRICE.bronze} moedas (Bronze) a ${SHOP_PACK_PRICE.immortal} (Imortal). São preços da conta, diferentes dos pacotes da loja da competição, que custam créditos (${cap('melhorar-o-time')}).` },
          { icon: 'object:cartas', title: 'Banners', text: `Sorteio de uma carta por vez, com uma carta em destaque. O banner diário custa ${DAILY_BANNER_PRICE} moedas e o Banner 2 custa ${BANNER_2_PRICE}. O medidor de garantia mostra quantos sorteios faltam. Banners sazonais aparecem só por um período.` },
          { icon: 'object:loja', title: 'Cosméticos', text: 'Molduras, capas, estilos de nome, gramados, reações e telas de gol. O que você compra vai para o Inventário.' },
        ] },
      ],
      fontes: ['shared/game/album.ts', 'shared/game/clubRewards.ts', 'client/src/pages/AlbumPage.tsx', 'client/src/pages/StorePage.tsx', 'client/src/pages/InventoryPage.tsx', 'docs/design/features/album.md'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
      practice: { label: 'Abrir o Álbum', target: 'album' },
    },
    {
      id: 'eventos-e-temporada',
      number: num('eventos-e-temporada'),
      title: 'Eventos, temporada e recompensa diária',
      lead: 'Metas por tempo limitado, a disputa de cada temporada e o pacote de todo dia.',
      blocks: [
        { kind: 'h', text: 'Eventos' },
        { kind: 'p', text: 'Eventos são campanhas por tempo limitado, com objetivos e prêmios. Contam as competições que você conclui na conta durante a janela, e o servidor entrega o prêmio. Cada evento diz quais competições valem (modo, dificuldade e concluir: parciais e abandonadas não contam). O evento principal é o destaque do momento: você junta uma moeda própria, como o Prestígio, jogando e gasta na loja do evento ou tenta uma carta exclusiva no banner dele. Os mini-eventos são menores.' },
        { kind: 'tip', text: 'Alguns mini-eventos pedem uma escolha entre prêmios. A escolha é definitiva.' },
        { kind: 'h', text: 'Temporada' },
        { kind: 'p', text: `Cada temporada dura cerca de 45 dias. A faixa do Início mostra quantos dias faltam, a sua posição e os seus pontos. No fim, o servidor paga os ${SEASON_PRIZE_POSITIONS} primeiros do ranking com moedas e pacotes. Nas temporadas com tema vêm também molduras e capas, e quem termina em 1º leva uma carta Única exclusiva.` },
        { kind: 'list', items: [
          'Prêmios: o que a temporada paga a cada posição.',
          'Passe e Missões: nas temporadas com passe, a trilha de níveis e as missões da temporada. Há uma trilha Premium paga. Sem passe, só a aba Prêmios aparece.',
          'Missões extras: quem tem a trilha Premium ganha 2 missões diárias e 1 semanal a mais, marcadas com "Premium", que dão XP para o passe como as outras.',
        ] },
        { kind: 'h', text: 'Recompensa diária' },
        { kind: 'p', text: 'Um pacote por dia, conforme o dia da semana: Bronze na segunda e na terça, Prata na quarta e na quinta, Ouro na sexta e no sábado, Lendário no domingo. O dia vira à meia-noite de São Paulo.' },
        { kind: 'list', items: [
          `Sequência: resgatar em dias seguidos aumenta a sequência, e o pacote vem em maior quantidade. São ${DAILY_STREAK_WEEK_MULTIPLIERS[0]} por dia na primeira semana, ${DAILY_STREAK_WEEK_MULTIPLIERS[1]} na segunda e na terceira, e ${DAILY_STREAK_WEEK_MULTIPLIERS[3]} a partir da quarta.`,
          `Folgas: a cada 7 dias de sequência você ganha uma folga e guarda até ${DAILY_STREAK_MAX_FREEZES}. Cada folga cobre um dia perdido.`,
        ] },
      ],
      fontes: ['shared/game/events.ts', 'shared/game/seasons.ts', 'shared/game/dailyRewards.ts', 'shared/game/dailyStreak.ts', 'client/src/pages/EventsPage.tsx', 'client/src/pages/SeasonPage.tsx'],
      revision: REVISION + 3,
      revisedOn: '2026-11-16',
      practice: { label: 'Abrir os eventos', target: 'events' },
    },
    {
      id: 'rankings-e-social',
      number: num('rankings-e-social'),
      title: 'Rankings, conquistas e social',
      lead: 'Como os pontos são contados e como jogar e trocar cartas com amigos.',
      blocks: [
        { kind: 'h', text: 'Rankings' },
        { kind: 'p', text: `Cada competição concluída vale pontos pela fase em que você terminou, de ${COMPETITION_RANKING_POINTS.leaguePhase} pontos (fase de liga) a ${COMPETITION_RANKING_POINTS.champion} (campeão) na dificuldade mais alta.` },
        { kind: 'list', items: [
          `Dificuldade: os pontos são uma parte desse total, de ${DIFFICULTY_POINT_WEIGHT_PERCENT.bronze}% na Bronze a ${DIFFICULTY_POINT_WEIGHT_PERCENT.immortal}% na Imortal. Um título na Bronze nunca vale mais que uma boa campanha na Imortal.`,
          'Ranking geral e Recordes: a tela de Rankings tem as duas abas. O ranking geral soma os pontos de todas as dificuldades na temporada, e dá para ver as temporadas anteriores.',
        ] },
        { kind: 'h', text: 'Conquistas e Histórico' },
        { kind: 'p', text: 'Conquistas são marcos permanentes. O Histórico lista as competições que você concluiu. Os dois vêm do relatório de cada competição, e a partida de treino nunca entra.' },
        { kind: 'list', items: [
          'Prêmios: cada nível de uma conquista dá um pacote do mesmo nível, que espera na aba Prêmios da tela de Conquistas até você resgatar, um por um ou todos de uma vez.',
          'A lista de prêmios filtra por Para resgatar ou Resgatados e por nível do pacote, e mostra 8 por página.',
        ] },
        { kind: 'h', text: 'Social' },
        { kind: 'list', items: [
          'Amigos: adicione pelo nome de usuário ou pelo link de convite. A lista mostra quem está disponível, ocupado ou offline.',
          'Conversas: as mensagens somem depois de 24 horas.',
          'Troca de cartas: com um amigo disponível, cada um põe suas cartas repetidas na mesa e aceita. Se nada mudar por 5 segundos depois dos dois aceitarem, a troca acontece. Cancelar antes cancela para os dois.',
          `Salas online: só amigos aceitos recebem convite (${cap('online')}).`,
        ] },
      ],
      fontes: ['shared/game/competitionRanking.ts', 'shared/game/social.ts', 'client/src/components/social/SocialPage.tsx', 'client/src/pages/AchievementsPage.tsx', 'docs/design/features/social.md'],
      revision: REVISION + 3,
      revisedOn: '2026-11-16',
      practice: { label: 'Ver a temporada', target: 'season' },
    },
    {
      id: 'online',
      number: num('online'),
      title: 'Jogar online',
      lead: 'Crie uma sala, convide amigos, monte o time junto e jogue com o relógio do servidor.',
      blocks: [
        { kind: 'p', text: `Em Jogar multiplayer, você cria uma sala com um código de 4 letras ou entra numa. Ela reúne até ${MAX_ONLINE_PLAYERS} jogadores, e os bots completam a tabela. O anfitrião escolhe o formato e a dificuldade para todos.` },
        { kind: 'h', text: 'Antes de começar' },
        { kind: 'list', items: [
          'Convidar amigos: só amigos aceitos recebem convite, e ele vale por alguns minutos.',
          'O anfitrião inicia a competição com pelo menos 2 jogadores e pode remover alguém da sala.',
          'Quem não está jogando pode assistir como espectador.',
        ] },
        { kind: 'h', text: 'Durante a competição' },
        { kind: 'list', items: [
          `Draft com relógio: ${DRAFT_TURN_SECONDS} segundos por escolha, e a sala espera todo mundo.`,
          'Na revisão do elenco, cada um confirma a escalação e a sala espera os demais.',
          'Antes de cada rodada, todos marcam Pronto. O anfitrião só joga a rodada quando todos estiverem prontos.',
          'As partidas são uma transmissão sincronizada. Não há pausa nem Pular.',
          'O servidor guarda estado, saldo e recompensas. Reconectar traz você de volta ao ponto em que estava.',
          'Mercado e trocas entre jogadores existem só aqui.',
        ] },
        { kind: 'figure', figure: 'screen-online' },
        { kind: 'tip', text: 'Faça a partida de treino e uma competição solo antes da primeira sala. No online não há como parar para pensar.' },
      ],
      fontes: ['shared/game/onlineReadiness.ts', 'shared/const.ts', 'server/handlers.ts', 'client/src/pages/MenuPage.tsx'],
      revision: REVISION + 2,
      revisedOn: '2026-11-15',
      practice: { label: 'Ir para o lobby online', target: 'lobby' },
    },
    {
      id: 'termos',
      number: num('termos'),
      title: 'Termos do jogo',
      lead: 'As palavras que aparecem em todas as telas, em três grupos.',
      blocks: [
        { kind: 'items', heading: 'Do jogo', items: [
          { icon: 'object:estadio', title: 'Geral', text: 'O número grande da carta. Resume a força do jogador. O Geral efetivo é o que vale depois dos bônus e das perdas.' },
          { icon: 'object:cartas', title: 'Raridade', text: 'A cor e a moldura da carta: Bronze, Prata, Ouro, Lendária e Imortal. Quanto maior, mais rara.' },
          { icon: 'object:jogadores', title: 'Química', text: 'O quanto os titulares combinam entre si. Sobe com clube, nação e país em comum.' },
          { icon: 'object:cartas', title: 'Variante', text: 'Uma característica especial que algumas cartas trazem, o medalhão no canto.' },
          { icon: 'object:bau', title: 'Elenco', text: 'Todos os jogadores do seu time: titulares e reservas.' },
          { icon: 'object:cartas', title: 'Ficha', text: 'A página de um jogador: atributos, bônus, química individual e evolução.' },
          { icon: 'object:estadio', title: 'Formação', text: 'O desenho do time em campo, com as 11 vagas e a posição de cada uma. Ex.: 4-3-3.' },
          { icon: 'object:estadio', title: 'Tática', text: 'O estilo de jogo do time: quantas chances cria e quanto espaço deixa atrás.' },
          { icon: 'object:estadio', title: 'Plano de jogo', text: 'Gatilhos que trocam a tática sozinhos durante a partida.' },
          { icon: 'object:jogadores', title: 'Filosofia', text: 'A árvore de melhorias de cada treinador, comprada com pontos de filosofia. Prime é a evolução do treinador que liga a Assinatura dele.' },
        ] },
        { kind: 'items', heading: 'Da competição', items: [
          { icon: 'object:podio', title: 'Rodada', text: 'Um conjunto de jogos da competição, com uma partida do seu time. Entre as rodadas você gasta créditos.' },
          { icon: 'object:trofeu', title: 'Mata-mata', text: 'A fase final, em confrontos eliminatórios de ida e volta, com final em jogo único.' },
          { icon: 'object:credito', title: 'Créditos', text: 'A moeda da competição. Acaba com ela.' },
          { icon: 'object:missoes', title: 'Palpite', text: 'Uma aposta de créditos no resultado de um jogo da rodada.' },
        ] },
        { kind: 'items', heading: 'Da conta', items: [
          { icon: 'object:moeda', title: 'Moedas', text: 'A moeda da conta. Compra na Loja.' },
          { icon: 'object:bau', title: 'Pacote e envelope', text: 'Conjuntos de cartas para abrir no Inventário. O pacote tem 5 cartas e o envelope, 2.' },
          { icon: 'object:cartas', title: 'Única', text: 'Uma carta exclusiva, de Geral 99, que só sai por formas específicas, como o evento principal ou a temporada.' },
          { icon: 'object:loja', title: 'Banner', text: 'Um sorteio de uma carta por vez, com uma carta em destaque e medidor de garantia.' },
          { icon: 'object:missoes', title: 'Temporada', text: 'A disputa de cerca de 45 dias do ranking, com prêmios para os melhores.' },
        ] },
      ],
      fontes: ['docs/design/DESIGN_SYSTEM.md', 'shared/game/competition.ts'],
      revision: REVISION,
      revisedOn: DAY,
    },
  ];
  return chapters;
}

/** Maior revisão entre os capítulos. Serve de "versão do guia" para saber se algo mudou. */
export function guideRevision(chapters: readonly GuideChapter[] = buildGuideChapters()): number {
  return chapters.reduce((max, chapter) => Math.max(max, chapter.revision), 0);
}

/** Capítulos revisados depois do que a pessoa já viu (`seen` mapeia id → revisão vista). Vazio se nunca abriu o guia. */
export function updatedGuideChapterIds(seen: Readonly<Record<string, number>>, chapters: readonly GuideChapter[] = buildGuideChapters()): string[] {
  if (Object.keys(seen).length === 0) return [];
  return chapters.filter(chapter => (seen[chapter.id] ?? 0) < chapter.revision).map(chapter => chapter.id);
}
