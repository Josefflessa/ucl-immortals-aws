# Design system do UCL Immortals

Referência única da interface do jogo: tokens, componentes, layout e textos.

- **Código:** `client/src/design-system/` (`tokens.css`, `primitives.tsx`, `patterns.tsx`, `index.ts`).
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
| ≥ 1280px | abas laterais (`ui-tabs--side`) |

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

**Movimento:** `--ui-duration-fast` 120ms (hover de ícone), `--ui-duration-standard` 220ms (padrão) e `--ui-duration-emphasis` 360ms (entrada de painel ou modal). As curvas são `--ui-ease-out` (entradas) e `--ui-ease-standard`. Com `prefers-reduced-motion`, as animações de interface são desligadas no fim do `tokens.css`. A página dev `#animacoes` (`pages/dev/MotionPreviewPage.tsx`, componentes em `components/motion/`) reúne as animações propostas (saldo, treino, evoluir projeto, missão concluída, aposta, classificado, avanço no chaveamento, campeão, Caça-Talentos, venda de reservas, contratação, troca concluída, eliminado, nível de química e filosofia do técnico), cada uma isolada e desenhada a partir de um único tempo `t`, com slider e `?s=<id>&v=<versão>&t=<ms>` para congelar um instante. Só entram no jogo as aprovadas (hoje, além da cerimônia de Turbinar, só o resultado das missões; o usuário tirou as demais em 2026-11-10). As regras, a receita para criar uma e o estado de cada uma estão em [ANIMACOES.md](ANIMACOES.md).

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
| `--ui-z-toast` | 90 | avisos (sonner) |
| `--ui-z-splash` | 100 | splash e abertura de pacote |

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

**Navegação inferior da conta:** a altura mobile usa `--ui-bottom-nav-h`; barras fixas que se empilham com ela devem usar o token e incluir a safe area do dispositivo.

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

**`Button`** (`.ui-btn`):

| `intent` | Uso |
|---|---|
| `primary` | a ação principal (uma por tela) |
| `secondary` | ações comuns |
| `ghost` | Voltar, Cancelar, ações terciárias |
| `danger` | destrutivo (Sair da sala, Vender) |
| `success` | confirmar ganho |
| `info` | ação neutra destacada |

| `size` | Altura | Fonte |
|---|---|---|
| `small` | 36px | 11px; uso em toolbars densas no desktop |
| padrão | 42px | |
| `large` | 52px | Bebas 20px, para a ação principal |

- `block` ocupa a largura toda.
- Abaixo de 420px de largura, o `large` reduz a fonte para 18px, para o rótulo da ação principal caber em uma linha.
- `loading` mostra um spinner e desabilita o botão.
- Estados: hover sobe 1px, foco mostra o anel `--ui-focus`, desabilitado fica com 52% de opacidade e cursor bloqueado.
- No celular, o botão `small` precisa ficar dentro de uma área tocável de 44px.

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

