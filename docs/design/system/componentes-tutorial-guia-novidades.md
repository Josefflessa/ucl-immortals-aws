# Design system: 3. Componentes: tutorial, Guia, Novidades e utilitários

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

### Destaque do tutorial (`TourLayer`)

`client/src/design-system/tour.tsx` e `tour.css`. Guia o jogador passo a passo apontando elementos reais da tela. Foi aprovado como prévia em `#proposta-tutorial` antes de ligar (preferência de 2026-10-31 e 2026-11-10).

- **Alvo:** o elemento recebe `data-tour="nome"` e o passo aponta o nome. Nunca coordenadas, porque o celular muda o layout. Quem marca a tela é a própria tela.
- **Aparência:** véu escuro chapado em quatro retângulos em volta do alvo (sem blur), contorno de 2 px dourado no alvo (sem brilho, sem sombra), placa chanfrada neutra com seta e texto. O ouro aparece só no contorno e no botão primário.
- **Bloqueio:** o resto da tela fica inerte, só o alvo responde (o recorte não cobre o alvo e o contorno não captura toque).
- **Avanço:** `tap` (toque no alvo), `button` (botão da placa) ou `state` (quem usa avança quando o jogo muda de estado).
- **Sempre pulável:** "Sair do tutorial" com confirmação curta, Escape pede para sair, "Voltar" volta um passo.
- **Degrada:** se o alvo não aparece em 1,6 s, o passo vira só a placa, **sem véu e sem travar a rolagem** (o jogo continua todo à mão, com "Continuar" e "Entendi"), e registra `console.warn` e `onTargetMissing`. Um alvo mais alto que a tela também libera a rolagem. A placa nunca cobre o alvo: se não cabe nem acima nem abaixo, vai para o lado com mais espaço, encolhe e rola por dentro.
- **Modais:** a camada é um portal em `document.body` com `pointer-events` próprios, então funciona sobre `GameModal` (Radix põe `pointer-events: none` no body). Verificado na prévia.
- **Movimento:** a placa entra com `opacity` e `transform` em 160 ms. Com `prefers-reduced-motion`, sem animação.
- **Acessibilidade:** a placa é `role="dialog"`, recebe o foco a cada passo e o texto é lido pelo leitor de tela.
- **Tela fixa (2026-11-14):** enquanto o passo conduz, nada rola. O `html` fica com `overflow: hidden` e `wheel`, `touchmove` e as teclas de rolagem são bloqueados, menos sobre a placa. `free` no passo tira o véu e devolve a rolagem, para quando a pessoa age sozinha (várias escolhas seguidas). A placa de um passo livre tem "Entendi", que a recolhe numa bolinha "?" arrastável, para não cobrir o que a pessoa precisa tocar.
- **Janela baixa (2026-11-14):** a placa tem `max-height` de `100dvh - 16px`, o texto rola dentro dela e a linha de botões fica sempre à vista. Abaixo de 560 px de altura, título e texto encolhem. Conferido em 800×330.
- **Barras fixas (2026-11-14):** o contorno e o recorte do alvo são cortados onde começam o cabeçalho do topo, a barra de abas e a barra de ação fixa de baixo, a não ser que o próprio alvo seja uma delas. Um `Modal` do design system não se fecha ao tocar na placa do tutorial.
- **Alvo que ocupa a tela (2026-11-14):** se não há espaço útil nem acima nem abaixo do alvo (menos de 200 px, ou a altura da placa se for menor), a placa fica inteira na base, por cima do alvo e acima da barra de ação, em vez de espremida numa faixa. Prefira apontar uma parte do alvo (a fileira de treinadores, não o painel inteiro).
- **Ocultar em qualquer passo (2026-11-14):** todo passo tem "Ocultar" (nos passos livres, "Entendi"). Ele recolhe a placa numa bolinha "?" arrastável, tira o véu e libera a rolagem, para a pessoa olhar a tela à vontade. Tocar a bolinha traz a placa de volta, e ao mudar de passo ela reaparece sozinha.
- **Voltar e concluir:** `canBack` desliga o Voltar no primeiro passo de cada tela, e `onFinish` é o "Concluir" do último passo (sem ele, concluir é sair).
- **Nunca em sala online:** o draft tem relógio no servidor. Quem monta o `TourLayer` só o faz em `mode === 'solo'`.

### Guia (`client/src/components/guide/`)

