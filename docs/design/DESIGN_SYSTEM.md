# Design system do UCL Immortals

Referência única da interface do jogo: tokens, componentes, layout e textos.

- **Código:** `client/src/design-system/` (`tokens.css`, `identity.css`, `primitives.tsx`, `objects.tsx`, `patterns.tsx`, `index.ts`).
- **Ponte com o Tailwind:** `client/src/index.css` (bloco `@theme inline`).
- **Escopo:** o sistema cobre a "moldura" da interface: páginas, painéis, botões, abas, modais e textos. Cartas de jogador, escudos, estádios, retratos e a arte de raridade têm a própria linguagem visual e ficam fora dele.

Importe sempre de `@/design-system` (ou `../design-system`):

```tsx
import { Button, Panel, PanelHeader, PanelTitle, PanelBody, SectionHeader } from '@/design-system';
```

---

## 1. Princípios

1. **Escuro, dourado e esportivo.** O fundo é quase preto, o dourado é a marca e a Bebas Neue faz os títulos. A cor forte fica reservada para ação e destaque. Todo o resto é neutro.
2. **Uma ação principal por tela.** Só um botão `primary` visível por vez, em geral na `FixedActionBar`.
3. **Hierarquia pelo tamanho e pela fonte, não pela cor.** Os títulos usam a fonte display; rótulos usam caixa alta pequena com tracking; o texto de leitura usa Inter em caixa normal.
4. **Token antes de valor solto.** Para tamanho, espaço, cor, raio, sombra ou camada, use o token. Um valor em px no código de uma tela é exceção e precisa de motivo.
5. **Mobile primeiro.** Alvo de toque mínimo de 44px. Nada pode exigir rolagem horizontal da página.

---

## 2. Tokens

Todos os tokens ficam em `:root` dentro de `tokens.css`. No CSS, use `var(--ui-…)`. No Tailwind, use a utilidade da ponte quando ela existir (`text-label`) ou o valor arbitrário com variável (`bg-(--ui-surface-2)`, `z-(--ui-z-modal)`).

### 2.1 Cores

**Superfícies**, da mais funda para a mais alta:

| Token | Valor | Uso |
|---|---|---|
| `--ui-bg` | #080810 | fundo da página |
| `--ui-bg-raised` | #0b0b14 | barra superior, modal |
| `--ui-surface-inset` | #08080f | campos de texto, áreas rebaixadas |
| `--ui-surface-1` | #0f0f1a | painel padrão, cartão de escolha |
| `--ui-surface-2` | #14142a | painel de destaque, hover, cabeçalho de modal |
| `--ui-surface-3` | #1a1a2a | hover forte, trilho de progresso, skeleton |

Os aliases antigos (`--ui-surface`, `--ui-surface-muted`, `--ui-surface-strong`, `--ui-panel-inset`) continuam valendo, mas o código novo deve usar os nomes numerados.

**Linhas:** `--ui-line-subtle` (borda padrão de painel), `--ui-line` (campos, bordas tracejadas), `--ui-line-strong` (hover, botão secundário) e `--ui-focus` (anel de foco do teclado).

**Texto**, do mais forte para o mais fraco:

| Token | Uso |
|---|---|
| `--ui-text` | títulos e valores |
| `--ui-text-soft` | texto de leitura e títulos de painel |
| `--ui-text-muted` | descrições, metadados e rótulos |
| `--ui-text-faint` | placeholder e informação terciária. Passa no AA (4.5:1 ou mais), mas é o tom mais fraco: não use em informação principal |

**Marca:**

| Token | Uso |
|---|---|
| `--ui-brand` | borda e indicador ativo |
| `--ui-brand-strong` | texto dourado e botão primário |
| `--ui-brand-hover` | hover do botão primário |
| `--ui-brand-soft` | fundo de badge e destaque suave |
| `--ui-brand-line` | borda dourada translúcida (painel de destaque, modal) |
| `--ui-brand-ink` | texto sobre o dourado |

**Estados:** cada um tem a cor principal, o fundo suave (`-soft`) e a borda (`-line`).

