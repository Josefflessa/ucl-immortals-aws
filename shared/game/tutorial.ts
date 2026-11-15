// Partida de tutorial: o roteiro de passos e a configuração da competição descartável.
// Os passos são a lista que o usuário lê e corta na prévia (#proposta-tutorial). Cada `target` é um data-tour="..."
// que a tela precisa ter. O teste ao lado confere que o formato é válido e que o roteiro está bem formado.
import { createCompetitionFormat, DEFAULT_COMPETITION_FORMAT, DEFAULT_REWARDS_CONFIG, type CompetitionFormat } from './competition';
import { DRAFT_OPTIONS_COUNT } from './engine/draft';
import { DRAFT_TURN_SECONDS } from '../const';
import { CONNECTION_COST, DOCTRINE_COST, PHILOSOPHY_POINTS, PRINCIPLE_COSTS } from './coachMastery';
import { createMissionState, MAX_ACTIVE_MISSIONS, MISSION_MAP, type MissionState } from './missions';
import { BET_BUILDER_MAX_SELECTIONS, BET_ROUND_CAP } from './bets';
import type { DisciplineMap } from './discipline';
import { MAX_MATCH_TRIGGERS, STANDARD_TABLE_POINTS } from './engine/teamModel';
import { CLUB_PROJECT_LEVELS } from './clubProjects';

/** 4 times é o mínimo do jogo. Só `league` e `knockout` aceitam 4: usamos a liga de turno único (3 rodadas, 3 jogos). */
export const TUTORIAL_TEAM_COUNT = 4;
export function createTutorialFormat(): CompetitionFormat {
  const format = createCompetitionFormat('league');
  // Turno único entre 4 times: cada um joga 3 rodadas.
  return { ...format, teamCount: TUTORIAL_TEAM_COUNT, leagueLegs: 1, leagueRounds: TUTORIAL_TEAM_COUNT - 1, // Uma oferta de reforço só, depois da rodada 1, para mostrar o modal de recrutamento sem alongar o treino.
    rewards: { ...format.rewards, reinforcement: 'round', reinforcementUntilRound: 1 } };
}
export const TUTORIAL_DIFFICULTY = 'bronze';
export const TUTORIAL_TEAM_NAME = 'Time de treino';
/** Quanto o treino leva, para o guia e a placa do primeiro passo dizerem a mesma coisa (uns 55 passos, com leitura). */
export const TUTORIAL_MINUTES = 15;
/** A missão que o treino manda aceitar: a mais simples do jogo (vencer uma partida), no topo do mural. */
export const TUTORIAL_MISSION_ID = 'first_win';
const TUTORIAL_MISSION_SEED = 'treino';

/** O mural do treino: o mesmo para todo mundo, com a missão do roteiro em primeiro e as outras sorteadas de uma semente fixa. */
export function createTutorialMissions(): MissionState {
  const base = createMissionState(TUTORIAL_MISSION_SEED, 'L1');
  const rest = base.boardIds.filter(id => id !== TUTORIAL_MISSION_ID);
  return { ...base, boardIds: [TUTORIAL_MISSION_ID, ...rest].slice(0, 5) };
}
export const TUTORIAL_MISSION = MISSION_MAP[TUTORIAL_MISSION_ID];
/** Semente do sorteio: o draft e as partidas simuladas saem iguais para todo mundo. */
export const TUTORIAL_SEED = 20261114;

/** O formato de verdade (liga e depois mata-mata), que o treino curto não tem. Lido das regras para não ficar velho. */
const REAL = DEFAULT_COMPETITION_FORMAT;
const REAL_FORMAT = `${REAL.teamCount} times, ${REAL.leagueRounds} rodadas de liga e os ${REAL.qualifiedTeams} melhores seguem para o mata-mata`;

export type TutorialPhase = 'menu' | 'crest' | 'coach' | 'formation' | 'draft' | 'squad_review' | 'league' | 'match_sim' | 'report';