Tela com o cartão **Partida de treino** (`TrainingCta`, placa de destaque com o objeto do guia e o botão) e abaixo a **Consulta do jogo** (`ReferenceView`): busca, três seções em abas (linha com o item ativo sublinhado) e uma grade de cartões. Cada cartão abre o detalhe num `GameModal` (`wide`), com os cartões internos no vocabulário dos modais (`rounded-lg`, `--ui-surface-2`). Links dentro do modal empilham, e a seta no cabeçalho volta um passo. Celular: seções com mais de 12 itens mostram 12 e o botão "Mostrar mais".

Regra visual da Consulta: pessoa vira **foto** (técnico em retrato, moldura na cor dele), filosofia vira **emblema** hexagonal (aro na cor do técnico da escola), característica vira o **selo**, custo vira **ícone** (créditos, vitórias). Todo bloco de texto é um cartão com a regra em destaque (números na cor do item), notas em lista e links com foto ou emblema. Dados rápidos são quadros verticais com ícone grande. A árvore da filosofia é o tabuleiro real da competição (`CoachMasteryTree` com `inline`, nós coloridos). O nome do Princípio na Consulta é "nó da filosofia do técnico". Os dados vêm de `shared/game/reference/` e a arte própria de `client/public/consulta/`. Spec: `docs/design/features/consulta-do-jogo.md`.

### Novidades (patch notes)

Tela própria no padrão das páginas da conta (`NovidadesPage`, fase `novidades`, também para visitante), com os componentes de `client/src/components/novidades/` (`NovidadesPanel`, `NovidadesParts`, `NovidadesDestaqueModal`, `NovidadesPrompt`). Uma versão por **semana** (segunda a domingo), mostrada como intervalo ("9 a 15 de novembro").
- **Topo:** a versão mais recente numa placa dourada com a capa (ou, sem capa, a arte dos três primeiros itens), o título e a contagem por tipo, sem repetir as frases que a lista traz logo ao lado. Abaixo, abas sublinhadas (`ui-tabs--equal`) filtram por tipo (Tudo, Novidades, Equilíbrio, Correções) e mostram o total de cada um (some no celular estreito). No PC, hero e filtro ficam numa lateral fixa. A lista abre em "Nesta atualização" e segue em "Atualizações anteriores", agrupadas por mês numa linha do tempo (fio com um losango por semana, só do `sm` para cima).
- **Versão:** bloco recolhível (`VersionBlock`, placa neutra) com imagem (a da versão ou a do primeiro item), título, intervalo, as duas primeiras frases como prévia (somem ao abrir) e a contagem por tipo. A mais recente começa aberta. Dentro, os itens agrupados por tipo, cada um com uma frase curta, imagem pequena opcional (arte do próprio jogo, `webp`, carregada só ao abrir) e, quando há `detalhe`, a linha inteira abre a explicação (frases curtas com as regras e os números) e o botão "ABRIR →" para a tela. Sem blocos de antes e depois: o antes entra em prosa no detalhe.
- **Ponto de novidade** (`NewDot`, bolinha dourada, sem número): na entrada "Novidades" do perfil, no ícone do topo do visitante e no atalho "Novidades" do lado esquerdo do palco do Início no celular (`HomeMobile`, objeto `novidades.webp`, sem cadeado, abaixo de Histórico; o lado direito fica para o Guia). No palco, os atalhos usam todos a mesma bolinha vermelha com número (`hm-badge`, como o Inventário): Novidades (versões não vistas), Conquistas (prêmios esperando resgate) e Inventário. O pacote diário usa a bolinha dourada de "disponível" e mostra **um pacote por unidade a receber** (`DailyPacks`, de 1 a 4 pacotes sobrepostos em leque), não um texto "×2". Some ao abrir a tela, mas as versões novas continuam marcadas dentro dela nessa visita. O "já viu" é local (`client/src/lib/patchNotesSeen.ts`).
- **Aviso ao entrar:** só para versão com `destaque`, no Início, no máximo um por dia e um por versão, pela fila `client/src/lib/entryPrompts.ts` (depois do convite de sala e das concessões do álbum). Modal `md` com a imagem, as três primeiras linhas e "Ver tudo".
- Sem brilho, blur nem animação de entrada. Prévia dev: `#proposta-novidades`. Regras de produto em `docs/design/features/patch-notes.md`.

### Utilitários de layout

| Classe | Comportamento |
|---|---|
| `.ui-stack` | coluna com 16px de espaço |
| `.ui-cluster` | linha que quebra, com 10px de espaço |
| `.ui-kicker` | kicker |
| `.ui-section-label` | rótulo de seção |
| `.ui-text-body` | parágrafo |
| `.ui-text-meta` | metadado |
| `.ui-gesture-surface` | sem seleção de texto em superfícies de arrastar |

---