| Estado | Token | Quando |
|---|---|---|
| Informação | `--ui-info`, `--ui-info-soft`, `--ui-info-line` | dicas e neutros com destaque |
| Sucesso / vantagem | `--ui-success` | ganho, confirmação, "vantagem contra", química alta |
| Atenção | `--ui-warning` | limite próximo, "um pouco menos" |
| Perigo | `--ui-danger` | erro, derrota, ação destrutiva |
| Cautela / desvantagem | `--ui-caution` | "desvantagem contra", negativos leves que não são erro |
| Ao vivo | `--ui-live` | partida em andamento |

**Preenchimentos sólidos de botão:** `--ui-success-hover` e `--ui-success-ink`; `--ui-cyan`, `--ui-cyan-hover` e `--ui-cyan-ink` (botão `info`); `--ui-danger-fill`, `--ui-danger-fill-hover` e `--ui-danger-ink`.

**Jogo:** `--match-home` e `--match-away` são as cores dos lados da partida (não são cores da marca). As raridades vão de `--rarity-bronze` até `--rarity-immortal`.

> Vantagem usa sempre `--ui-success` e desvantagem usa `--ui-caution` (laranja). Não crie verdes, laranjas ou vermelhos novos (`#5EDB82`, `#22C55E`, `#F97316` etc.).

### 2.2 Tipografia

Há três famílias:

| Token | Fonte | Uso |
|---|---|---|
| `--font-display` | Bebas Neue | títulos de página, de modal e de cartão; números grandes; botão grande |
| `--font-ui` | Inter | todo o resto da interface (padrão do `body`) |
| `--font-game` | Rajdhani | números e rótulos de jogo (atributos, placares compactos); classe `font-game` |

**Escala de tamanhos.** 10px é o piso para texto que precisa ser lido.

| Token | Tailwind | px | Papel |
|---|---|---|---|
| `--ui-fs-micro` | `text-micro` | 10 | badge, contador, meta mínima |
| `--ui-fs-caption` | `text-caption` | 11 | kicker, rótulo de seção, aba, rótulo de campo |
| `--ui-fs-label` | `text-label` | 12 | título de painel, texto de tabela, dica de campo |
| `--ui-fs-body-sm` | `text-body-sm` | 13 | botão, texto denso, banner |
| `--ui-fs-body` | `text-body` | 14 | texto de leitura padrão |
| `--ui-fs-lead` | `text-lead` | 15 | subtítulo de página |
| `--ui-fs-title-sm` | `text-title-sm` | 18 | marca, título de cartão (display) |
| `--ui-fs-title` | `text-title` | 20 | título de estado vazio, botão grande, saldo |
| `--ui-fs-title-lg` | `text-title-lg` | 22 | título de modal |
| `--ui-fs-heading` | `text-heading` | 28 | título de seção dentro da página |
| `--ui-fs-display` | `text-display` | 30–46 | título da página (um por tela) |

**Entrelinha:** `--ui-leading-none` (1, títulos display), `--ui-leading-tight` (1.2, rótulos), `--ui-leading-snug` (1.4, texto denso) e `--ui-leading-normal` (1.55, parágrafos). No Tailwind: `leading-ui-*`.

**Peso:** `--ui-weight-regular` 400, `-medium` 500, `-semibold` 600, `-bold` 700 e `-heavy` 800. A Bebas Neue tem um peso só (400).

**Tracking**, para texto em caixa alta. No Tailwind: `tracking-display`, `tracking-caps` etc.

| Token | em | Uso |
|---|---|---|
| `--ui-tracking-display` | 0.045 | título de página |
| `--ui-tracking-tight-caps` | 0.06 | aba |
| `--ui-tracking-caps` | 0.08 | botão, badge, título de modal |
| `--ui-tracking-wide-caps` | 0.12 | título de painel, rótulo de seção, rótulo de métrica |
| `--ui-tracking-kicker` | 0.14 | kicker acima de título |

**Receitas de texto:**