export interface TutorialStepDef {
  id: string;
  phase: TutorialPhase;
  /** Valor de data-tour. Sem alvo, o passo é só texto no centro. */
  target?: string;
  title: string;
  text: string;
  /** 'tap': o jogador toca no alvo. 'button': avança pela placa. 'state': avança quando o jogo muda de estado. */
  advance: 'tap' | 'button' | 'state';
  /** Passo livre: sem véu, a tela rola e a pessoa age sozinha (várias escolhas seguidas). */
  free?: boolean;
  /** Tela nova: o destaque volta a rolagem ao topo antes de apontar o alvo. */
  top?: boolean;
  /** Elemento maior que o alvo que o contorno envolve (o toque continua valendo só no alvo). */
  frame?: string;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  { id: 'inicio', phase: 'crest', title: 'Vamos jogar uma competição', text: `Em uns ${TUTORIAL_MINUTES} minutos você monta um time, joga uma partida ao vivo e vê como tudo se encaixa. Nada daqui vale para a sua conta.`, advance: 'button' },
  { id: 'nome-escudo', phase: 'crest', target: 'crest-identity', title: 'Nome e escudo', text: 'Este é o seu time. O nome e o escudo aparecem nas tabelas e no histórico. Já deixamos um nome pronto.', advance: 'button' },
  { id: 'crest-next', phase: 'crest', target: 'crest-next', title: 'Próximo passo', text: 'Toque aqui para escolher o treinador.', advance: 'tap' },
  { id: 'treinador', phase: 'coach', target: 'coach-pick', title: 'Treinador', text: 'Esta é a fileira de treinadores. Cada um dá bônus próprios, tem uma habilidade e uma filosofia, e prefere uma formação. Guardiola já está escolhido, e abaixo da fileira você vê os detalhes dele.', advance: 'button' },
  { id: 'coach-next', phase: 'coach', target: 'coach-next', title: 'Próximo passo', text: 'Toque aqui para escolher a formação.', advance: 'tap' },
  { id: 'formacao', phase: 'formation', target: 'formation-strip', title: 'Formação', text: 'Define as 11 vagas e as posições do seu time. A estrela marca a preferida do treinador. Deixe a 4-3-3.', advance: 'button' },
  { id: 'formation-next', phase: 'formation', target: 'formation-next', title: 'Hora do draft', text: 'Toque aqui para começar a escolher as cartas.', advance: 'tap' },
  { id: 'draft-status', phase: 'draft', target: 'draft-status', title: 'O draft', text: 'Aqui você vê quantas escolhas já fez e as posições que ainda faltam. O elenco se forma vaga por vaga.', advance: 'button' },
  { id: 'draft-opcoes', phase: 'draft', target: 'draft-options', title: 'Seis opções por vez', text: 'A cada escolha aparecem seis cartas. O número grande é o Geral, abaixo dele está a posição, e a cor da moldura mostra a raridade.', advance: 'button' },
  { id: 'draft-relogio', phase: 'draft', target: 'draft-timer', title: 'O relógio', text: `Cada escolha tem ${DRAFT_TURN_SECONDS} segundos. Se o tempo acabar, o jogo escolhe a primeira carta por você. No treino o relógio fica parado, para você ler com calma.`, advance: 'button' },
  { id: 'draft-novas-opcoes', phase: 'draft', target: 'draft-new-options', title: 'Novas opções', text: `Não gostou das ${DRAFT_OPTIONS_COUNT} cartas? Este botão troca todas por outras. O número mostra quantas trocas restam no draft.`, advance: 'button' },
  { id: 'draft-carta', phase: 'draft', target: 'draft-card-first', title: 'Escolha uma carta', text: 'Toque nesta carta para selecioná-la. Veja se a posição serve para o que falta.', advance: 'tap' },
  { id: 'draft-confirmar', phase: 'draft', target: 'draft-card-first', title: 'Confirme', text: 'Toque de novo na mesma carta para confirmar. Ela entra no seu elenco.', advance: 'tap' },
  { id: 'draft-resto', phase: 'draft', free: true, title: 'Complete o elenco', text: 'Escolha até completar o time: 11 titulares e 2 reservas. Olhe sempre a vaga que falta antes do Geral. Toque na carta e toque de novo para confirmar.', advance: 'state' },
  { id: 'elenco-campo', phase: 'squad_review', target: 'squad-pitch', title: 'Seus titulares', text: 'Cada titular precisa estar na vaga da sua posição. Fora dela, o rendimento cai.', advance: 'button' },
  { id: 'ficha-abrir', phase: 'squad_review', target: 'squad-pitch', title: 'Ficha do jogador', text: 'Toque em qualquer titular do campo para abrir a ficha dele.', advance: 'state' },
  { id: 'ficha-ver', phase: 'squad_review', target: 'player-sheet', title: 'A ficha', text: 'O Geral efetivo e os seis atributos, com o bônus ou a perda de cada um. Toque num atributo para ver de onde vem. Mais abaixo ficam a química individual e a troca por outro jogador. Qualquer jogador tem ficha, no Clube e no relatório.', advance: 'button' },
  { id: 'ficha-fechar', phase: 'squad_review', target: 'player-sheet-close', title: 'Fechar a ficha', text: 'Toque em Fechar para voltar ao elenco.', advance: 'tap' },
  { id: 'elenco-quimica', phase: 'squad_review', target: 'squad-chemistry', title: 'Química', text: 'Jogadores do mesmo clube ou da mesma nação se ajudam. Quanto mais conexões, mais força.', advance: 'button' },
  { id: 'elenco-banco', phase: 'squad_review', target: 'squad-bench', title: 'O banco', text: 'As reservas cobrem lesões e suspensões. Você pode trocar um titular quando quiser.', advance: 'button' },
  { id: 'elenco-estilo', phase: 'squad_review', target: 'squad-style', title: 'Formação, tática e treinador', text: 'Estes três definem como o time joga. Toque em um para trocar. A tática é o estilo de jogo, e você pode mudar tudo isso entre as rodadas.', advance: 'button' },
  { id: 'elenco-filosofia', phase: 'squad_review', target: 'squad-philosophy', title: 'Filosofia de Jogo', text: `Cada treinador abre uma árvore de melhorias, a Filosofia de Jogo. Você ganha pontos jogando, ${PHILOSOPHY_POINTS.match} por partida e ${PHILOSOPHY_POINTS.win} por vitória, e gasta na árvore: princípios que reforçam características (de ${PRINCIPLE_COSTS[0]} a ${PRINCIPLE_COSTS[2]} pontos), conexões (${CONNECTION_COST}) e uma doutrina (${DOCTRINE_COST}). Toque em Ver árvore quando tiver pontos.`, advance: 'button' },
  { id: 'elenco-plano', phase: 'squad_review', target: 'squad-plan', title: 'Plano de jogo', text: `O plano de jogo troca a tática sozinho durante a partida, porque lá você só assiste. Você programa até ${MAX_MATCH_TRIGGERS} gatilhos. Exemplo: perdendo a partir dos 65 minutos, mudar para Tudo pro Ataque. Aqui está vazio, e tudo bem.`, advance: 'button' },
  { id: 'elenco-funcoes', phase: 'squad_review', target: 'squad-roles', title: 'Funções de jogo', text: 'Capitão dá um bônus ao time inteiro. Pênalti e Falta definem quem cobra as penalidades e as faltas diretas. Toque numa função para escolher o jogador.', advance: 'button' },
  { id: 'elenco-comecar', phase: 'squad_review', target: 'squad-start', title: 'Hora de jogar', text: 'Com o time pronto, comece a competição.', advance: 'tap' },
  { id: 'hub-visao', phase: 'league', free: true, title: 'A competição', text: 'Esta é a tela da rodada. No topo ficam a fase, a rodada e os seus créditos. Logo abaixo, a sua posição na tabela e o seu jogo, com o botão de palpite. Depois vêm os outros jogos da rodada, e embaixo o botão Jogar rodada e as abas. Olhe à vontade, pode rolar.', advance: 'button' },
  { id: 'missao-abrir', phase: 'league', target: 'hub-missions', title: 'Missões', text: 'Antes de jogar, vamos pegar uma missão. Toque aqui para abrir o mural.', advance: 'tap' },
  { id: 'missao-mural', phase: 'league', target: 'mission-list', top: true, title: 'Mural de missões', text: `O mural sorteia metas para a rodada. Cada uma tem um objetivo, um prazo e um prêmio em créditos. Você pode ter até ${MAX_ACTIVE_MISSIONS} ativas ao mesmo tempo.`, advance: 'button' },
  { id: 'missao-aceitar', phase: 'league', target: 'mission-accept', frame: 'mission-card', title: 'Aceite uma missão', text: `Toque em Aceitar em ${TUTORIAL_MISSION.title}. É a mais simples do jogo: ${TUTORIAL_MISSION.description.toLowerCase().replace(/\.$/, '')}. Ela vale 1 partida, então o resultado sai logo depois do jogo.`, advance: 'tap' },
  { id: 'missao-voltar', phase: 'league', target: 'mission-back', title: 'Voltar à rodada', text: 'Pronto, ela já está ativa. Toque em Voltar para seguir para o jogo.', advance: 'tap' },
  { id: 'hub-palpite', phase: 'league', target: 'hub-bet', title: 'Palpites', text: 'Antes de jogar, repare no botão de palpite. Em cada jogo da rodada você pode arriscar créditos no resultado, no placar e em outros mercados. Toque para abrir o bilhete.', advance: 'tap' },
  { id: 'palpite-bilhete', phase: 'league', target: 'bet-modal', title: 'O bilhete de aposta', text: `Você monta até ${BET_BUILDER_MAX_SELECTIONS} palpites no mesmo jogo, como placar exato, resultado, ambas marcam, total de gols e de cartões. Mais palpites e mais risco pagam mais. Embaixo você escolhe quanto apostar (o teto por rodada é ${BET_ROUND_CAP}) e vê o retorno possível. Acertando, o prêmio entra nos créditos. Errando, o valor se perde.`, advance: 'button' },
  { id: 'palpite-fechar', phase: 'league', target: 'bet-cancel', title: 'Sem apostar agora', text: 'No treino vamos só olhar. Toque em Cancelar para fechar o bilhete sem apostar.', advance: 'tap' },
  { id: 'liga-jogar', phase: 'league', target: 'hub-play', title: 'A primeira rodada', text: `O treino é uma liga curta, com 4 times e 3 rodadas. A competição de verdade é maior: ${REAL_FORMAT}. Toque para jogar a rodada 1 ao vivo.`, advance: 'tap' },
  { id: 'partida-campo', phase: 'match_sim', target: 'match-pitch', title: 'A transmissão', text: 'A partida roda minuto a minuto. O campo mostra as jogadas ao vivo.', advance: 'button' },
  { id: 'partida-lances', phase: 'match_sim', target: 'match-feed', title: 'Lances', text: 'A narração conta o lance em andamento, e a lista guarda chances, faltas, cartões e lesões.', advance: 'button' },
  { id: 'partida-fim', phase: 'match_sim', free: true, title: 'Assista ao jogo', text: 'Veja a partida até o fim, ou toque em Pular. Quando terminar, toque em Concluir.', advance: 'state' },
  { id: 'creditos-modal', phase: 'league', target: 'credits-modal', title: 'Créditos da partida', text: 'Cada partida rende créditos pela vitória, pelo saldo e pelos gols. Créditos são da competição e acabam com ela. Não são as moedas da sua conta.', advance: 'button' },
  { id: 'creditos-fechar', phase: 'league', target: 'credits-close', title: 'Continuar', text: 'Toque para fechar e voltar à competição.', advance: 'tap' },
  { id: 'missao-resultado', phase: 'league', target: 'mission-result', title: 'Resultado da missão', text: `Depois da partida o jogo confere a missão. Se o seu time venceu, ela aparece como concluída e paga ${TUTORIAL_MISSION.reward} créditos. Se empatou ou perdeu, aparece como expirada, sem prêmio, e a vaga volta para o mural.`, advance: 'button' },
  { id: 'missao-resultado-fechar', phase: 'league', target: 'mission-result-close', title: 'Continuar', text: 'Toque para fechar.', advance: 'tap' },
  { id: 'recrutamento', phase: 'league', target: 'recruit-modal', title: 'Recrutamento', text: `Depois de cada rodada da liga você recebe uma oferta de ${DEFAULT_REWARDS_CONFIG.reinforcementOptions} jogadores e escolhe um, sem gastar créditos. Olhe a posição e o Geral, como no draft. No treino só a rodada 1 tem oferta. O Centro de Recrutamento, em Projetos, melhora essas ofertas.`, advance: 'button' },
  { id: 'recrutamento-escolha', phase: 'league', target: 'recruit-modal', title: 'Escolha um reforço', text: 'Toque num jogador para ele entrar no seu elenco, ou em Pular. Quando terminar, a competição continua.', advance: 'state' },
  { id: 'hub-abas', phase: 'league', target: 'hub-tabs', title: 'A tela da competição', text: 'Entre as rodadas você passa por aqui. Tabela mostra a classificação, Clube o elenco e a tática, Mercado a loja e Estatísticas os destaques. No computador as abas ficam no alto e se chamam Classificação, Meu clube, Loja e Mercado.', advance: 'button' },
  { id: 'hub-historico-aba', phase: 'league', target: 'nav-historico', title: 'Histórico', text: 'Toque em Histórico, no alto da tela, para rever os jogos da competição.', advance: 'tap' },
  { id: 'historico-ver', phase: 'league', target: 'historico-box', top: true, title: 'Os jogos da competição', text: 'Meus jogos lista as suas partidas e Todos os jogos, as de todos os times. Toque num jogo para abrir os detalhes dele.', advance: 'button' },
  { id: 'historico-rodada-aba', phase: 'league', target: 'nav-historico-rodada', title: 'De volta à rodada', text: 'Toque em Rodada, no alto, para voltar ao seu jogo.', advance: 'tap' },
  { id: 'hub-tabela-aba', phase: 'league', target: 'nav-tabela', title: 'Tabela', text: 'Toque em Tabela para ver a classificação. No computador, a aba se chama Classificação.', advance: 'tap' },
  { id: 'tabela-ver', phase: 'league', target: 'table-box', top: true, title: 'A classificação', text: `Cada linha é um time, com jogos, vitórias, empates, derrotas, gols pró e contra e pontos. A vitória vale ${STANDARD_TABLE_POINTS.win}, o empate ${STANDARD_TABLE_POINTS.draw} e a derrota ${STANDARD_TABLE_POINTS.loss}. Seu time tem a barra dourada na lateral. Na competição de verdade, os ${REAL.qualifiedTeams} primeiros avançam: os 8 melhores vão direto às oitavas de final e do 9º ao ${REAL.qualifiedTeams}º jogam antes um playoff. Depois vem o mata-mata até a final. O treino acaba na liga.`, advance: 'button' },
  { id: 'hub-clube-aba', phase: 'league', target: 'nav-clube', title: 'Clube', text: 'Toque em Clube para ver o elenco e os projetos. No computador, a aba se chama Meu clube.', advance: 'tap' },
  { id: 'clube-meu-time', phase: 'league', target: 'clube-tabs', top: true, title: 'Meu time e Projetos', text: 'Em Meu time você tem o mesmo painel da revisão: tática, plano de jogo, funções e troca de titulares. É também onde os jogadores evoluem. Eles sobem de nível com os jogos e ganham pontos para distribuir nos atributos.', advance: 'button' },
  { id: 'clube-projetos-aba', phase: 'league', target: 'clube-projects-tab', title: 'Projetos', text: 'Agora toque em Projetos.', advance: 'tap' },
  { id: 'clube-projetos', phase: 'league', target: 'clube-projects', top: true, title: 'Projetos do clube', text: `São melhorias de ${CLUB_PROJECT_LEVELS} níveis pagas com créditos, como Centro de Recrutamento, Departamento Médico, Estádio e Torcida. Cada uma reforça uma parte do time ou da economia.`, advance: 'button' },
  { id: 'hub-mercado-aba', phase: 'league', target: 'nav-mercado', title: 'Mercado', text: 'Toque em Mercado. No computador, a loja da competição fica na aba Loja.', advance: 'tap' },
  { id: 'mercado-loja', phase: 'league', target: 'mercado-loja', top: true, title: 'Loja da competição', text: 'Aqui você compra pacotes de jogador, Turbinar, Caça-talentos e a troca de treinador, tudo com créditos. Em Vender jogadores você vende reservas. No online também há anúncios e trocas entre os jogadores.', advance: 'button' },
  { id: 'mercado-vender-aba', phase: 'league', target: 'market-sell-tab', title: 'Vender jogadores', text: 'Toque em Vender jogadores.', advance: 'tap' },
  { id: 'mercado-vender', phase: 'league', target: 'market-sell-box', top: true, title: 'Vender jogadores', text: 'Aqui você vende reservas. Marque as que quiser: o valor aparece em cada carta e o total no topo. Os créditos entram na hora.', advance: 'button' },
  { id: 'hub-estatisticas-aba', phase: 'league', target: 'nav-estatisticas', title: 'Estatísticas', text: 'Toque em Estatísticas.', advance: 'tap' },
  { id: 'estatisticas-ver', phase: 'league', target: 'stats-box', top: true, title: 'Os números da competição', text: 'Toque numa categoria para ver o ranking de todos os times: Gols, Assistências, Nota, Goleiros, Desarmes e Disciplina. Em Meu elenco você vê só os seus jogadores e o que cada um fez nas partidas.', advance: 'button' },
  { id: 'hub-rodada-aba', phase: 'league', target: 'nav-rodada', title: 'De volta à rodada', text: 'Toque em Rodada para seguir.', advance: 'tap' },
  { id: 'liga-resto', phase: 'league', free: true, title: 'Jogue as outras rodadas', text: 'Faltam 2 rodadas. Toque em Avançar para a próxima rodada, depois em Jogar rodada e, para ir mais rápido, em Pular. Na última, toque em Encerrar competição.', advance: 'state' },
  { id: 'relatorio', phase: 'report', target: 'report-title', title: 'O relatório', text: 'Numa competição de verdade, este resumo vai para o seu histórico. No treino nada é salvo.', advance: 'button' },
  { id: 'fim', phase: 'report', title: 'Pronto', text: 'Agora é com você. Comece uma competição de verdade quando quiser, de preferência na Bronze. Antes, em Inventário, aba Cosméticos, você escolhe o gramado, as reações e a tela de gol que valem nas suas competições. O treino fica em Como jogar, e você pode refazê-lo.', advance: 'button' },
];

