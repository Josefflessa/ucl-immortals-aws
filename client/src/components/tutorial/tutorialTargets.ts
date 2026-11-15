// Marca, nas telas reais, os elementos que o roteiro aponta (data-tour="nome").
// Cada tela é achada pelo que ela tem de estável (aria-label, a estrutura da barra de ação, o texto do botão),
// sem mexer no componente da tela. Se uma tela mudar e o alvo sumir, o passo vira texto (TourLayer degrada) e o
// teste ao lado avisa. O Início fica montado e escondido atrás das telas, por isso só conta o que tem caixa visível.
import { useEffect } from 'react';

const visible = (selector: string, root: ParentNode = document): HTMLElement | null =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.ui-tour'); }) ?? null;

/** O primeiro elemento visível do seletor cujo texto bate com o padrão (distingue blocos parecidos da mesma tela). */
const visibleWithText = (selector: string, pattern: RegExp): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.ui-tour') && pattern.test(el.textContent ?? ''); }) ?? null;

/** O botão de um modal, achado pelo título do modal (vários modais podem ter um "Continuar"). */
const dialogButton = (title: RegExp, button: RegExp): HTMLElement | null => {
  const dialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]:not(.ui-tour__plaque)')).find(el => el.getBoundingClientRect().width > 0 && title.test(el.textContent ?? ''));
  return Array.from(dialog?.querySelectorAll<HTMLElement>('button') ?? []).find(el => button.test(el.textContent ?? '')) ?? null;
};

const buttonWithText = (pattern: RegExp, within = 'body'): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>(`${within} button`)).find(el => pattern.test(el.textContent ?? '') && !el.closest('.ui-tour') && el.getBoundingClientRect().width > 0) ?? null;

/** Uma aba da competição. No celular é a barra de baixo (Rodada, Tabela, Clube, Mercado, Estatísticas). No computador as abas ficam no alto da rodada, com outros nomes (Classificação, Meu clube, Loja, Mercado). */
const bottomTab = (name: string, desktop: RegExp): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>('.ui-bottom-nav__item')).find(el => (el.textContent ?? '').trim() === name && el.getBoundingClientRect().width > 0)
  ?? Array.from(document.querySelectorAll<HTMLElement>('.ui-tabs > .ui-tab')).find(el => desktop.test((el.textContent ?? '').trim()) && el.getBoundingClientRect().width > 0) ?? null;

/** Uma aba pequena dentro da Rodada (Rodada e Histórico no celular, ou as abas do alto no computador). */
const subTab = (name: RegExp): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>('button.ui-tab')).find(el => name.test((el.textContent ?? '').trim()) && el.getBoundingClientRect().width > 0) ?? null;

/** O botão "Aceitar" da missão do roteiro: no celular é "Aceitar" dentro de um article, no computador "Aceitar missão" num cartão. */
const missionAccept = (): HTMLElement | null => {
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('button')).filter(el => /^\s*Aceitar( missão)?\s*$/i.test(el.textContent ?? '') && el.getBoundingClientRect().height > 0 && !el.closest('.ui-tour'));
  const card = (el: HTMLElement) => { let node: HTMLElement | null = el.parentElement; while (node && node.querySelectorAll('button').length < 2 && !/Prazo|Primeira/i.test(node.textContent ?? '')) node = node.parentElement; return node?.textContent ?? ''; };
  return buttons.find(el => /Primeira Vitória/i.test(card(el))) ?? buttons.find(el => /Prazo:\s*1 partida/i.test(card(el))) ?? buttons[0] ?? null;
};

/** O botão principal da barra de ação fixa de baixo (o "próximo passo" de cada tela do fluxo). */
const actionBarPrimary = () => visible('.ui-app > div.fixed .ui-btn--primary');