| Papel | Receita |
|---|---|
| Título da página | `SectionHeader` (h1, `--ui-fs-display`, Bebas) |
| Título de seção | `SectionHeader level="section"` (h2, 28px) |
| Kicker | `.ui-kicker`: 11px, heavy, caixa alta, dourado |
| Rótulo de seção | `.ui-section-label`: 11px, heavy, caixa alta, cinza |
| Título de painel | `PanelTitle`: 12px, heavy, caixa alta |
| Parágrafo | `.ui-text-body`: 14px, `--ui-text-soft`, 1.55 |
| Metadado | `.ui-text-meta`: 12px, `--ui-text-muted` |

### 2.3 Espaçamento

A base é de 4px. Os meios passos (6, 10, 14, 18 e 22) servem só para miolo denso de componente. Para o layout da página, use os passos inteiros.

| Token | px | | Token | px |
|---|---|---|---|---|
| `--ui-space-0-5` | 2 | | `--ui-space-4` | 16 |
| `--ui-space-1` | 4 | | `--ui-space-4-5` | 18 |
| `--ui-space-1-5` | 6 | | `--ui-space-5` | 20 |
| `--ui-space-2` | 8 | | `--ui-space-5-5` | 22 |
| `--ui-space-2-5` | 10 | | `--ui-space-6` | 24 |
| `--ui-space-3` | 12 | | `--ui-space-8` | 32 |
| `--ui-space-3-5` | 14 | | `--ui-space-10` | 40 |
| | | | `--ui-space-12` | 48 |
| | | | `--ui-space-16` | 64 |

Equivalência com o Tailwind: `gap-4` vale 16px, que é `--ui-space-4`. As classes `p-*`, `gap-*` e `m-*` do Tailwind usam a mesma base de 4px, então `gap-3` e `p-4` já estão na escala. Evite valores arbitrários como `gap-[13px]`.

**Ritmo vertical recomendado:**

| Distância | Valor |
|---|---|
| Entre seções de página | 32px (`space-8`) |
| Entre painéis de uma mesma seção | 16px (`space-4`) |
| Dentro de um painel | 12–16px |
| Entre um rótulo e o seu valor | 4–6px |

### 2.4 Layout

| Token | Valor | Uso |
|---|---|---|
| `--ui-content-max` | 1200px | largura padrão de `PageContainer` |
| `--ui-page-narrow` | 760px | `PageContainer narrow`: formulários, escolha única, leitura |
| `--ui-page-wide` | 1280px | reservado. Hoje `PageContainer wide` continua limitado a `--ui-content-max` (1200px), igual ao padrão |
| `--ui-measure` | 680px | largura máxima de um parágrafo |
| `--ui-gutter` | 16 / 24 / 32px | margem lateral (mobile, ≥640px, ≥1024px) |
| `--ui-page-top` / `--ui-page-bottom` | 20–32 / 48px | respiro do topo e do pé da página |
| `--ui-topbar-h` | 64px | altura da barra superior |
| `--ui-modal-w-sm` / `--ui-modal-w` / `--ui-modal-w-wide` / `--ui-modal-w-xl` | 400 / 560 / 760 / 1180px | largura dos modais (`sm`, `md`, `wide`, `xl`) |

**Breakpoints em uso:**

| Largura | Comportamento |
|---|---|
| < 640px | celular: uma coluna e barra de ação fixa |
| ≥ 640px | `sm`: duas colunas em grades de escolha |
| ≥ 900px | grades largas (mercado, revisão) |
| ≥ 1024px | `lg`: três colunas e coluna lateral |
| ≥ 1280px | `xl`: o PC. Abas laterais (`ui-tabs--side`), navegação de texto no cabeçalho e as laterais fixas da seção "PC" (4.1) |
| ≥ 1536px | `2xl`: conteúdo de 1440px, mais colunas nas grades |
| ≥ 1920px | conteúdo de 1640px |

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

