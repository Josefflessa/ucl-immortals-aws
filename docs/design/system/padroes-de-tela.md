# Design system: 4. Padrões de tela (inclui 4.1 PC, 4.1b, 4.2 Início no PC)

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

## 4. Padrões de tela

**Telas de fluxo (setup, draft, revisão):**
1. `TopBar` só com Sair (`title=""` remove a marca inteira: logo e nome; nem o nome da etapa, como "Draft", aparece ali). As telas de conta e de relatório mantêm a marca.
2. `PageContainer` com largura fixa para o fluxo inteiro.
3. `SectionHeader` com o título e uma frase de descrição.
4. O conteúdo.
5. `FixedActionBar` com Voltar e o próximo passo.

O botão principal diz o próximo passo ("Escolher formação →"), não "Continuar".

**Aba Cosméticos do Inventário (2026-11-15):** a antiga etapa "Cosméticos" da competição (fase `pitch`, `PitchPage`) foi removida. Em `components/inventory/CosmeticsInventory.tsx` um seletor segmentado Perfil e Competição no topo e, logo abaixo, as abas do jogo (`Tabs`, `ui-tabs--equal`) com os tipos da seção, sem título nem texto no meio. O usuário reprovou, em 2026-11-15, o `Select` agrupado, as pílulas e as duas seções empilhadas. Fotos ganham o seletor Personagens, Jogadores e Escudos do Personalizar, e personagens não mostram nome. Cada tipo é uma grade paginada (`ChoiceGrid`, `tileClass` e `SelectedMark` do `AppearanceEditor`, 6 por página). Tocar num item abre um `GameModal` com a prévia, "Como foi obtido" (`cosmeticInfo` em `shared/game/cosmeticOrigin.ts`) e uma ação: nos itens de perfil, "Equipar no perfil" abre o Personalizar já na categoria do item (`initialCategory`), nos de competição, "Equipar" grava na hora (gramado em `equip-pitch`, tela de gol em `PATCH /api/account/profile`). Reações têm as 8 vagas (`ReactionSlotsPicker`) e a lista das ganhas, com a origem. `ReactionSlotsPicker`: com só as 8 iniciais a troca é de vaga com vaga, e a lista de reações só aparece quando sobra alguma. `PitchPicker` e `CosmeticTypeTile` ficam só para as páginas de teste (`#proposta-gramado`, `#proposta-cosmeticos`).

### 4.1 PC (1280px para cima, 2026-11-15)

O celular e o tablet (abaixo de 1280px) estão aprovados e **não mudam**: tudo do PC entra por `xl:`, `2xl:` ou `@media (min-width: 1280px)`. Nunca altere uma classe sem prefixo, `sm:`, `md:` ou `lg:` para desenhar o PC. Para reorganizar, acrescente a variante `xl:` por cima, ou faça duas versões (`hidden xl:block` e `xl:hidden`). O PC é desenhado para a largura, não é o celular esticado.