**`AccountTabBar`** (`components/account/AccountTabBar.tsx`): navegação principal da conta, com 5 destinos por tela (Início, Loja, Rankings, Amigos e, no celular, Álbum; no desktop, Inventário no lugar do Álbum).
- No celular, fica fixa no pé da tela (60px + safe area), com as 5 abas lado a lado, só ícones (o nome fica no `aria-label`). A aba atual se alarga (`flex-[1.7]`), ganha fundo `--ui-brand-soft`, filete dourado no topo, ícone maior levantado e o nome em Bebas embaixo. A ordem visual vem de `order-*`: Loja, Álbum, Início, Rankings, Social. O Inventário não é aba no celular: é um botão na fila de atalhos da home (Conquistas · Inventário · Histórico), com o mesmo contador vermelho (decisão do usuário, 2026-11-08). Para visitante, o Álbum é a única aba que abre sem conta (catálogo).
- **Arrastar para os lados (celular, com conta):** arrastar a tela na horizontal leva à aba vizinha, como um pager (arrastar para a esquerda abre a aba da direita). A regra é `swipeDestination` em `client/src/lib/tabSwipe.ts` (mínimo 64px, mais horizontal que vertical, até 700ms; nas pontas não faz nada). O gesto é ignorado quando o toque começa em campo de texto, em área que já rola na horizontal, em `[role="dialog"]`/`[role="slider"]` ou dentro de `[data-no-swipe]` (use esse atributo em carrosséis ou áreas arrastáveis novas), e quando há um diálogo aberto. Só vale em telas que mostram a barra com a aba ativa entre as cinco.
- Em telas touch, a tab inativa não mantém o fundo de `:hover` do último toque depois que um swipe muda de aba; o fundo de hover é reservado a mouse/trackpad.
- A partir de 1280px, vira abas de texto no cabeçalho, na ordem do código (Início primeiro).
- O contador vermelho indica novidades (amigos: pedidos e mensagens; Inventário: itens ganhos desde a última visita) e some quando a pessoa abre o destino.
- Sem `onNavigate`, cada destino abre a própria tela (`useAccountNavigation`).
- **Uma barra só:** o `App.tsx` renderiza a `AccountTabBar` uma única vez para todas as telas da conta (`ACCOUNT_PAGE_PHASES`, sem `chromeHidden`), com `active` vindo da fase atual (`activeMainTab`). As páginas não montam a barra. Assim ela permanece montada entre as telas e a aba atual anima (alarga/encolhe) em qualquer troca. Nas telas que não pertencem a uma aba (Conquistas, Eventos), `active` é `null`. A versão de visitante (`GuestHeader`) ainda monta a própria barra.

**Áreas bloqueadas do modo sem conta** (`components/account/AccountGate.tsx`): quem não tem conta vê as mesmas áreas da conta, com cadeado (`Lock`) e texto "(precisa de conta)" para leitor de tela. Tocar numa área bloqueada abre o aviso "Precisa de conta" (`GameModal`), com **Criar conta** (abre o cadastro), **Já tenho conta** (abre a entrada) e **Agora não**. Use `useAccountGate().requireAccount(feature)` para qualquer área nova que exija conta; os textos das áreas ficam em `GUEST_TAB_FEATURES` (abas) e `ACCOUNT_FEATURES` (cards da Início). Nos cards, `StatusCard` aceita `locked`. Na barra do celular, a aba bloqueada mostra um cadeado pequeno no canto do ícone e o ícone fica mais apagado.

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

**Gramado no celular (abaixo de 768px):** `PitchPage` usa `PitchPicker` (`components/game/pitch/`): uma fileira de gramados pequenos para deslizar e tocar, e o escolhido grande embaixo, no mesmo padrão da Formação e da Dificuldade. A tela só aparece para contas com algum gramado além do clássico; a página de teste `#proposta-gramado` mostra todos.

**Dificuldade no celular (abaixo de 768px):** `SetupPage` usa `DifficultyPicker`: os cinco níveis como uma fileira de emblemas para tocar e, embaixo, o escolhido num palco (emblema grande, descrição, "Força dos bots" em cinco traços e, com conta, o botão "Ver recompensas" que abre a mesma folha do desktop). Tudo numa tela só; sem duplo clique.

**Formato do torneio no celular (abaixo de 768px):** `TournamentFormatPage` usa `FormatTiles` (os quatro formatos em duas colunas, cada um com um desenho de como se joga, feito por `FormatDiagram`: tabela, tabela e chave, grupos e chave, ou chave direta; um toque escolhe, sem duplo clique) e um resumo curto do escolhido (times, calendário, classificação e final). "Personalizar formato" abre uma folha com as mesmas seções avançadas do desktop (`advancedSections`). Tudo numa tela só.

**Nome e escudo no celular (abaixo de 768px):** `CrestPage` usa `TeamIdentityCard` (o escudo grande, que se toca para trocar, com o nome do time logo abaixo, tudo numa tela) e `CrestPicker` (folha com busca, liga e a grade de escudos; um toque escolhe e fecha; o primeiro item é "Sem escudo"). O nome do clube aparece inteiro, em até duas linhas, nunca com reticências. A lista de ligas e os helpers de bandeira vivem em `components/game/crest/leagueOptions.tsx`, compartilhados com o desktop.