**Movimento:** `--ui-duration-fast` 120ms (hover de ícone), `--ui-duration-standard` 220ms (padrão) e `--ui-duration-emphasis` 360ms (entrada de painel ou modal). As curvas são `--ui-ease-out` (entradas) e `--ui-ease-standard`. Com `prefers-reduced-motion`, as animações de interface são desligadas no fim do `tokens.css`. A página dev `#animacoes` (`pages/dev/MotionPreviewPage.tsx`, componentes em `components/motion/`) reúne as animações propostas (saldo, treino, evoluir projeto, missão concluída, aposta, classificado, avanço no chaveamento, campeão, Caça-Talentos, venda de reservas, contratação, troca concluída, eliminado, nível de química e filosofia do técnico), cada uma isolada e desenhada a partir de um único tempo `t`, com slider e `?s=<id>&v=<versão>&t=<ms>` para congelar um instante. Só entram no jogo as aprovadas (hoje, além da cerimônia de Turbinar, o resultado das missões e, desde 2026-11-14, a troca do trio de Únicas ao tocar no leque do Início do celular; o usuário tirou as demais em 2026-11-10). As regras, a receita para criar uma e o estado de cada uma estão em [ANIMACOES.md](ANIMACOES.md).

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

**Tela de abertura (splash, `client/index.html`):** fundo do túnel do estádio, logo, uma barra de progresso real (trilho de 4px, preenchimento em ouro, mensagem clara da etapa, como "Carregando o estádio, a loja e o álbum", e porcentagem em Rajdhani). Sem brilho, sem blur e sem movimento enfeitado: só o preenchimento anda, e para `prefers-reduced-motion` ele salta sem transição. O progresso vem de `lib/bootLoader.ts` (`runBoot`): fontes de `fonts.css`, a arte das primeiras telas (início, loja, álbum, pacotes, molduras), os dados da conta e a loja (rotações dos banners e fotos das cartas em destaque) rodam em paralelo e a barra é a fração real concluída, nunca um temporizador. Falha de um recurso conta como concluído e há um prazo geral de 10s, depois o jogo abre e o resto segue carregando atrás (`warmAccountScreens`, `warmGameArt`). Com a música ligada e o navegador sem permissão de áudio, a barra dá lugar ao botão "Entrar" (dourado, chanfrado).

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

## 3. Componentes

Todos são exportados por `client/src/design-system/index.ts`. A classe CSS entre parênteses serve para quando o markup não pode usar o componente React (por exemplo, dentro de Radix ou de uma lista que já existe).

### Estrutura de página

**`AppShell`** (`.ui-app`): a raiz da tela.
- `immersive`: escurece o fundo.
- `backgroundImage`: imagem de fundo com degradê.

**`TopBar`** (`.ui-topbar`): barra superior das telas de fluxo (setup, draft, liga). Aceita `title`, `subtitle` (linha pequena embaixo), `center` (ex.: saldo), `right` (ex.: Sair) e `playerName`.

**`PageContainer`** (`.ui-page`): centraliza o conteúdo e aplica o gutter. Tem três larguras:

| Variante | Largura | Quando usar |
|---|---|---|
| padrão | 1200px | grades de escolha |
| `narrow` | 760px | uma coluna, formulário |
| `wide` | 1200px (limitado por `--ui-content-max`) | o mesmo que o padrão; telas do fluxo usam por convenção |

Todas as telas de um mesmo fluxo usam a mesma largura.

**`SectionHeader`**: kicker opcional, título, descrição e ações à direita.
- `level="page"` (padrão) gera um `h1` com a fonte display. Use só um por tela.
- `level="section"` gera um `h2` de 28px para blocos dentro da página.

**`FixedActionBar`**: barra fixa no pé da tela com a ação principal do passo.
- Use `narrow` quando a página for `narrow`.
- A ordem é: Voltar (ghost) à esquerda e a ação principal (`primary`, `size="large"`, ocupando o espaço) à direita.
- Reserve espaço no fim da página (`pb-28`) para a barra não cobrir conteúdo.
- Quando uma subpágina mantém a navegação inferior da conta, use `aboveBottomNavigation` para posicionar a ação logo acima dela. Reserve espaço para as duas barras e, a partir de `xl`, deixe a ação voltar ao pé da tela.