/** fase → nome do alvo → como achar o elemento. */
export const TUTORIAL_TARGETS: Record<string, Record<string, () => HTMLElement | null>> = {
  crest: {
    'crest-identity': () => visible('.ui-app section.mx-4.rounded-2xl') ?? visible('.ui-page aside > section.ui-panel'),
    'crest-next': actionBarPrimary,
  },
  coach: {
    // A fileira de treinadores (o painel inteiro abaixo dela passa de 600 px e não deixaria lugar para a placa).
    'coach-pick': () => visible('.ui-page--wide section.flex.flex-col.gap-3 div.snap-x') ?? visible('.ui-page--wide div.grid button.ui-choice'),
    'coach-next': actionBarPrimary,
  },
  formation: {
    'formation-strip': () => visible('div.snap-x.overflow-x-auto') ?? visible('.ui-page div.grid.grid-cols-1.gap-3'),
    'formation-next': actionBarPrimary,
  },
  squad_review: {
    // O campo com os 11 titulares (a lista de conexões fica logo abaixo dele).
    'squad-pitch': () => visible('.ui-gesture-surface > div'),
    // A ficha do jogador (modal) e o botão que a fecha.
    'player-sheet': () => visibleWithText('[role="dialog"]:not(.ui-tour__plaque)', /FICHA DO JOGADOR/i),
    'player-sheet-close': () => dialogButton(/FICHA DO JOGADOR/i, /^\s*Fechar\s*$/i),
    // O resumo de Geral e Química no topo da tela.
    'squad-chemistry': () => visibleWithText('.ui-page.overflow-y-auto div.rounded-xl.border.px-3.py-2\\.5', /QUÍMICA/i),
    // O bloco "Banco / reservas" (e não qualquer coluna parecida da tela).
    'squad-bench': () => visibleWithText('.ui-page.overflow-y-auto div.flex-1.min-w-0', /BANCO\s*\/\s*RESERVAS/i),
    // Formação, tática e treinador (os três botões lado a lado).
    'squad-style': () => visibleWithText('.ui-page.overflow-y-auto div.grid.gap-2', /FORMAÇÃO[\s\S]*TÁTICA/i),
    // A linha "Filosofia ... Ver árvore", logo abaixo de formação, tática e treinador.
    'squad-philosophy': () => buttonWithText(/Filosofia[\s\S]*Ver árvore/i),
    'squad-plan': () => visibleWithText('.ui-page.overflow-y-auto section.ui-panel', /PLANO DE JOGO/i),
    // Capitão, pênalti e falta.
    'squad-roles': () => visibleWithText('.ui-page.overflow-y-auto div.rounded-xl.p-4', /FUNÇÕES DE JOGO[\s\S]*CAPITÃO/i),
    'squad-start': actionBarPrimary,
  },
  league: {
    'hub-play': () => buttonWithText(/JOGAR RODADA/),
    // As abas de dentro da Rodada (Rodada e Histórico) e a lista de jogos. No computador são as abas de cima da competição.
    'nav-historico': () => subTab(/^HISTÓRICO$/i),
    'nav-historico-rodada': () => subTab(/^RODADA\s*\d*$/i),
    'historico-box': () => visibleWithText('div.competition-live-reading', /MEUS JOGOS/i),
    // Dentro de Mercado: a aba Vender jogadores e a lista de reservas à venda.
    'market-sell-tab': () => Array.from(document.querySelectorAll<HTMLElement>('button.ui-tab')).find(el => /Vender jogadores/i.test(el.textContent ?? '') && el.getBoundingClientRect().width > 0) ?? null,
    // O topo da lista (quantas reservas, quanto valem e Selecionar todas), para a placa não cobrir as cartas.
    'market-sell-box': () => visibleWithText('.ui-page > div', /SELECIONAR TODAS/i)?.firstElementChild as HTMLElement | null,
    // O botão que fecha a liga, depois da última rodada (mostrado à parte pelo TutorialDriver).
    'hub-finish': () => buttonWithText(/ENCERRAR COMPETIÇÃO/i),
    'hub-bet': () => buttonWithText(/Apostar/i),
    'hub-missions': () => buttonWithText(/MISSÕES/i),
    'nav-tabela': () => bottomTab('Tabela', /^CLASSIFICAÇÃO$/i),
    'nav-estatisticas': () => bottomTab('Estatísticas', /^ESTATÍSTICAS$/i),
    'nav-clube': () => bottomTab('Clube', /^MEU CLUBE$/i),
    // No computador a loja da competição fica na aba Loja (o Mercado é a venda e as trocas).
    'nav-mercado': () => bottomTab('Mercado', /^LOJA$/i),
    'nav-rodada': () => bottomTab('Rodada', /^RODADA\s*\d*$/i),
    // A tabela de classificação inteira (cabeçalho e linhas).
    'table-box': () => visible('.competition-standings-table > div'),
    // Estatísticas: a fileira de categorias (Meu elenco, Gols, Assist., Nota, Goleiros, Desarmes, Disciplina).
    'stats-box': () => visible('[aria-label="Categoria das estatísticas"]'),
    // O bilhete de aposta (modal) e o botão que o fecha sem apostar.
    'bet-modal': () => visibleWithText('[role="dialog"]:not(.ui-tour__plaque)', /BILHETE DE APOSTA/i),
    'bet-cancel': () => dialogButton(/BILHETE DE APOSTA/i, /^\s*Cancelar\s*$/i),
    // Dentro de Clube: as abas Meu time e Projetos, e o painel de projetos.
    'clube-tabs': () => visibleWithText('[role="tablist"]', /MEU TIME[\s\S]*PROJETOS/i),
    'clube-projects-tab': () => visibleWithText('[role="tab"]', /PROJETOS/i),
    // O cabeçalho "Estrutura do clube" e, junto, os oito cartões de projeto (o pai dele).
    'clube-projects': () => visibleWithText('div.rounded-2xl.border.px-4.py-3', /ESTRUTURA DO CLUBE/i)?.parentElement ?? null,
    // Dentro de Mercado: a loja da competição.
    // A loja inteira (os cartões de pacotes, Única, Turbinar, características e treinador). O contorno é cortado onde o cabeçalho e as abas começam.
    'mercado-loja': () => visibleWithText('.ui-page > div', /PACOTES DE JOGADOR/i),
    // A barra de baixo: Rodada, Tabela, Clube, Mercado e Estatísticas.
    'hub-tabs': () => visible('nav.ui-bottom-nav') ?? visible('.ui-tabs.mb-4'),
    // O aviso "Créditos da partida" que abre ao voltar do primeiro jogo, e o botão que o fecha.
    // O modal de recrutamento (a oferta de 6 jogadores com o título Recrutamento da rodada).
    'recruit-modal': () => visibleWithText('[role="dialog"]:not(.ui-tour__plaque)', /RECRUTAMENTO DA RODADA/i),
    'credits-modal': () => visibleWithText('[role="dialog"]:not(.ui-tour__plaque)', /CRÉDITOS DA PARTIDA/i),
    'credits-close': () => dialogButton(/CRÉDITOS DA PARTIDA/i, /^\s*Continuar\s*$/i),
    // O mural de missões (aberto no lugar da rodada) e o resultado delas depois da partida.
    'mission-list': () => visibleWithText('section', /MISSÕES DISPONÍVEIS/i),
    // O Aceitar da missão do roteiro (Primeira Vitória). Se ela sumir do mural, uma de 1 partida, ou a primeira.
    'mission-accept': missionAccept,
    // O cartão inteiro da missão (título, objetivo, prazo e prêmio), para o contorno não deixar o texto de fora.
    'mission-card': () => { const button = missionAccept(); return button?.closest<HTMLElement>('article') ?? button?.parentElement?.parentElement ?? null; },
    // No computador o botão do mural é o mesmo das Missões, que passa a dizer Voltar ("MISSÕES · 0/2 ATIVASVOLTAR").
    'mission-back': () => buttonWithText(/^\s*Voltar\s*$/i) ?? buttonWithText(/ATIVAS\s*VOLTAR\s*$/i),
    // A contratação de emergência (titular indisponível sem reserva para a posição), mostrada à parte pelo TutorialDriver.
    'emergency-modal': () => visibleWithText('[role="dialog"]:not(.ui-tour__plaque)', /CONTRATAÇÃO EMERGENCIAL/i),
    'mission-result': () => visibleWithText('[role="dialog"]:not(.ui-tour__plaque)', /Miss(ão|ões)\s+(conclu|expir)/i),
    'mission-result-close': () => dialogButton(/Miss(ão|ões)\s+(conclu|expir)/i, /^\s*Continuar\s*$/i),
  },
  match_sim: {
    'match-pitch': () => visible('[aria-label="Campo ao vivo da partida"]'),
    // A narração do lance e a lista de lances, logo abaixo do campo.
    'match-feed': () => visible('.match-stage__feedhead')?.parentElement ?? null,
    'match-skip': () => buttonWithText(/^\s*PULAR/),
  },
  report: {
    'report-title': () => visible('.ui-app h1'),
  },
  draft: {
    'draft-status': () => visible('[aria-label="Situação do draft"]') ?? visible('.ui-shell div.mb-4.flex.items-center.gap-3'),
    'draft-options': () => visible('[aria-label="Opções de jogadores"]') ?? visible('.ui-shell div.grid.grid-cols-2'),
    'draft-card-first': () => (visible('[aria-label="Opções de jogadores"]') ?? visible('.ui-shell div.grid.grid-cols-2'))?.firstElementChild as HTMLElement | null,
    // O relógio (DraftTimer marca a si mesmo) e o botão de novas opções.
    'draft-timer': () => visible('[data-draft-timer]'),
    'draft-new-options': () => buttonWithText(/Novas opções/i),
  },
};

export function useTutorialTargets(phase: string) {
  useEffect(() => {
    const targets = TUTORIAL_TARGETS[phase];
    if (!targets) return;
    const mark = () => {
      for (const [name, find] of Object.entries(targets)) {
        const el = find();
        if (el && el.getAttribute('data-tour') !== name) el.setAttribute('data-tour', name);
      }
    };
    mark();
    const timer = window.setInterval(mark, 250);
    return () => window.clearInterval(timer);
  }, [phase]);
}