/** Passo avulso, mostrado quando uma rodada fica bloqueada por falta de titular (o roteiro principal não sabe quando isso acontece). */
export const TUTORIAL_EMERGENCY_STEP: TutorialStepDef = {
  id: 'emergencia', phase: 'league', target: 'emergency-modal', title: 'Titular indisponível',
  text: 'Um titular não pode jogar (lesão, suspensão ou cartão vermelho) e não há reserva para a posição dele. A rodada fica bloqueada até você escolher uma contratação gratuita, entre cartas prata ou bronze. A carta entra como titular e o indisponível vai para o banco. Toque numa carta para contratar.',
  advance: 'button',
};

/** Passo avulso: a última rodada da liga acabou e o botão "Encerrar competição" apareceu. O passo livre "Jogue as outras rodadas" não sabe quando isso acontece. */
export const TUTORIAL_FINISH_STEP: TutorialStepDef = {
  id: 'encerrar', phase: 'league', target: 'hub-finish', title: 'Fim da liga',
  text: 'As rodadas acabaram. Toque em Encerrar competição para ver o relatório.',
  advance: 'tap',
};

/** No treino o time nunca tem mais de um desfalque ao mesmo tempo (suspensão ou lesão). Os do roteiro vêm da simulação e dois de uma vez travavam a rodada e confundiam. */
export const TUTORIAL_MAX_ABSENCES = 1;

/** Mantém só o primeiro desfalque do time (na ordem do mapa) e libera os demais. Os cartões amarelos ficam como estão. */
export function capTutorialAbsences(discipline: DisciplineMap, teamId: string, max = TUTORIAL_MAX_ABSENCES): DisciplineMap {
  let kept = 0;
  const next: DisciplineMap = {};
  for (const [key, entry] of Object.entries(discipline)) {
    const out = key.startsWith(`${teamId}:`) && (entry.banned > 0 || entry.injured > 0);
    if (!out) { next[key] = entry; continue; }
    kept += 1;
    next[key] = kept <= max ? entry : { ...entry, banned: 0, injured: 0 };
  }
  return next;
}