**Formação no celular (abaixo de 768px):** `FormationPage` usa `FormationStrip` (faixa de mini-campos para deslizar e tocar; a escolhida ganha anel dourado, a preferida do técnico uma estrela) e `FormationStage` (o campo grande com cada posição, os indicadores Controle, Ataque e Defesa em linhas via `ImpactRows`, e os confrontos favoráveis e desfavoráveis). Tudo numa tela só; sem duplo clique para iniciar. O hook `useIsPhone` (`hooks/useIsPhone.ts`) decide o layout, igual ao draft.

**Draft no celular (abaixo de 768px):** `DraftBoardMobile` (`components/game/draft/`), usado pelo `DraftPage`. De cima para baixo: faixa de ordem das vezes (`TurnStrip`, só online), faixa de status (rodada, posições abertas, cronômetro), abas (`DraftTabs`: Opções, Time, e Mesa no online) e as seis cartas em 2 colunas por 3 linhas, o mais largas que a tela permite (sem painel embaixo, sem selo e sem limite de altura: a página rola). Primeiro toque seleciona, segundo toque na mesma carta confirma. Nas abas Time e Mesa, a barra curta `PickBar` mostra a carta em mãos com o botão de confirmar. A aba Time (`TeamView`) mostra o campo com as cartas reais, a candidata como fantasma "NOVO" no slot, o banco e o banner do técnico. A Mesa (`DraftTable`) mostra o mini-campo de cada time (`MiniPitch`, bolinhas sempre do mesmo tamanho) e o histórico de escolhas por rodada (rodadas antigas dobradas, filtro por jogador). Online, depois de cada escolha a tela `PickReveal` mostra a carta escolhida a toda a mesa por `DRAFT_REVEAL_SECONDS` (3 s) antes da vez seguinte, e o servidor soma esses segundos ao relógio do próximo jogador. Quando não é a sua vez, `WaitingHero` mostra quem escolhe, quantas escolhas faltam e a última escolha (sem a lista de posições que ele procura). Acima de 768px o `DraftPage` mantém as colunas de sempre.

**Início no celular (com conta):** `HomeMobile.tsx`, abaixo de `lg`. De cima para baixo: cabeçalho compartilhado (`AccountHeader`: avatar e moedas à esquerda; sino e som à direita; os ícones de Eventos e Recompensa diária só aparecem aqui a partir de `xl`, porque na Início viram cartões), faixa da Temporada ("Temporada N · Restam X dias"), dois cartões (Recompensa diária e Eventos), o palco da campanha em largura total, a ação principal e, embaixo dela, uma linha de três atalhos iguais (Conquistas, Inventário com o contador de novidades, Histórico; o Álbum fica na tab bar), e, atrás de tudo, o fundo compartilhado das telas da conta, no celular e no desktop (`AccountBackdrop`, montado no `App.tsx`: campo de losangos dourados finos sobre o azul da página, com luz no topo; a página fica transparente enquanto ele existe, via `html.account-backdrop` no `index.css`). Nas duas miniaturas, alinhe os rótulos pelo topo e centralize verticalmente o texto abaixo deles no espaço restante. No card de recompensa, mantenha o pacote em tamanho contido no lado direito; no de evento, posicione o assunto da arte à direita e um pouco abaixo. O card do palco usa a foto do estádio noturno escurecida, a ação principal (`Button primary large`: Continuar, ou Jogar solo sem campanha) e a barra de abas. Com campanha salva o palco mostra o escudo; sem campanha, o trio de Únicas do dia. O `GameRouter` mantém a instância do `MenuPage` montada enquanto outras fases são exibidas, ocultando-a sem removê-la; isso preserva a arte e o estado do início ao voltar de abas e outras telas. `HomeMobile` só aplica `html.home-fit` e mede o escudo quando está visível, e conserva a última medida enquanto fica oculto. De `lg` para cima e para quem não tem conta, vale o `HomeDashboard` de sempre.

A carteira de moedas da conta usa `AccountCoinBalance.tsx` tanto no cabeçalho quanto no título da loja; reutilize esse componente para manter ícone, formatação e acabamento iguais.

