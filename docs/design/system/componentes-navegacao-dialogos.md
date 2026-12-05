# Design system: 3. Componentes: navegação, feedback e diálogos

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

### Navegação

**`Tabs`, `TabList`, `Tab` e `TabPanel`** (Radix, `.ui-tabs`): abas sublinhadas em dourado.

| Variante | Comportamento |
|---|---|
| padrão | rola na horizontal sem barra |
| `.ui-tabs--equal` | todas as abas numa linha, com a mesma largura (2 a 4 abas) abaixo de 900px |
| `.ui-tabs--side` | menu vertical a partir de 1280px |

Com mais de 4 abas no mobile, prefira a rolagem horizontal a quebrar em duas linhas.

**`AccountTabBar`** (`components/account/AccountTabBar.tsx`): navegação principal da conta, com 5 destinos por tela (Início, Mercado, Álbum, Rankings e Amigos, os mesmos no celular e no PC; o Inventário não é aba, é um atalho do Início).
- No celular, fica fixa no pé da tela (`--ui-bottom-nav-h`, 62px + safe area), com as 5 abas lado a lado, só o **objeto** de cada destino (loja, cartas, estádio, pódio, jogadores; o nome fica no `aria-label`). A aba atual se alarga, vira uma placa em relevo que sobe 8px (filete dourado, cantos de cima chanfrados) com o objeto maior e o nome em Bebas embaixo. A ordem visual vem de `order-*`: Loja, Álbum, Início, Rankings, Social. O Inventário não é aba no celular: é um atalho no palco da Início. O desenho do celular fica em `accountTabBar.css`, restrito a menos de 1280px (de 1280px para cima o `::after` da aba é o sublinhado dourado).
- **Arrastar para os lados (celular, com conta):** arrastar a tela na horizontal leva à aba vizinha, como um pager (arrastar para a esquerda abre a aba da direita). A regra é `swipeDestination` em `client/src/lib/tabSwipe.ts` (mínimo 64px, mais horizontal que vertical, até 700ms; nas pontas não faz nada). O gesto é ignorado quando o toque começa em campo de texto, em área que já rola na horizontal, em `[role="dialog"]`/`[role="slider"]` ou dentro de `[data-no-swipe]` (use esse atributo em carrosséis ou áreas arrastáveis novas), e quando há um diálogo aberto. Só vale em telas que mostram a barra com a aba ativa entre as cinco.
- Em telas touch, a tab inativa não mantém o fundo de `:hover` do último toque depois que um swipe muda de aba; o fundo de hover é reservado a mouse/trackpad.
- A partir de 1280px, vira abas de texto no cabeçalho, na ordem Início, Mercado, Álbum, Rankings, Social (a ordem do celular, com o Início no meio, não vale no PC).
- O contador vermelho indica novidades (amigos: pedidos e mensagens; Inventário: itens ganhos desde a última visita) e some quando a pessoa abre o destino.
- Sem `onNavigate`, cada destino abre a própria tela (`useAccountNavigation`).
- **Uma barra só:** o `App.tsx` renderiza a `AccountTabBar` uma única vez para todas as telas da conta (`ACCOUNT_PAGE_PHASES`, sem `chromeHidden`), com `active` vindo da fase atual (`activeMainTab`). As páginas não montam a barra. Assim ela permanece montada entre as telas e a aba atual anima (alarga/encolhe) em qualquer troca. Nas telas que não pertencem a uma aba (Conquistas, Eventos), `active` é `null`. A versão de visitante (`GuestHeader`) ainda monta a própria barra.
- **Fluidez:** a preparação e a suspensão das cinco abas, inclusive a animação da troca no celular, seguem [desempenho da navegação](../features/desempenho-navegacao.md).

**Áreas bloqueadas do modo sem conta** (`components/account/AccountGate.tsx`): quem não tem conta vê as mesmas áreas da conta, com cadeado (`Lock`) e texto "(precisa de conta)" para leitor de tela. Tocar numa área bloqueada abre o aviso "Precisa de conta" (`GameModal`), com **Criar conta** (abre o cadastro), **Já tenho conta** (abre a entrada) e **Agora não**. Use `useAccountGate().requireAccount(feature)` para qualquer área nova que exija conta; os textos das áreas ficam em `GUEST_TAB_FEATURES` (abas) e `ACCOUNT_FEATURES` (cards da Início). Nos cards, `StatusCard` aceita `locked`. Na barra do celular, a aba bloqueada mostra um cadeado pequeno no canto do ícone e o ícone fica mais apagado. Os cards de evento seguem a mesma regra: o visitante vê o Evento principal com a arte e o nome (e, no celular, o cartão de Mini-eventos com cadeado no lugar da contagem), bloqueados, e não um cartão genérico "Desafios". O botão de som e o "ENTRAR" aparecem no topo do visitante no celular só no Início (barra do `MenuPage`). O Catálogo do visitante no celular não tem barra de cima: o título sobe, como em Como jogar e Novidades.

### Feedback

