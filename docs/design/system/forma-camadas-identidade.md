# Design system: 2.5 a 2.7 Forma, camadas e identidade visual (chanfros, objetos)

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

### 2.5 Forma, elevação e movimento

**Raios:**

| Token | Valor | Uso |
|---|---|---|
| `--ui-radius-sm` | 6px | chip, skeleton |
| `--ui-radius-md` | 10px | botão, campo, banner |
| `--ui-radius-lg` | 14px | painel, cartão de escolha |
| `--ui-radius-xl` | 18px | modal |
| `--ui-radius-pill` | 999px | badge, saldo, progresso |

No Tailwind, os raios saem de `--radius` (14px): `rounded-sm` = 10px, `rounded-md` = 12px, `rounded-lg` = 14px, `rounded-xl` = 18px e `rounded-full` = pílula. Para 6px, use `rounded-(--ui-radius-sm)`. Prefira `rounded-lg` em caixas e `rounded-sm` em controles. O `rounded-2xl` fica fora da escala.

**Sombras:**

| Token | Uso |
|---|---|
| `--ui-shadow-panel` | painel |
| `--ui-shadow-raised` | elemento flutuante sobre a página |
| `--ui-shadow-overlay` | modal |
| `--ui-shadow-brand` | brilho do botão primário |

**Movimento:** `--ui-duration-fast` 120ms (hover de ícone), `--ui-duration-standard` 220ms (padrão) e `--ui-duration-emphasis` 360ms (entrada de painel ou modal). As curvas são `--ui-ease-out` (entradas) e `--ui-ease-standard`. Com `prefers-reduced-motion`, as animações de interface são desligadas no fim do `tokens.css`. A página dev `#animacoes` (`pages/dev/MotionPreviewPage.tsx`, componentes em `components/motion/`) reúne as animações propostas (saldo, treino, evoluir projeto, missão concluída, aposta, classificado, avanço no chaveamento, campeão, Caça-Talentos, venda de reservas, contratação, troca concluída, eliminado, nível de química e filosofia do técnico), cada uma isolada e desenhada a partir de um único tempo `t`, com slider e `?s=<id>&v=<versão>&t=<ms>` para congelar um instante. Só entram no jogo as aprovadas (hoje, além da cerimônia de Turbinar, o resultado das missões e, desde 2026-11-14, a troca do trio de Únicas ao tocar no leque do Início do celular; o usuário tirou as demais em 2026-11-10). As regras, a receita para criar uma e o estado de cada uma estão em [ANIMACOES.md](../ANIMACOES.md).

**Troca de aba da barra (pedido do usuário, 2026-11-27; refeita em 2026-11-28 porque o deslize fazia o fundo e as barras se mexerem):** só no celular, ao tocar ou arrastar para outra aba, a tela nova desliza 28px do lado da aba tocada, com fade de 35% a 100%, em 220ms. No PC a troca continua seca. É `useTabSlide` (`lib/useTabSlide.ts`), usado no `App.tsx` sobre o wrapper das telas, com a Web Animations API no mesmo elemento, sem remontar nada. O deslize é `left` num wrapper `position: relative`, nunca `transform`: `transform` ou `filter` no wrapper fazem dele a referência de todo filho `position: fixed`, e os fundos (Temporada, arte do Início), as barras de ação e os rodapés fixos deslizavam e davam um salto no fim. Com `left` os fixos ficam parados e só o conteúdo anda. O cabeçalho do Início (`<header data-tab-slide>` do `AccountHeader`, fora do wrapper e sem filho fixo) recebe o mesmo movimento por `transform`. Durante a animação `overflow-x: clip` no pai do wrapper (`#root`) corta a sobra de 28px: no celular qualquer sobra de largura, mesmo cortada no `html`, alarga a janela e a página inteira, barra de baixo incluída, encolhe e pula. Nunca anime `transform`, `filter` ou `perspective` num ancestral de tela.

### 2.6 Camadas (z-index)

Use os tokens, nunca números soltos (`z-[70]`, `z-[100]`). No Tailwind: `z-(--ui-z-modal)`.