**Navegação inferior da conta:** a altura mobile usa `--ui-bottom-nav-h` (62px); barras fixas que se empilham com ela devem usar o token e incluir a safe area do dispositivo.

### Superfícies

**`Panel`** (`.ui-panel`), com `PanelHeader`, `PanelTitle` e `PanelBody` (`flush` remove o padding).

| Tom | Quando usar |
|---|---|
| `default` | painel padrão |
| `accent` | borda dourada, para o item em destaque |
| `inset` | rebaixado, para blocos dentro de outro painel |
| `live` | borda vermelha, para partida em andamento |

`density="compact"` reduz o padding. Use `Panel` para qualquer caixa com borda. Não monte caixas com `rounded-xl border bg-[#…]`.

**`Metric`**: rótulo, valor grande e detalhe. `tone` aceita `brand`, `success` e `danger`. Serve para resumos numéricos (overall, química, posição).

**`ChoiceCard`** (`.ui-choice`): um cartão selecionável inteiro (formato, dificuldade, treinador, formação). Não sobrescreva a borda e o fundo com `style` para o estado selecionado: o próprio componente já pinta o selecionado de dourado. A exceção é a dificuldade, que usa a cor da raridade.

**`ChoiceCheck`**: o selo dourado de "selecionado", com ✓, no canto superior direito do `ChoiceCard`. `size="small"` (22px) serve para colocar ao lado de um título; `color` troca o dourado pela cor da raridade. Substitui os círculos "✓" feitos à mão.
- `selected` mostra a borda dourada e define `aria-pressed`.
- O conteúdo é livre. O selo ✓ fica no canto superior direito.

### Ações

**`Button`** (`.ui-btn`): todo botão sólido é **chanfrado e chapado** (cantos de 8px, 6px no `small` e 12px no `large`, mais um lábio sólido embaixo de 3px, 2px e 4px); só o `ghost` não tem forma.

| `intent` | Uso | Aparência |
|---|---|---|
| `primary` | a ação principal (uma por tela) | ouro sólido com lábio escuro embaixo |
| `secondary` | ações comuns | grafite com contorno opaco, dourado no hover |
| `ghost` | Voltar, Cancelar, ações terciárias | sem fundo nem forma |
| `danger` | destrutivo (Sair da sala, Vender) | vermelho chanfrado |
| `success` | confirmar ganho | verde chanfrado |
| `info` | ação neutra destacada | ciano chanfrado |

| `size` | Altura | Fonte |
|---|---|---|
| `small` | 36px | 11px; uso em toolbars densas no desktop |
| padrão | 42px | |
| `large` | 52px | Bebas 20px, para a ação principal |

- `block` ocupa a largura toda.
- Abaixo de 420px de largura, o `large` reduz a fonte para 18px, para o rótulo da ação principal caber em uma linha.
- `loading` mostra um spinner e desabilita o botão.
- Estados: hover sobe 1px e clareia, foco mostra o anel `--ui-focus` por dentro da face (o `clip-path` cortaria um anel externo), desabilitado fica com 52% de opacidade e cursor bloqueado.
- No celular, o botão `small` precisa ficar dentro de uma área tocável de 44px.
- Ao pressionar, o lábio some e o botão desce 1px. Não há enfeite interno: o botão principal da Home é o mesmo `Button primary large`.
- Não dê fundo próprio (`bg-*`) a um `Button` sólido: o quadrado do fundo apareceria fora do chanfro. Mude a intenção, não a cor.

**`IconButton`** (`.ui-icon-btn`): botão só com ícone.
- `label` é obrigatório e vira `aria-label` e `title`.
- `size`: `small` (36px), padrão (40px) ou `large` (48px, fechar em tela cheia).

### Formulários

**`Input`** (`.ui-input`): altura de 44px, fundo rebaixado e borda dourada no foco.

**`Field`**: rótulo, controle, dica ou erro.