- **Largura:** `--ui-content-max` e `--ui-page-wide` sobem para 1440px a partir de 1536px e 1640px a partir de 1920px (`--ui-gutter` 40 e 48px, `--ui-rail-w` 380 e 420px). `PageContainer`, `FixedActionBar` e o cabeçalho da conta seguem. `--ui-rail-w` só existe de 1536px para cima: em `grid-cols-[…]` use `var(--ui-rail-w,340px)`.
- **`SplitLayout`** (`primitives.tsx`, `.ui-split` e `.ui-split__rail`): conteúdo mais uma lateral fixa (resumo, filtros, detalhe). Abaixo de 1280px a lateral empilha. `railLeft` põe a lateral à esquerda e `railDesktopOnly` esconde a lateral no celular (quando ela repete algo que o celular já mostra em outro lugar).
- **`.ui-fill-grid`** (`--ui-fill-min`): grade que enche a largura com tantas colunas quanto couberem, sem linha órfã. Como não tem media query, aplique-a só com `xl:` no PC.
- **Barra de ação:** no PC, `contentClassName="xl:justify-between"` com Voltar à esquerda e o botão principal de largura fixa (340px) à direita.
- **Atalhos de teclado (Início, `HomeDashboard`):** `Enter` continua ou joga, `N` nova campanha, `A` álbum, `I` inventário, `E` evento principal, `M` mini-eventos, `D` recompensa diária, `T` temporada, `R` rankings, `C` conquistas, `H` histórico, `G` como jogar, `V` novidades. Cada atalho aparece num `Hotkey` (`kbd` chapado) no canto do cartão. Só valem com o Início à vista, sem diálogo aberto e sem foco em campo, botão, link ou aba.
- **Por tela:**
  - *Início:* tem componente próprio (`HomeDesktop`, 4.2). O cabeçalho do PC mostra só o sino e o som (eventos e recompensa diária ficam no Início) e o aviso "Moedas em dobro" deixou de ser uma faixa no PC (o ×2 da placa de moedas continua abrindo a explicação).
  - *Mercado (a antiga Loja):* os 5 pacotes numa linha, hero dos banners maior, cartas em destaque em 5 colunas (6 em 2xl). A Loja abre num hub de três faixas padronizadas, uma por vendedor (Pacotes e Amuletos, Banners, Cosméticos): moldura dourada de cantos cortados (a mesma da fala), fundo em degradê com a cor do vendedor e listras, título em fonte de display dourada com subtítulo à esquerda e o busto recortado do vendedor (`/shop/<id>-bust.webp`) à direita, saindo um pouco por cima da faixa. Cada faixa abre a cena do vendedor em tela cheia e estática (`ShopKeeper`: arte retrato no celular e larga no PC, trocadas por `min-aspect-ratio`), com Voltar no topo, a fala do vendedor (cena com vídeo em loop (`/shop/<id>.mp4`, sem som, o mesmo para PC e celular, recortado para caber) e `/shop/<id>-poster.webp` extraído do primeiro quadro do MP4 final, que aparece até o vídeo tocar. Ao trocar o vídeo, extraia o pôster novamente para preservar a continuidade de cor e enquadramento (sem vídeo, ou com movimento reduzido, fica a arte parada `-portrait.webp` ou `-wide.webp`), `ShopKeeperDialog` (falas em `shopkeeperScripts.ts`: apresentação na 1ª visita, um capítulo da história por visita (dez por vendedor, cada história independente e apoiada no que a cena mostra, e depois falas de epílogo em rodízio), saudação por hora e saldo, comentário ao fechar uma loja; contagem de visitas no localStorage por conta; Barney diz "carta", nunca "figurinha"): caixa de grafite com cantos cortados e borda dourada, retrato redondo do vendedor recortado da cena e etiqueta inclinada com o nome, texto digitado com a voz de cada um, toque termina a fala e passa para a próxima) e um botão por loja embaixo (o do Barbudo tem Pacotes e Amuletos). No PC (xl) títulos, fala e botões crescem. A cena ocupa o espaço abaixo do cabeçalho sem rolar a página. O conteúdo da loja continua rolando dentro do modal. As imagens do hub e das cenas (busto, poster, retrato) são preparadas na abertura (`MERCHANT_ART` em `appPrefetch.ts`, só com conta e fora de conexão lenta). Os vídeos e as músicas são baixados durante a abertura com conta, ou após o login de um visitante, e ficam prontos para as cenas em memória. Cada loja abre num modal. O vídeo pausa e o quadro atual vira uma imagem estática atrás do modal. Ao fechar, o vídeo retoma do mesmo ponto. Se ainda não houver um quadro disponível, aparece o pôster inicial.
  - *Inventário:* grade `auto-fill`, resumo dos pacotes e 4 colunas nos cosméticos.
  - *Rankings:* lateral com o banner da temporada e "Sua posição".
  - *Social:* amigos e pedidos em 3 colunas (4 em 2xl), conversas com lista de 380px e painel ao lado.
  - *Histórico:* lateral com temporada e total.
  - *Álbum:* lateral fixa de 272px com busca e filtros, grade de 6 colunas em 1440px e 8 em 1920px (a carta não muda de tamanho). A ficha do jogador fica docada ao lado do Catálogo a partir de 1536px (`AlbumListLayout` e `useElementWidth` em `AlbumControls.tsx`).
  - *Eventos:* abas em menu lateral e mini-eventos em 2 colunas.
  - *Temporada:* passe com lateral à esquerda, missões do dia e da semana lado a lado.
  - *Conquistas:* categorias em menu lateral fixo.
  - *Novidades:* lateral com a versão mais recente e o filtro.
  - *Guia:* lista da Consulta de 400px à esquerda e detalhe à direita.
  - *Fluxo da competição:* nível com lista mais painel do nível escolhido (`DifficultyStage`), escudos e treinadores em grade larga, formação e formato com resumo lateral, e as telas de draft, revisão, partida e relatório usando a largura do tokens.