| Token | Valor | Uso |
|---|---|---|
| `--ui-z-base` | 0 | conteúdo |
| `--ui-z-raised` | 1 | sobreposição dentro de um componente |
| `--ui-z-sticky` | 10 | barra superior e cabeçalhos fixos |
| `--ui-z-dropdown` | 20 | menus e popovers |
| `--ui-z-action-bar` | 30 | `FixedActionBar` e navegação inferior |
| `--ui-z-overlay` | 40 | telas cheias que não são diálogo |
| `--ui-z-modal` | 50 | `GameModal` e `ConfirmDialog` |
| `--ui-z-modal-stacked` | 60 | modal aberto sobre outro modal, `ConfirmDialog` |
| `--ui-z-takeover` | 80 | tela cheia que cobre qualquer modal (abertura de pacote, sorteio) |
| `--ui-z-tour` | 85 | `TourLayer`, o destaque do tutorial: acima de qualquer modal, abaixo dos avisos |
| `--ui-z-toast` | 90 | avisos (sonner) |
| `--ui-z-splash` | 100 | splash e abertura de pacote |

**Tela de abertura (splash, `client/index.html`):** fundo do túnel do estádio, sem logo. O progresso é um campo de futebol em SVG desenhado linha a linha conforme o carregamento real, com a porcentagem em Bebas Neue dourada e, abaixo, a fala da etapa em tom de bastidores do clube, como preparação do jogo (placas, álbum, arquivos, loja; nunca mitologia, lendas da Champions nem clima de entrar numa partida) ("Abrindo as portas do clube", "Pintando as placas do estádio", "Arrumando as figurinhas no álbum", "Procurando o seu clube nos arquivos", "Reabastecendo a loja do clube", "Tudo em ordem no clube"), tudo centralizado. Sem brilho nem blur, e com `prefers-reduced-motion` a entrada animada para. Veja `docs/design/features/tela-de-abertura.md`. As falas ficam em `App.tsx` (`InitialDataReady`) e `bootLoader.ts`: mantenha cada uma curta (uma linha em 340px) e no mesmo tom. O progresso vem de `lib/bootLoader.ts` (`runBoot`): fontes de `fonts.css`, a arte das primeiras telas (início, loja, álbum, pacotes, molduras), os dados da conta e a loja (rotações dos banners e fotos das cartas em destaque) rodam em paralelo e a barra é a fração real concluída, nunca um temporizador. Falha de um recurso conta como concluído e há um prazo geral de 10s, depois o jogo abre e o resto segue carregando atrás (`warmAccountScreens`, `warmGameArt`). Com a música ligada e o navegador sem permissão de áudio, a barra dá lugar ao botão "Entrar" (dourado, chanfrado).

### 2.7 Identidade visual: formas chanfradas, cores chapadas, ouro contido e objetos

Vem da Home do celular (ver `docs/design/features/identidade-do-inicio.md`) e vale para o app inteiro. Fica em `identity.css`, só com tokens existentes.