**`Chip`** (`.ui-chip`, numa fileira `.ui-chip-row`): filtro em pílula (liga, categoria). `selected` deixa o chip dourado e define `aria-pressed`. A fileira quebra linha no desktop e rola para o lado no celular, sem barra de rolagem.

**`Badge`** (`.ui-badge`): etiqueta curta em caixa alta, com no máximo 2 palavras. Tons: `default`, `brand`, `info`, `success`, `warning` e `danger`.

**`StatusBanner`** (`.ui-status`): mensagem de estado com bolinha colorida.
- Tons: `default`, `success`, `warning`, `danger` e `live`.
- Os tons `danger` e `success` tocam um som curto ao aparecer.
- O `title` fica acima da mensagem, nunca ao lado (lado a lado espremia o título numa coluna estreita no celular). `warning` e `danger` também tingem o fundo e a borda.

**`Progress`** (`.ui-progress`): barra de 6px. Tons: `brand`, `success`, `warning` e `danger`.

**`Skeleton`** (`.ui-skeleton`): bloco de carregamento. Mantenha o tamanho do conteúdo final.

**`EmptyState`** (`.ui-empty`): `icon` opcional, `title`, `description` e `action`. O título diz o que falta. A descrição diz como resolver e, quando possível, oferece a ação.

### Diálogos

Um sistema só para tudo que abre por cima da tela: `GameModal`, `ConfirmDialog`, `ModalTitle` e `ModalActions` (`patterns.tsx`, estilos `.ui-modal*`). A página dev `#modais` (`pages/dev/ModalsPage.tsx`, `?m=<id>` abre um exemplo) mostra todos os tipos, tons e tamanhos. O estado de cada modal da competição está em `docs/design/MODAIS_COMPETICAO.md`.

**Tipos e regra de uso**

| Tipo | Quando | Como é |
|---|---|---|
| Resultado ou consulta | créditos, missão, detalhes da partida, química, ficha | fecha por X, Esc ou fora, ação "Continuar" ou "Fechar" |
| Decisão obrigatória | recrutamento, resultado de missão, convite de troca | `dismissible={false}`: sem X, sem Esc, só as ações fecham |
| Formulário ou fluxo | loja, mercado, aposta, treino, tática | faixa fixa opcional (`stickyTop`), rodapé com Cancelar ou Voltar e a ação |
| Confirmação curta | `ConfirmDialog` | `sm`, sem X, Cancelar e o verbo da ação, ícone do tom, descrição simples ou rica |
| Aviso | escalação inválida | `sm`, tom `danger` ou `warning`, uma ação "Entendi" |
| Foco total | abertura de pacote, sorteio de cartas | `size="full"` com `bare`: o conteúdo desenha a tela toda |

No celular (abaixo de 640px) a regra é uma só e vem do tamanho, sem escolha por tela: `sm` (aviso, confirmação, resultado curto, carta ampliada) é um cartão central, e `md`, `wide` e `xl` sobem como folha de baixo, com as ações na borda de baixo, ao alcance do polegar. No desktop todos são centralizados. Não há animação de entrada nem de saída: qualquer movimento novo passa antes pela prévia `#animacoes`.

**`GameModal`** (Radix Dialog: foco preso, retorno de foco e Esc)
- Estrutura fixa: cabeçalho, corpo que rola, rodapé. A ação principal fica sempre visível.
- `title` curto, em sentença (o CSS põe em maiúsculas e quebra em linhas, nunca corta). `icon` entra num quadradinho fixo de 40px, colorido pelo tom. `subtitle` só traz estado (quem, quantos, qual rodada), nunca texto de ajuda.
- `size`: `sm` 400, `md` 560 (padrão), `wide` 760, `xl` 1180 (ficha do jogador e Filosofia no desktop), `full`. Não use `max-w-*` nem altura em `className`: a altura máxima é 92dvh para todos.
- `tone`: `neutral` (padrão), `brand`, `success`, `info`, `warning`, `danger`. O tom define a borda, o quadradinho do ícone e a cor da ação principal do rodapé, então a tela sempre passa `intent="primary"`.
- `stacked`: modal sobre outro modal. `dismissible={false}`: decisão obrigatória.
- `bare` com `size="full"`: sem cabeçalho, sem padding e sem fundo próprio, na camada `--ui-z-takeover`. O `title` vira o nome lido pelo leitor de tela.

**`ModalTitle`**: o cabeçalho (ícone, título, subtítulo). O `GameModal` e o `ConfirmDialog` já o usam, só chame direto fora deles. O `icon` aceita um `<img>` (arte de um deus, de um escudo): a placa de 40px vira uma imagem de 52px sem moldura (regra `.ui-modal__icon:has(> img)` no `tokens.css`).

**`ModalActions`**: a linha do rodapé. Os botões vão na ordem de leitura, a ação principal por último (à direita no desktop, ocupando o resto da linha no celular). Botões com 44px de altura. `aside` põe algo na ponta esquerda e `stack` empilha no celular quando há três ações ou mais. Abaixo de 420px, um botão secundário com ícone mostra só o ícone.

**Verbos**