**Clube e Revisão do elenco no celular (`SquadEditor`, abaixo de 1024px):** o editor é um só para as duas telas e, no celular, vira uma coluna em ordem de jogo: `SquadHud` (Geral e Química numa faixa só, com o bônus global em uma linha e o botão de química), `SquadQuickBar` (Formação, Tática e Treinador em três botões, cada um abre o mesmo painel do desktop) e a faixa da Filosofia, depois o campo, o banco e por último Plano de jogo e Funções de jogo. A lista de cartas dos titulares some no celular porque o campo já a mostra, com o mesmo toque e a mesma pressão longa para trocar. Escolher uma função alinha o topo do campo logo abaixo do cabeçalho (o campo é mais alto que a tela, então centralizá-lo escondia uma linha de jogadores). A ficha do jogador continua sendo a janela de sempre, sem painel fixo próprio. Os textos de aviso que citam as telas usam `useHubTabNames` (celular: Clube e Mercado, desktop: MEU CLUBE e MERCADO). Medido a 375px, a página caiu de 2.694px para 1.751px e o campo começa em 355px, em vez de 1.497px.

**Hub da competição no celular (abaixo de 768px):** `LeaguePage` troca o topo e as 7 abas por uma estrutura de jogo (código em `pages/league/`): `HubTopRow` (cabeçalho fino e fixo: fase, rodada, dificuldade, saldo e sair), `HubBottomNav` (barra de baixo, estilo `.ui-bottom-nav` do `tokens.css`: altura `--ui-bottom-nav-h`, divisórias entre as abas e, na aba atual, o mesmo fundo dourado suave e a linha dourada em cima da barra principal da conta, com os nomes sempre visíveis; cinco destinos: Rodada, Tabela, Clube, Mercado e Estatísticas; cada um sempre abre na sua primeira tela, sem guardar o segmento em que você estava (Histórico, categoria das Estatísticas, aba do mercado); tocar no destino atual numa tela que não é a primeira volta a ela, e só na primeira rola ao topo) e `HubGroupTabs` (segmentos para os grupos com mais de uma tela: Rodada (a rodada e o Histórico, que tem Meus jogos e Todos os jogos) e Loja (itens e pacotes) e, ao lado dela, a venda de jogadores ("Vender jogadores" no solo, só vender para a banca, e "Vender e trocar" no online, que também anuncia para a sala e troca com outro jogador). As Estatísticas são um destino da barra, sem segmentos. No online, a venda de jogadores tem três telas (`MarketTab`, com `MarketOnline.tsx`): **Vender** (para a banca, as cartas marcáveis), **Anúncios** ("À venda na sala" com os anúncios dos outros, "Seus anúncios" com preço e Cancelar, e "Anunciar um jogador" com as suas reservas; cada seção com a contagem) e **Trocar** (o cartão de estado do seu convite ou negociação e a lista "Jogadores da sala" com o escudo, o nome, as reservas e Convidar, ou o motivo de não poder: Em negociação ou Sem reservas; quem saiu da sala não aparece). Nomes de vendedores e jogadores quebram em linhas, nunca viram reticências. Em 2026-11-10 o antigo "Mais" deixou de existir: o Histórico passou para a Rodada (um toque, com o nome escrito) e as Estatísticas ganharam o lugar na barra). O agrupamento é regra pura e testada em `hubNavigation.ts` (`hubGroupOf`, `hubNavItems`, `hubGroupSegments`). Barras fixas da página (como "Jogar rodada") ficam acima da barra de baixo lendo `--hub-nav-h` e `--hub-safe`, que o `LeaguePage` define só no celular. A tela Rodada (`RoundHero.tsx`) mostra o seu jogo grande (`RoundHero`), a sua posição e o que ela significa para a classificação (`StandingStrip`, no topo da tela, seguida da faixa de Missões e do seu jogo, com `standingStatus.ts` compartilhado com o resumo do desktop) e os outros jogos logo abaixo, sempre abertos, nos mesmos cartões do desktop (o seu jogo sai da lista porque é o cartão grande). Toda troca de tela do hub volta ao topo da página (`LeaguePage`). O confronto do mata-mata tem um cartão só, `TieCard` (`components/game/TieCard.tsx`), usado nos Confrontos e no Histórico (e, pelas linhas `TieScoreRow`, no modal do chaveamento). É o mesmo cartão da partida da fase de liga: o seu confronto leva o rótulo "Seu jogo · fase" (os outros não têm rótulo, a fase é o título da lista), uma linha principal com os dois times e o placar do agregado em caixinhas (o vencedor leva um check e o outro fica esmaecido), duas pílulas Ida e Volta lado a lado, tocáveis para abrir os detalhes da partida, e o botão de apostar da liga centralizado embaixo. Jogo único: a linha principal é o placar e abre os detalhes. Estados (a jogar, parcial, decidido, oculto) entram por props, e o spoiler continua decidido por quem usa o cartão. No mata-mata, os Confrontos (`KnockoutTiesTab`) mostram o seu confronto grande (escudos acima dos nomes, ida e volta, agregado) e os outros logo abaixo, sem animação de entrada, e a barra de ação fixa tem uma linha só (Pronto com o selo "0/2" e o botão de jogar, ~77px, o botão de encerrar ao lado quando eliminado). O Chaveamento (`BracketTab`) segue sendo uma árvore com as fases em colunas ligadas por linhas (douradas no caminho do seu clube, tracejadas enquanto o vencedor não é conhecido ou o placar está oculto), cartões com escudo, nome em até 2 linhas, vencedor realçado e selo de estado (A jogar, Ida jogada com o placar parcial da ida assim que foi assistida, Decidido, Oculto enquanto o dono da partida ainda a assiste, ver a revelação de resultados no online), cabeçalho das fases fixo sob o topo do hub em faixa opaca (toque salta para a fase), rolagem lateral com snap por fase, abertura já na fase em andamento e no seu confronto, e uma folha com Ida, Volta, Agregado e "quem vence enfrenta X" ao tocar num confronto. O bilhete de aposta, o aviso de escalação inválida, a contratação emergencial e os detalhes da partida são os modais do hub (`HubModals`), abertos também pelos Confrontos através do `hub`: há uma cópia de cada. A página dev `#hub-knockout` (`?s=<cenário>`, só em desenvolvimento) monta o hub no mata-mata em estado simulado (ida, volta, decidido, eliminado, final, online, online com a ida ainda não assistida e 24 times com playoffs). As Estatísticas (`StatsTab`) trocam a fileira de abas por 7 botões de categoria em duas fileiras (4 e 3 botões, que preenchem a largura toda), sem rolar de lado: cada ranking é um pódio (o 1º ao centro, maior e com coroa, com o 2º e o 3º ao lado, medalhas ouro, prata e bronze) seguido de linhas simples (sem barra), e todo cartão tem a mesma anatomia (retrato, nome em até 2 linhas, escudo e nome do clube, número). Empates dividem a colocação, a unidade da métrica aparece uma vez no cabeçalho, e se o seu melhor jogador está fora do top 15 ele ganha uma linha própria no fim. A página dev `#hub-stats` simula uma temporada inteira (empates, nomes longos, goleiros, cartões) para ver todos os rankings. Todos os rankings das Estatísticas saem de `pages/league/leaderboards.ts` (funções puras e testadas: números sempre finitos, chave única time + carta porque as seleções dos bots dividem cartas e uma chave só pelo id duplicava linhas). Não existem posições empatadas: cada categoria desempata em cascata (Gols: gols, assistências, menos jogos, nota. Assistências: assistências, gols, menos jogos, nota. Melhores notas: nota com 2 casas, mais jogos, gols mais assistências. Goleiros: defesas, mais jogos, nota, porque gols sofridos não existem no modelo. Desarmes: desarmes, menos jogos, nota. Disciplina: vermelhos, amarelos, menos jogos) e termina em nome e depois time e carta só para a ordem ser sempre a mesma. O pódio é sempre os três primeiros, na ordem visual 2º, 1º, 3º, com degraus 1º > 2º > 3º, e a lista segue da 4ª posição. A Disciplina sempre mostra os dois contadores. A página dev `#hub-stats` tem os cenários `?s=empates`, `?s=sujo`, `?s=meu-fora` e `?s=grande`. O Histórico (`HistoryTab`) abre Meus jogos direto na lista, com cada jogo como uma linha inteira tocável que abre os detalhes, e Todos os jogos põe o seu jogo primeiro, sem o rótulo repetido em cada cartão, com chips de rodada de 44px que rolam até a rodada escolhida. Nomes de jogadores e clubes quebram em até 2 linhas, nunca viram reticências. No celular a Loja (`ShopTab`, segmento Comprar) põe os Pacotes de jogador em um cartão largo no topo e os outros quatro itens em uma grade de 2 colunas, com o preço ou "Faltam N" em cada um. O Mercado (`MarketTab`, segmento Vender) abre com um resumo (reservas no banco, quanto valem juntas e "Selecionar todas") e as cartas em 2 colunas, cada uma com o círculo de seleção e o valor. As Missões (`MissionsTab`) têm um cabeçalho de uma linha (ativas, concluídas e Atualizar) e ofertas compactas, com prazo, prêmio e o botão Aceitar na mesma linha. Os Projetos do clube (`ClubProjectsTab`) usam no celular uma barra de progresso de níveis e uma grade de 2 colunas (ícone, nome, níveis e botão Evoluir): tocar no cartão abre a progressão completa e o Evoluir abre a confirmação, como no desktop. A Tabela (`StandingsTab`) mostra a legenda das zonas (direto, playoff, eliminados), uma linha mais forte onde cada zona termina e o cabeçalho das colunas fixo sob o topo enquanto a tabela rola. As Missões não são segmento da Loja: pertencem à Rodada e abrem pela faixa dourada (`MissionQuickSummary`), que é o **rodapé do cartão "Seu jogo"** (liga: `RoundHero`; mata-mata: slot `footer` do `TieCard`), colada nas bordas dele, sempre visível. Sem jogo seu (espectador, eliminado) a faixa aparece sozinha acima da lista (`HubMissionsBanner`). No celular, dentro do mural a faixa e a fileira de segmentos somem, e o caminho de volta é uma barra fixa "Voltar" em cima da barra de baixo (`HubBackBar`, a mesma posição do "Jogar rodada"); no desktop o atalho continua virando "Voltar". Com o clube eliminado do mata-mata, ou a final já jogada, a faixa e o mural deixam de aparecer (`missionsOpen`, de `canStillPlay.ts`, com testes), porque missão só avança jogando: quem estiver no mural quando isso acontece volta para a Rodada. Experimento de 2026-11-10: se não funcionar, a faixa volta a ser um cartão solto entre a posição e o seu jogo. O resumo de posição do desktop não aparece no celular. A página dev `#hub-online` (com `?s=<cenário>`, só em desenvolvimento) monta o hub num online simulado, sem servidor, em 7 situações (anfitrião, convidado, pronto ou não, espectador sem partida, rodada jogada aguardando e avançando); conferida a 375x812 e 360x640: a barra de ação fica sobre a barra de baixo, nada some atrás dela e não há rolagem lateral. No online a barra de ação fica fixada em todos os estados, para o aviso de espera não ir parar no fim da lista. No celular a barra do anfitrião e a do convidado cabem numa linha de 77px (botão "Pronto" com o selo "2/2" e "Jogar rodada" ao lado; eram ~170px), sem o texto explicativo; no desktop continuam como antes. Falta redesenhar por dentro Tabela, Clube, Estatísticas, Histórico, Loja, Mercado e Missões (e o mata-mata).