### 4.1b Botões de ação da Início (2026-11-21)

Os botões de ação do Início (Jogar solo ou Continuar, Multiplayer, Personalizado, Nova campanha) usam placas de arte feitas com IA, no celular e no PC (`homeMobile.css`, bloco "Botões da Home"). O primário é a placa de ouro com louros nas pontas (`/buttons/btn-primary.webp`) e os secundários são a placa grafite com filete de ouro e pontas enxutas (`/buttons/btn-quiet.webp`). A arte entra por `border-image`: só as pontas têm desenho e o miolo liso estica, então o botão serve para qualquer largura. A ponta mede a altura do botão vezes a proporção da arte (`--cta-h` e `--qh`), e o texto é do botão. A primeira versão, feita só com CSS (hachura, ranhuras e rebites), foi rejeitada por parecer genérica. O tablet (`HomeDashboard`) ainda usa o botão padrão do sistema.

### 4.2 Início no PC (2026-11-15)

`client/src/components/home/HomeDesktop.tsx` e `homeDesktop.css`, de 1280px para cima, com e sem conta. Abaixo de 1280px vale só o `HomeMobile`, centralizado (máx. 36rem) em tablets e janelas estreitas (o painel do tablet foi removido em 2026-11-29 a pedido do usuário, ficou uma tela a menos para manter). `HomeDashboard` carrega os dados e escolhe por `matchMedia` e monta só um deles.
- **Mesma família do celular:** campo, escudo (ou o trio de Únicas do dia) de pé no ponto central, título da campanha, informação de momento e dificuldade, botão principal e secundário, e os destinos nas laterais. Reaproveita `EventRow`, `DailyPacks` e as classes `hm-*` do celular.
- **Temporada em card (2026-11-15):** o usuário preferiu o card à faixa integrada ao cabeçalho. Placa chanfrada com a arte do tema à direita, logotipo, restam, ranking e pontos, maior que as placas de evento ao lado. O cabeçalho continua opaco.
- **Campo de ponta a ponta:** `public/stadiums/home-pitch-wide.webp` (3:2, gerada com o Codex a partir do campo do celular, ponto central a 64,8% da altura), ancorada pela base do escudo como no celular, nítida, sem máscara nem vinheta (o usuário rejeitou o escurecimento em degradê no PC em 2026-11-15). Entra na pré-carga só no PC (`WIDE_HOME_ART` em `appPrefetch.ts`). `homeMobile.css` põe `position: relative` em toda imagem do herói que não seja `.hm-scene`: a cena larga (`.hd-scene`) reforça `position: absolute`.
- **Laterais:** quatro destinos de cada lado em placas chanfradas para o centro (Álbum com barra de progresso, Conquistas com a bolinha de prêmios, Histórico, Novidades, e do outro lado Recompensa diária, Inventário, Rankings, Guia). Cada placa mostra o atalho de teclado no canto. O contorno dourado aparece só no hover, no foco e na recompensa disponível.
- **Altura:** o Início ocupa o que sobra da janela sob o cabeçalho (`home-fit-desktop` no `html` tira a rolagem sobrando), com mínimo de 620px, e degraus de altura em 820px e 700px.
- **Visitante:** as mesmas placas com cadeado.