```tsx
<Field label="Nome do seu time" htmlFor="team-name" hint="Pelo menos 2 letras." error={erro}>
  <Input id="team-name" value={nome} onChange={…} />
</Field>
```

O erro substitui a dica, recebe `role="alert"` e pinta a borda do campo de vermelho.

**`Switch`** (`.ui-switch`): preferência ligada/desligada que vale na hora (`role="switch"`). Rótulo e dica à esquerda, trilho à direita; a linha inteira é o alvo de toque de 44px. Use em listas de preferências (ex.: Privacidade do Social); para escolher uma entre várias opções use `ChoiceCard` ou `Chip`.

### Navegação

**`Tabs`, `TabList`, `Tab` e `TabPanel`** (Radix, `.ui-tabs`): abas sublinhadas em dourado.

| Variante | Comportamento |
|---|---|
| padrão | rola na horizontal sem barra |
| `.ui-tabs--equal` | todas as abas numa linha, com a mesma largura (2 a 4 abas) abaixo de 900px |
| `.ui-tabs--side` | menu vertical a partir de 1280px |

Com mais de 4 abas no mobile, prefira a rolagem horizontal a quebrar em duas linhas.

**`AccountTabBar`** (`components/account/AccountTabBar.tsx`): navegação principal da conta, com 5 destinos por tela (Início, Loja, Álbum, Rankings e Amigos, os mesmos no celular e no PC; o Inventário não é aba, é um atalho do Início).
- No celular, fica fixa no pé da tela (`--ui-bottom-nav-h`, 62px + safe area), com as 5 abas lado a lado, só o **objeto** de cada destino (loja, cartas, estádio, pódio, jogadores; o nome fica no `aria-label`). A aba atual se alarga, vira uma placa em relevo que sobe 8px (filete dourado, cantos de cima chanfrados) com o objeto maior e o nome em Bebas embaixo. A ordem visual vem de `order-*`: Loja, Álbum, Início, Rankings, Social. O Inventário não é aba no celular: é um atalho no palco da Início. O desenho do celular fica em `accountTabBar.css`, restrito a menos de 1280px (de 1280px para cima o `::after` da aba é o sublinhado dourado).
- **Arrastar para os lados (celular, com conta):** arrastar a tela na horizontal leva à aba vizinha, como um pager (arrastar para a esquerda abre a aba da direita). A regra é `swipeDestination` em `client/src/lib/tabSwipe.ts` (mínimo 64px, mais horizontal que vertical, até 700ms; nas pontas não faz nada). O gesto é ignorado quando o toque começa em campo de texto, em área que já rola na horizontal, em `[role="dialog"]`/`[role="slider"]` ou dentro de `[data-no-swipe]` (use esse atributo em carrosséis ou áreas arrastáveis novas), e quando há um diálogo aberto. Só vale em telas que mostram a barra com a aba ativa entre as cinco.
- Em telas touch, a tab inativa não mantém o fundo de `:hover` do último toque depois que um swipe muda de aba; o fundo de hover é reservado a mouse/trackpad.
- A partir de 1280px, vira abas de texto no cabeçalho, na ordem Início, Loja, Álbum, Rankings, Social (a ordem do celular, com o Início no meio, não vale no PC).
- O contador vermelho indica novidades (amigos: pedidos e mensagens; Inventário: itens ganhos desde a última visita) e some quando a pessoa abre o destino.
- Sem `onNavigate`, cada destino abre a própria tela (`useAccountNavigation`).
- **Uma barra só:** o `App.tsx` renderiza a `AccountTabBar` uma única vez para todas as telas da conta (`ACCOUNT_PAGE_PHASES`, sem `chromeHidden`), com `active` vindo da fase atual (`activeMainTab`). As páginas não montam a barra. Assim ela permanece montada entre as telas e a aba atual anima (alarga/encolhe) em qualquer troca. Nas telas que não pertencem a uma aba (Conquistas, Eventos), `active` é `null`. A versão de visitante (`GuestHeader`) ainda monta a própria barra.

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