**Hubs (liga, menu, loja):** cabeçalho alinhado à esquerda como o resto da página, sem misturar com blocos centralizados. As abas ficam logo abaixo do resumo. A coluna lateral (classificação, carrinho) aparece só a partir de `lg`. A ação principal do hub (Jogar rodada, Avançar) usa `Button intent="primary" size="large" block`: no celular ela fica numa barra fixa no pé da tela; no desktop fica fixa (sticky) no fim da coluna de conteúdo, para nunca exigir rolar a lista inteira.

**Compras da loja (todos os itens):** `GameModal` com uma faixa fixa (`stickyTop`, `ShopTop` em `ShopFlowParts.tsx`) que mostra só o saldo e o custo, sem indicador de etapas em nenhum item (pedido do usuário, 2026-10-31). Nos pacotes, a tela da oferta já é a revisão. O mercado segue o mesmo padrão (`MarketDealModal.tsx`): em Vender, tocar marca a reserva (uma ou várias, com "Selecionar todas") e a barra de baixo vende as marcadas juntas, com a revisão do que você recebe (uma carta: a carta grande. Várias: as cartas pequenas e a conta do lote, `MarketBatchSellModal`). Cada carta do lote passa pela mesma regra da venda única. Em comprar (custo) e anunciar a carta é o botão e abre a revisão (`Field` de preço com mínimo e sugestões); as abas usam `Tabs`, e os modais de troca usam `Badge`, `Field` e o mesmo rodapé. A última etapa é uma revisão no próprio modal, sem modal empilhado: prévia da carta, o item com cor, ícone, nome e efeito, e a conta (custo, saldo atual, saldo depois). O rodapé tem Voltar (`ghost`) e a ação, sempre numa linha só (abaixo de 420px o Voltar mostra só a seta), e a ação diz o que faz e quanto custa ("Turbinar · 300"; `danger` quando tira algo). Depois de confirmar, a tela espera o estado autoritativo e só então mostra o resultado; sem resposta, mostra o erro com Tentar de novo. A animação do resultado é pulada com um toque ou clique em qualquer ponto dela (ou Enter/Espaço), sem botão nem indicação visual (decisão do usuário, 2026-10-31), e começa no fim com `prefers-reduced-motion`. Mantenha-a contida: em 2026-10-31 o usuário rejeitou uma versão com feixes, rachaduras, cinzas e fumaça por ser exagerada. Implementação: `ShopFlowParts.tsx` (faixa e conta, o rodapé é o `ModalActions` do design system), `ShopItemFlows.tsx` (treinador, Caça-Talentos, pacotes), `VariantShopFlows.tsx` e `VariantCeremony.tsx`, estilos em `shopFlow.css`; galeria de desenvolvimento em `#turbinar` com todos os itens.