| Verbo | Uso |
|---|---|
| o verbo da ação, com o custo ("Evoluir · 600", "Apostar") | ação principal que muda algo |
| Confirmar | ação principal sem nome melhor |
| Cancelar | sair sem aplicar |
| Voltar | voltar uma etapa dentro do fluxo (com seta) |
| Continuar | seguir depois de um resultado |
| Fechar | sair de uma consulta |
| Entendi | só em aviso |

**`ConfirmDialog`** (Radix AlertDialog): pergunta de sim ou não, sem X, cartão central (`sm`), na camada `stacked`.
- O título é a pergunta ("Remover missão?"). O botão de confirmação diz a ação, nunca "OK", e pode levar o custo (`confirmLabel` aceita conteúdo).
- `intent` define o tom e o ícone (`danger` é o padrão). `icon` troca o ícone e `description` aceita conteúdo rico (antes e depois, conta).

**Desempenho de barras e fundos.** Barra fixa ou grudada que cobre o conteúdo com fundo de 95% ou mais de opacidade não leva `backdrop-blur`: o desfoque não aparece e custa um repintado a cada quadro de rolagem. Foi retirado do cabeçalho da conta, do cabeçalho do convidado, da barra de ação fixa, do topo do hub no celular e do dock do draft (2026-11-10). Use o desfoque só quando o fundo for realmente translúcido.

**`Select`** (`design-system/select.tsx`, sobre `@radix-ui/react-select`): a lista de escolha do jogo, no lugar do `<select>` nativo, que desenha a lista com o visual do sistema operacional. Props: `value`, `onValueChange`, `options` (lista simples) ou `groups` (com títulos), `aria-label`, `disabled`, `className`. O valor `''` é uma opção real (ex.: "Manual", "Escolha uma linha"). A lista abre em um portal acima de qualquer diálogo (`--ui-z-popover`), com teclado, busca por letra e leitor de tela vindos da biblioteca, itens de 48px com texto de 15px, o escolhido destacado em dourado com barra lateral e check, e sem animação. Usado no bilhete de aposta, nos gatilhos do plano de jogo, na ordenação do elenco e na evolução automática. `SelectMenu` (`components/account/`) segue para filtros compactos coloridos. Não use `<select>` nativo em tela do jogo (as páginas dev podem).

**Desfalques (`AbsencesBanner`, `LineupBanners.tsx` e `lineupBanners.css`).** Um cartão que abre e fecha no próprio lugar (começa fechado, uma linha de 44px: o título, a contagem e, quando bloqueia, quantos estão escalados; um toque estende a lista). Aberto, mostra uma lista: cada linha tem o ícone, o nome e, embaixo, o motivo (Suspenso ou Lesionado), a marca "Escalado" (só para quem está no time titular e bloqueia a rodada) e "fora por N jogos". Tudo alinhado à esquerda e com quebra de linha, sem coluna à direita, para não alargar no celular. O rodapé diz o que fazer (bloqueia) ou que está tudo certo. Usa só tokens (`--ui-danger*`, `--ui-line-subtle`) e o `Badge`. A página `#modais` mostra o cartão em "Escalação com desfalques".

**Bilhete de aposta (`BetSlipModal`).** Sem caixas dentro de caixas: a partida é uma linha de escudos e nomes, os palpites são linhas separadas por um traço fino (`MarketRow`: nome à esquerda, marcado com check quando está no bilhete, controle à direita no desktop e embaixo no celular), o valor tem o saldo e o limite numa linha só e o retorno é a única faixa destacada (verde, com o multiplicador). Sem textos de ajuda por mercado e sem a lista de chips do bilhete, que repetia o que as linhas já mostram. Filhos do corpo `ui-stack` levam `shrink-0`, senão a coluna os espreme. A página `#modais` abre o modal real em "Formulário e fluxo".

**Largura estável sob um diálogo.** O `html` reserva o espaço da barra de rolagem (`scrollbar-gutter: stable`), então a margem que a trava de rolagem do diálogo soma ao `body` é cancelada em `index.css` (`body[data-scroll-locked]`). Sem isso, a página ficava alguns pixels mais estreita com o modal aberto e o que se mede pela largura (cartas do campo) encolhia e voltava ao fechar. Navegadores sem `scrollbar-gutter` mantêm o comportamento antigo.

**Diálogos no online (sem piscar).** No online o estado chega do servidor, uma ida e volta depois da ação. O que o solo faz de uma vez chega em passos, e um diálogo aberto não pode reagir a cada passo.
- `SET_ONLINE_STATE` devolve os mesmos objetos para o que o patch não tocou (`onlinePlayers`, `botTeams`, `competitionFormat`, listas de oferta vazias). Não crie `[]`/`{}` novos a cada sincronização.
- Um item que a pessoa acabou de consumir (reivindicar o pacote, escolher o Caça-Talentos) fica oculto pela própria chave até o servidor limpar, com devolução após 4 s se o servidor recusar. Sem isso, reabrir a loja antes da resposta reabre a carta já reivindicada.
- Listas que mudam por patch não voltam ao carregamento: o recrutamento só mostra "Preparando as cartas" para carta cuja arte nunca foi carregada, e o aviso de lista vazia só aparece depois de 600 ms.