**`ModalTitle`**: o cabeçalho (ícone, título, subtítulo). O `GameModal` e o `ConfirmDialog` já o usam, só chame direto fora deles.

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
- **Topo:** a versão mais recente numa placa dourada com a imagem da capa, o título e a contagem por tipo. Abaixo, abas sublinhadas (`ui-tabs--equal`) filtram por tipo (Tudo, Novidades, Equilíbrio, Correções) e a linha do tempo agrupa as versões por mês.
- **Versão:** bloco recolhível (`VersionBlock`, placa neutra) com título, intervalo e a contagem por tipo. A mais recente começa aberta. Dentro, os itens agrupados por tipo, cada um com uma frase curta, imagem pequena opcional (arte do próprio jogo, `webp`, carregada só ao abrir) e, quando há `detalhe`, a linha inteira abre a explicação (frases curtas com as regras e os números) e o botão "ABRIR →" para a tela. Sem blocos de antes e depois: o antes entra em prosa no detalhe.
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
  - *Loja:* os 5 pacotes numa linha, hero dos banners maior, cartas em destaque em 5 colunas (6 em 2xl).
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

`client/src/components/home/HomeDesktop.tsx` e `homeDesktop.css`, de 1280px para cima, com e sem conta. Abaixo de 1280px valem o `HomeMobile` (celular) e o painel do tablet (`HomeDashboard`). `HomeDashboard` escolhe por `matchMedia` e monta só um deles.
- **Mesma família do celular:** campo, escudo (ou o trio de Únicas do dia) de pé no ponto central, título da campanha, informação de momento e dificuldade, botão principal e secundário, e os destinos nas laterais. Reaproveita `EventRow`, `DailyPacks` e as classes `hm-*` do celular.
- **Temporada em card (2026-11-15):** o usuário preferiu o card à faixa integrada ao cabeçalho. Placa chanfrada com a arte do tema à direita, logotipo, restam, ranking e pontos, maior que as placas de evento ao lado. O cabeçalho continua opaco.
- **Campo de ponta a ponta:** `public/stadiums/home-pitch-wide.webp` (3:2, gerada com o Codex a partir do campo do celular, ponto central a 64,8% da altura), ancorada pela base do escudo como no celular, nítida, sem máscara nem vinheta (o usuário rejeitou o escurecimento em degradê no PC em 2026-11-15). Entra na pré-carga só no PC (`WIDE_HOME_ART` em `appPrefetch.ts`). `homeMobile.css` põe `position: relative` em toda imagem do herói que não seja `.hm-scene`: a cena larga (`.hd-scene`) reforça `position: absolute`.
- **Laterais:** quatro destinos de cada lado em placas chanfradas para o centro (Álbum com barra de progresso, Conquistas com a bolinha de prêmios, Histórico, Novidades, e do outro lado Recompensa diária, Inventário, Rankings, Guia). Cada placa mostra o atalho de teclado no canto. O contorno dourado aparece só no hover, no foco e na recompensa disponível.
- **Altura:** o Início ocupa o que sobra da janela sob o cabeçalho (`home-fit-desktop` no `html` tira a rolagem sobrando), com mínimo de 620px, e degraus de altura em 820px e 700px.
- **Visitante:** as mesmas placas com cadeado.

## 5. Textos

1. **Português do Brasil e voz direta.** Fale com o jogador na segunda pessoa ("Escolha seu treinador"). Escreva frases curtas.
2. **Caixa.** Títulos, botões, abas, kickers e badges vão em caixa alta via CSS. Escreva o texto em caixa normal no código e deixe o `text-transform` cuidar do resto. Descrições e dicas vão em caixa normal, como frase.
3. **Botões.** Comece com um verbo que diga o que acontece: "Comprar pacote", "Iniciar draft", "Jogar rodada 1". Evite "OK", "Confirmar" sozinho e "Clique aqui". O rótulo precisa ser verdadeiro: um botão bloqueado até o jogador agir não pode se chamar "Pular".
4. **Números com unidade:** "36 times", "8 rodadas", "120 moedas". Em português, o símbolo de porcentagem fica colado ao número ("+10%").
5. **Dicas e erros.** Uma dica explica a regra antes do erro ("Pelo menos 2 letras"). Um erro diz o que fazer ("Escolha um nome com 2 letras ou mais").
6. **Carregando e espera:** use o caractere de reticências ("Carregando álbum…"), nunca três pontos. A frase diz o que está acontecendo, não só "Carregando…".
7. **Estados vazios** dizem o que falta e o próximo passo ("Seu álbum ainda está vazio. Abra pacotes na Loja para conseguir cartas.").
8. **Termos do jogo são fixos:**