**Grades de escolha:** uma coluna no celular, duas a partir de `sm` e três a partir de `lg`, quando o cartão couber. Não deixe metade da tela vazia no desktop.

**Escolha do treinador no celular (abaixo de `md`):** a grade de cartões longos virava uma coluna de mais de 4 mil pixels. Em `CoachStage.tsx` ela vira uma tela de escolha de personagem, que cabe numa tela só: uma faixa de retratos que rola de lado (sobrenome embaixo, o escolhido sobe, ganha o anel na cor do técnico e fica centralizado) e um único cartão com o técnico escolhido (retrato, nome, filosofia, Bônus base, Habilidade, Filosofia com "Ver árvore" e Formação preferida). Tocar num retrato escolhe na hora, deslizar o cartão para os lados troca para o vizinho (só movimento longo e mais horizontal que vertical, para a rolagem nunca trocar o técnico), as setas, Home e End funcionam na faixa e não dão a volta no fim. Como o cartão sempre mostra um técnico, o primeiro já vem escolhido (`CoachPage`); a barra fixa continua com Voltar e "Escolher formação". Em celular de pouca altura (`SHORT_VIEWPORT`, até 700px) retratos, nome e espaçamentos descem um tom e o título fica só para leitor de tela; em 640px de altura o cartão inteiro cabe acima da barra. De `md` para cima vale a grade de sempre. As cores e os ícones de cada técnico moram em `coachStyle.ts`. Revisão visual: `#tecnico` no dev server (sem conta, só os técnicos liberados de início aparecem).

**Listas e tabelas:** o texto fica entre 12 e 13px. Os números ficam alinhados à direita, em `font-game` ou `tabular-nums`. A linha do jogador é destacada com `--ui-brand-soft`.

**Ícones:** use lucide-react e a família de ícones do jogo (`TacticIcon`, `TraitIcon` etc.). Não use emoji como ícone de interface.

---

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