- **Regra do ouro:** o ouro fica para a ação principal, a aba ativa, os números-chave e um traço de destaque. A estrutura comum (placas, faixas, divisórias) usa o filete **neutro**. Se tudo tem borda dourada, nada se destaca.
- **Linguagem chapada (2026-11-13):** cor sólida e opaca, contorno nítido, cantos chanfrados e, nos botões, um lábio sólido embaixo que dá peso. Sem degradê de brilho, translucidez, "vidro" nem enfeites internos: o usuário rejeitou a versão em metal brilhante e vidro por parecer arte genérica de IA.
- **Tokens:** `--ui-metal` (ouro sólido), `--ui-edge` (contorno neutro), `--ui-edge-gold` (contorno dourado), `--ui-steel` (fundo da placa), `--ui-silver` (texto de destaque, classe `.ui-silver`, branco chapado), `--ui-gold-deep` (lábio do botão primário).
- **Placa** (`.ui-plaque`): aço com cantos chanfrados (`--tl`, `--tr`, `--br`, `--bl`) e filete de 1px. `.ui-plaque--slant` inclina as laterais, `.ui-plaque--gold` troca o filete por dourado e `.ui-plaque__clip` recorta uma arte pelo mesmo contorno. O contorno é um `clip-path` nos pseudo-elementos (`::before` filete, `::after` fundo), nunca no elemento, para o anel de foco do teclado continuar visível.
- **Filete** (`.ui-rule`): linha de ouro que some nas pontas, para separar títulos.
- **Reações da partida (2026-11-14):** o leão mascote em 2D vetorial (contorno grosso azul-marinho, cores vivas, ouro e azul-noite da marca) é uma linguagem própria, fora do grafite dos objetos. Arte em `public/reactions/`, componentes em `components/game/MatchReactions.tsx`. Bandeja em folha fixa acima do rodapé, alvos de 80 px com rótulo, e balão de fala só com o personagem (ponta para cima) saindo do lado do time no placar, sem animação além de um fade de 150 ms ao receber (sem movimento, desligado em `prefers-reduced-motion`).
- **Objetos** (`ObjIcon`, `objects.tsx`, arte em `public/objects/`): ícones-objeto em grafite e ouro para destinos e itens (troféu, baú, histórico, moeda, loja (um carrinho), cartas, estádio, pódio, jogadores, missões (pergaminho), presente (caixa de recompensa), passe (credencial com estrela), medalha (conquista), pacote (pacote de cartas selado) e crédito (a moeda da competição, `CoinIcon`: mesmo desenho da moeda da conta, com coroa e estrela no lugar da bola, para as duas moedas serem parentes e não se confundirem)). **Regra de padronização (2026-11-13):** o objeto representa um **destino ou item** quando é a identidade do lugar ou da coisa, em 22px de altura ou mais (abas, atalhos, cabeçalho de seção, cartão de status, selo de campeão, ícone de missão ou recompensa). Ícone pequeno que acompanha texto dentro de um botão, aba, chip ou rótulo (até ~17px) e os controles utilitários (sino, som, cadeado, seta, fechar, busca, filtro, check) continuam com os ícones de linha da biblioteca, no traço e no peso padrão. `size` é a **altura**: todos os objetos usam a mesma altura e a largura segue a proporção, para um objeto largo não parecer menor que um alto. A família foi gerada numa folha só (mesmo acabamento) e recortada com `.agents/skills/ucl-immortals-imagegen/scripts/cut-row.cjs` com `KEEP_ASPECT=1`. Passe, medalha e pacote (2026-11-14) não estão em `UI_OBJECTS`: são imagens de `public/objects/` usadas nas Novidades, geradas com os objetos aprovados como referência. Objeto novo: gere junto com a família ou com a arte aprovada como referência.
- Sem brilho, blur nem sombra de enfeite. O volume vem da forma e do lábio sólido.
- **Temporada (2026-11-13):** cada temporada tem a sua identidade em `SEASON_THEMES` (`shared/game/seasons.ts`): nome, logotipo (`wordmark`, imagem transparente com o "Temporada N" desenhado para ela, nunca texto em fonte comum), arte da faixa (`strip`, abstrata, 2D e plana, 2:1, que cobre a faixa inteira) e os prêmios. No Início do celular a arte da faixa sobe por trás da barra do topo (foto, moedas, sino): `.hm-season__art` é fixa ao viewport, com a altura da barra mais a da faixa, e a máscara esmaece à esquerda (onde ficam os textos) e deixa a barra do topo mais discreta. A tela Temporada e a tela Missões usam `SeasonBanner` (arte só no lado direito, para o logotipo nunca ficar sobre o desenho). O passe (`components/season/`) é uma espinha de níveis no meio, trilha gratuita à esquerda e Imortal à direita: casas de moeda são compactas, de item médias e de cosmético altas e com a etiqueta "Exclusivo". As telas da temporada têm fundo próprio (`SeasonBackdrop`, a arte do tema sobre a cor-base) e os prêmios do ranking ficam em `SeasonPrizes`: campeão em painel, 2º e 3º lado a lado, 4º ao 10º em tabela. Os destaques da temporada ficam numa fileira que rola, acima das trilhas. Todo cosmético do passe tem **visualização em tela cheia** (`PassRewardPreview`, modal `full`): moldura no avatar do jogador com o fundo dela, capa como cabeçalho do perfil, estilo de nome no nome dele e gramado em `PitchPreview`. Abre pelo olho no canto da casa ou tocando no destaque, e resgatar continua na casa do passe.

---