| Use | Não use |
|---|---|
| Álbum | Álbum dos Imortais (nome antigo) |
| Moedas (moeda da conta) | |
| Créditos (moeda da competição) | |
| Química | |
| Geral (o número da carta) | Overall, OVR |
| Treinador | Técnico, em títulos e rótulos |
| Elenco | |
| Rodada | |
| Mata-mata | |
| Fase de liga | |

---

## 6. Acessibilidade

**Contraste:**
- `--ui-text` e `--ui-text-soft` passam no AA sobre qualquer superfície.
- `--ui-text-muted` passa no AA para texto a partir de 12px.
- `--ui-text-faint` (#848496) passa no AA em todas as superfícies, de 4.67:1 a 5.44:1. O tom antigo, #6a6a7a, tinha só 3.2 a 3.8:1. Não use hex de cinza solto no lugar dele.

**Foco e toque:**
- Todo elemento clicável mostra o anel `--ui-focus` no foco por teclado (regra global no `index.css`).
- Alvos de toque têm 44px ou mais no mobile. Em telas de toque (`pointer: coarse`), botões `ghost` e `small` e o `IconButton` sobem sozinhos para 44px. Nada clicável fica abaixo de 24px (WCAG 2.2 AA); a auditoria das telas da conta encontrou no mínimo 34px.

**Rótulos e semântica:**
- Botão só com ícone usa `IconButton` com `label`.
- Uma imagem decorativa leva `alt=""`.
- `ChoiceCard` já expõe `aria-pressed`, e as abas usam Radix (setas do teclado).

**Movimento:** respeite `prefers-reduced-motion`. Nenhuma informação pode depender só da animação.

---

## 7. Migração (para os próximos lotes)

| Trocar | Por |
|---|---|
| `text-[10px]` | `text-micro` |
| `text-[11px]` | `text-caption` |
| `text-[12px]` | `text-label` |
| `text-[13px]` | `text-body-sm` |
| `text-[9px]` | `text-micro`, ou repensar o texto |
| `tracking-[0.12em]` | `tracking-wide-caps` |
| `tracking-[0.14em]` | `tracking-kicker` |
| `tracking-[0.08em]` | `tracking-caps` |
| `tracking-widest` em rótulos | `tracking-wide-caps` |
| `<button className="…rounded-xl bg-[#C9A84C]…">` | `<Button intent="primary">` |
| caixas com borda montadas à mão | `Panel` |
| `z-[60]`, `z-[90]`, `z-[100]` | `z-(--ui-z-modal-stacked)`, `z-(--ui-z-toast)`, `z-(--ui-z-splash)` |
| hex de cor de interface | o token equivalente da seção 2.1 (a arte de jogo pode manter hex) |

**Atenção ao `cn()`:** ele usa o tailwind-merge, configurado em `client/src/lib/utils.ts` para reconhecer os nomes da escala (`text-label`, `leading-ui-snug`, `tracking-caps`…). Ao criar um nome novo de tamanho, entrelinha ou tracking no `@theme`, acrescente-o lá também. Sem isso, o `cn()` trata `text-label` como cor e o descarta quando há outra classe `text-[…]` na mesma lista.

Para saber quanto ainda falta migrar:

```bash
grep -rhoE "text-\[[0-9]+px\]" client/src --include=*.tsx | sort | uniq -c
```
